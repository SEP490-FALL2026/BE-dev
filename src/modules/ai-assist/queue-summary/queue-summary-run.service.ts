import { createHash } from 'node:crypto';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { AuditApi } from '../../audit/public/audit.api';
import { RequestsAiSourceApi } from '../../requests/public/requests-ai-source.api';
import {
  AiServiceAnswerInvalidError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
} from '../ai-service/ai-service.errors';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import {
  AI_CONTRACT_VERSION,
  type AiProviderMode,
  type QueueContext,
  type QueueSummaryParsed,
  type QueueSummaryServiceResponse,
} from '../ai-service/ai-service.types';
import { AiInvocationHistoryStore } from '../invocation/invocation-history-store.types';
import { AiInvocationRepo } from '../invocation/invocation.repo';
import type { InvocationMetadata, InvocationOutcome } from '../invocation/invocation.types';
import type { InvocationResult } from '../invocation/invocation-content.json';
import { type SummaryActor, summaryEndedEvent } from './queue-summary-audit-event.mapper';
import type { ContextLine } from './queue-summary-context.policy';
import { OUTPUT_CHECK_VERSION, renderCost, validateQueueSummary } from './queue-summary-output.policy';
import { QUEUE_SUMMARY_FEATURE, SUMMARY_ERROR_CODES } from './queue-summary.types';

/** A call recorded PENDING, with what the run needs: the context sent and what each of its references stands for. */
export interface QueueSummaryJob {
  invocationId: string;
  organizationId: string;
  actor: SummaryActor & { employeeId: string };
  context: QueueContext;
  lines: ContextLine[];
  /** How many steps waited for the person when the summary was composed. */
  total: number;
  /** The mode the call was recorded with: the run asks that source and never reads `AI_PROVIDER_MODE` again. */
  providerMode: AiProviderMode;
}

/** The fingerprint of what shaped an answer: the model, the prompt, the output schema and the checks of the backend. */
function configFingerprintOf(answer: QueueSummaryServiceResponse): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        answer.modelId,
        answer.modelRevision,
        answer.promptVersion,
        answer.schemaVersion,
        OUTPUT_CHECK_VERSION,
      ]),
    )
    .digest('hex');
}

function metadataOf(answer: QueueSummaryServiceResponse): InvocationMetadata {
  return {
    modelId: answer.modelId,
    modelRevision: answer.modelRevision,
    promptVersion: answer.promptVersion,
    schemaVersion: answer.schemaVersion,
    configFingerprint: configFingerprintOf(answer),
    latencyMs: answer.latencyMs,
    promptTokens: answer.usage.promptTokens,
    completionTokens: answer.usage.completionTokens,
  };
}

/** The code of a call the AI service did not answer as the contract says; null for an error nobody expected. */
function failureCodeOf(error: unknown): string | null {
  if (error instanceof AiServiceTimeoutError) return SUMMARY_ERROR_CODES.PROVIDER_TIMEOUT;
  if (error instanceof AiServiceUnavailableError || error instanceof AiServiceNotConfiguredError) {
    return SUMMARY_ERROR_CODES.PROVIDER_UNAVAILABLE;
  }
  if (error instanceof AiServiceAnswerInvalidError) return SUMMARY_ERROR_CODES.OUTPUT_INVALID;

  return null;
}

const failed = (errorCode: string, metadata: InvocationMetadata | null = null): SummaryInvocationOutcome => ({
  status: 'FAILED',
  errorCode,
  metadata,
  content: null,
});

/**
 * How a run ended, and, when the AI service refused the call or could not be reached, its HTTP status and the code of the contract
 * it answered with (never its body): for the operator log, to tell a token refused (401) from a model that failed (500).
 */
type SummaryInvocationOutcome = Omit<InvocationOutcome, 'content'> & {
  content: {
    promptText: string;
    rawResponse: string;
    parsed: QueueSummaryParsed | null;
    result: InvocationResult | null;
  } | null;
};
type RunOutcome = SummaryInvocationOutcome & { refusal?: { httpStatus: number | null; serviceCode: string | null } };

/**
 * Runs a recorded call in the background of the API: RUNNING, the AI service, the checks of the answer, the source read again,
 * then COMPLETED, NO_VALID_OUTPUT or FAILED with the audit event, in one transaction. A failure of any kind ends as a state with a
 * stable code, never as an error of the request that started it; the log names the call, the feature, the status, the time and the
 * code (for a failed call, also the HTTP status and the contract code the AI service answered with), never what was said. A run
 * that cannot even record its end stays RUNNING until a request of its owner takes it for stuck.
 */
@Injectable()
export class QueueSummaryRunService implements OnModuleDestroy {
  private readonly logger = new Logger('AiQueueSummary');
  private readonly running = new Set<Promise<void>>();
  /** Aborted when the module stops, so a call under way ends and records itself instead of holding the shutdown. */
  private readonly stopping = new AbortController();

  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: AiInvocationRepo,
    private readonly history: AiInvocationHistoryStore,
    private readonly source: RequestsAiSourceApi,
    private readonly audit: AuditApi,
    private readonly clients: AiServiceClients,
  ) {}

  /** Starts the run and returns at once: the caller has already answered the person. */
  start(job: QueueSummaryJob): void {
    const run = this.run(job)
      .catch((error: unknown) => this.logFailure(job, 'record', error))
      .finally(() => this.running.delete(run));
    this.running.add(run);
  }

  /** Whether the source that answers a call of this mode is ready: the AI service configured, or the simulation. */
  canAnswerIn(providerMode: AiProviderMode): boolean {
    return this.clients.forMode(providerMode).configured();
  }

  /** Resolves when every run started so far has ended. */
  async idle(): Promise<void> {
    await Promise.allSettled([...this.running]);
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping.abort();
    await this.idle();
  }

  private async run(job: QueueSummaryJob): Promise<void> {
    if (!(await this.repo.markRunning(job.invocationId, new Date()))) return;
    let outcome: RunOutcome;
    try {
      outcome = await this.outcomeOf(job);
    } catch (error) {
      this.logFailure(job, 'run', error);
      outcome = failed(SUMMARY_ERROR_CODES.INTERNAL_ERROR);
    }
    await this.finish(job, outcome);
  }

  private async outcomeOf(job: QueueSummaryJob): Promise<RunOutcome> {
    // The source of the mode of the call, whatever the parameter says now; a failure is the failure of that source, never a reason
    // to ask the other one (QĐ-102b).
    const client = this.clients.forMode(job.providerMode);
    let answer: QueueSummaryServiceResponse;
    try {
      answer = await client.summarizeQueue(
        { contractVersion: AI_CONTRACT_VERSION, invocationId: job.invocationId, locale: 'vi', context: job.context },
        this.stopping.signal,
      );
    } catch (error) {
      const code = failureCodeOf(error);
      if (code === null) throw error;
      if (!(error instanceof AiServiceUnavailableError)) return failed(code);

      return { ...failed(code), refusal: { httpStatus: error.status, serviceCode: error.serviceCode } };
    }
    const metadata = metadataOf(answer);
    const content = {
      promptText: answer.promptText,
      rawResponse: answer.rawResponse,
      parsed: answer.parsed,
      result: null,
    };
    if (answer.parseStatus !== 'OK' || answer.parsed === null) {
      return { ...failed(SUMMARY_ERROR_CODES.OUTPUT_INVALID, metadata), content };
    }

    return this.checked(job, answer.parsed, metadata, content);
  }

  /** The answer through the checks, the costs written in, and the source read again: the lines still the person's decide the status. */
  private async checked(
    job: QueueSummaryJob,
    parsed: NonNullable<QueueSummaryServiceResponse['parsed']>,
    metadata: InvocationMetadata,
    content: NonNullable<SummaryInvocationOutcome['content']>,
  ): Promise<SummaryInvocationOutcome> {
    const validation = validateQueueSummary(job.context, parsed);
    const lines = new Map(job.lines.map((line) => [line.sourceRef, line]));
    const accepted = validation.accepted.map((item) => {
      const line = lines.get(item.sourceRef);

      return {
        sourceRef: item.sourceRef,
        summary: renderCost(item.summary, line?.costRef ?? null, line?.cost ?? null),
      };
    });
    const held = await this.source.stillHeldBy(
      job.actor.employeeId,
      job.lines.map((line) => line.stepId),
    );
    const shown = accepted.filter((item) => held.has(lines.get(item.sourceRef)?.stepId ?? ''));
    const result = {
      total: job.total,
      steps: job.lines.map(({ sourceRef, stepId, requestId, stepKind }) => ({
        sourceRef,
        stepId,
        requestId,
        stepKind,
      })),
      accepted,
      rejections: validation.rejections,
    };

    return {
      status: shown.length > 0 ? 'COMPLETED' : 'NO_VALID_OUTPUT',
      errorCode: shown.length > 0 ? null : SUMMARY_ERROR_CODES.NO_VALID_OUTPUT,
      metadata,
      content: { ...content, result },
    };
  }

  private async finish(job: QueueSummaryJob, outcome: RunOutcome): Promise<void> {
    const result = outcome.content?.result ?? null;
    const recorded = await this.runner.run(async (tx) => {
      const at = new Date();
      if (!(await this.repo.finish(tx, job.invocationId, outcome, at))) return false;
      if (outcome.content !== null) {
        await this.history.recordAnswered(tx, {
          invocationId: job.invocationId,
          organizationId: job.organizationId,
          context: job.context,
          answer: outcome.content,
          at,
        });
      }
      await this.audit.record(
        tx,
        summaryEndedEvent(job.actor, job.organizationId, job.invocationId, {
          status: outcome.status,
          providerMode: job.providerMode,
          errorCode: outcome.errorCode,
          metadata: outcome.metadata,
          acceptedCount: result?.accepted.length ?? 0,
          rejectedCount: new Set(result?.rejections.map((rejection) => rejection.sourceRef)).size,
        }),
      );

      return true;
    });
    const latency = outcome.metadata === null ? '' : ` latencyMs=${outcome.metadata.latencyMs}`;
    // A failed call names what the AI service answered: its HTTP status and contract code only (`none` when it gave neither).
    const refusal =
      outcome.status === 'FAILED'
        ? ` httpStatus=${outcome.refusal?.httpStatus ?? 'none'} serviceCode=${outcome.refusal?.serviceCode ?? 'none'}`
        : '';
    this.logger.log(
      `invocation=${job.invocationId} feature=${QUEUE_SUMMARY_FEATURE} status=${recorded ? outcome.status : 'SUPERSEDED'}` +
        `${latency} errorCode=${outcome.errorCode ?? 'none'}${refusal}`,
    );
  }

  private logFailure(job: QueueSummaryJob, stage: 'run' | 'record', error: unknown): void {
    this.logger.error(
      `invocation=${job.invocationId} feature=${QUEUE_SUMMARY_FEATURE} ${stage} failed: ${describeForOperator(error)}`,
      traceForOperator(error),
    );
  }
}
