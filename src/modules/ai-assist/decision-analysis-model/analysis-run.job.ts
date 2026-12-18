import { Injectable, Logger, Optional, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { ConfigService } from '@nestjs/config';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import {
  AiServiceAnswerInvalidError,
  AiServiceContextRejectedError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
  isProviderConfigurationFailure,
} from '../ai-service/ai-service.errors';
import { BREAKER_PAUSE_MS, ProviderBreaker, type BreakerGrantedPermit } from '../ai-service/provider-breaker.policy';
import type { AiServiceClient } from '../ai-service/ai-service.types';
import {
  RequestAnalysisRepo,
  type NewRequestAnalysis,
  type RequestAnalysisRecord,
} from '../invocation/request-analysis.repo';
import type { InvocationOutcome } from '../invocation/invocation.types';
import { isTransientJobDatabaseError } from '../invocation/ai-job-queue.repo';
import { AI_JOB_TIMING } from '../invocation/ai-job-queue.types';
import { AnalysisClock } from './analysis-clock.service';
import { AnalysisInvocationService } from './analysis-invocation.service';
import { postCheck } from './analysis-postcheck.policy';
import { toStoredReadings, toStoredDeterministicReadings } from './analysis-readings.policy';
import { AnalysisWorkService } from './analysis-work.service';
type Prepared = NonNullable<Awaited<ReturnType<AnalysisWorkService['prepare']>>>;
export const ANALYSIS_SCAN_MS = 30_000;
export const ANALYSIS_POLL_MS = 5_000;
const COLD_AFTER_MS = 60_000;

/** F4 registers a consumer in B11. Each loop tries it before claiming an analysis. */
export abstract class InvoiceWorkConsumer {
  abstract runOnce(signal: AbortSignal, breaker?: ProviderBreaker, permit?: BreakerGrantedPermit): Promise<boolean>;
  abstract runWithOpenCircuit(signal: AbortSignal): Promise<boolean>;
}

function failure(errorCode: string): InvocationOutcome {
  return { status: 'FAILED', errorCode, metadata: null, content: null };
}

@Injectable()
export class AnalysisRunService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AnalysisRunService.name);
  private readonly breaker = new ProviderBreaker((state) => this.logger.warn(`AI provider circuit is ${state}.`));
  private readonly stop = new AbortController();
  private timer: NodeJS.Timeout | undefined;
  private active: Promise<boolean> | undefined;
  private lastScanAt = Number.NEGATIVE_INFINITY;
  private lastCallAt = Number.NEGATIVE_INFINITY;
  private preferAnalysisNext = false;

  constructor(
    private readonly config: ConfigService,
    private readonly clock: AnalysisClock,
    private readonly queue: AnalysisWorkService,
    private readonly work: RequestAnalysisRepo,
    private readonly invocation: AnalysisInvocationService,
    private readonly clients: AiServiceClients,
    @Optional() private readonly invoices?: InvoiceWorkConsumer,
  ) {}

  /** On by default in every environment; the tests switch it off with AI_ANALYSIS_LOOP_ENABLED=0 (or false). */
  onModuleInit() {
    const raw = this.config.get<string>('AI_ANALYSIS_LOOP_ENABLED');
    if (raw !== '0' && raw !== 'false') this.schedule(ANALYSIS_POLL_MS);
  }

  async onModuleDestroy() {
    this.stop.abort();
    if (this.timer) clearTimeout(this.timer);
    await this.active;
  }

  wake() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.schedule(0);
    }
  }

  private schedule(delay: number) {
    if (this.stop.signal.aborted) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.tick();
    }, delay);
    this.timer.unref();
  }

  private async tick() {
    let didWork = false;
    try {
      const now = this.clock.now().getTime();
      if (now - this.lastScanAt >= ANALYSIS_SCAN_MS) {
        await this.invocation.expire(this.clock.now());
        await this.queue.scan();
        this.lastScanAt = now;
      }
      didWork = await this.runOnce();
    } catch (error) {
      this.logger.error(
        `The decision-analysis loop will retry after a backend error: ${describeForOperator(error)}`,
        traceForOperator(error),
      );
    } finally {
      this.schedule(didWork ? 0 : ANALYSIS_POLL_MS);
    }
  }

  async runOnce(): Promise<boolean> {
    if (this.stop.signal.aborted || this.active) return false;
    const active = this.consume();
    this.active = active;
    try {
      return await active;
    } finally {
      this.active = undefined;
    }
  }

  private async consume(): Promise<boolean> {
    const permit = this.breaker.allows(this.clock.now().getTime());
    if (permit === 'DENIED') {
      return (await this.invoices?.runWithOpenCircuit(this.stop.signal)) ?? false;
    }
    try {
      const tryInvoice = async () => {
        const handled = (await this.invoices?.runOnce(this.stop.signal, this.breaker, permit)) ?? false;
        if (handled) this.preferAnalysisNext = true;
        return handled;
      };
      const tryAnalysis = async () => {
        const row = await this.work.claimNext();
        if (!row) return false;
        this.preferAnalysisNext = false;
        await this.run(row, permit);
        return true;
      };
      if (this.preferAnalysisNext) {
        if (await tryAnalysis()) return true;
        return await tryInvoice();
      }
      if (await tryInvoice()) return true;
      return await tryAnalysis();
    } finally {
      if (permit === 'TRIAL') this.breaker.cancelTrial();
    }
  }

  private async currentSource(row: RequestAnalysisRecord) {
    const mode = await this.queue.mode();
    const step = await this.queue.currentStep(row);
    return mode === row.providerMode && step
      ? await this.queue.prepare(step, row.providerMode, {
          kind: row.subjectKind as NewRequestAnalysis['subjectKind'],
          id: row.subjectId,
        })
      : null;
  }

  private async prepareCall(row: RequestAnalysisRecord) {
    const source = await this.currentSource(row);
    if (!source || source.work.stepId !== row.stepId || source.work.fingerprint !== row.fingerprint) {
      await this.work.finish(row.id, { status: 'DONE', readings: null, errorCode: 'AI.SOURCE_STALE' });
      return null;
    }
    if (this.stop.signal.aborted) {
      await this.work.releaseToPending(row.id);
      return null;
    }
    const id = await this.invocation.admit(row, source, this.clock.now());
    return id ? { id, source } : null;
  }

  private async run(row: RequestAnalysisRecord, permit: BreakerGrantedPermit) {
    const prepared = await this.prepareCall(row).catch(async (error: unknown) => {
      if (!isTransientJobDatabaseError(error)) throw error;
      this.callFailure(error);
      await this.work.releaseToPending(row.id, undefined, AI_JOB_TIMING.retryDelaySeconds);
      return null;
    });
    if (!prepared) return;
    const { id, source } = prepared;
    const client = this.clients.forMode(row.providerMode);
    this.warmup(client, row.providerMode);
    const result = await this.call(client, id, source, permit);
    this.lastCallAt = this.clock.now().getTime();
    const stopped = this.stop.signal.aborted;
    const outcome = stopped ? failure('AI.PROVIDER_UNAVAILABLE') : result.outcome;
    const finish = {
      row,
      source,
      invocationId: id,
      outcome,
      readings: stopped ? null : result.readings,
      stopped,
      deferSeconds: 'deferSeconds' in result ? result.deferSeconds : undefined,
      at: this.clock.now(),
    };
    await this.invocation.finish(finish).catch(async (error: unknown) => {
      if (!isTransientJobDatabaseError(error)) throw error;
      await this.invocation.finish({
        ...finish,
        outcome: this.callFailure(error),
        readings: null,
        deferSeconds: AI_JOB_TIMING.retryDelaySeconds,
      });
    });
  }

  private warmup(client: AiServiceClient, mode: RequestAnalysisRecord['providerMode']) {
    const now = this.clock.now().getTime();
    if (mode === 'MODEL' && now - this.lastCallAt >= COLD_AFTER_MS) {
      const signal = AbortSignal.any([this.stop.signal, AbortSignal.timeout(this.clients.timeoutMs())]);
      void client.warmup(signal).catch(() => this.logger.warn('AI warm-up did not complete.'));
    }
    this.lastCallAt = now;
  }

  private async call(client: AiServiceClient, invocationId: string, source: Prepared, permit: BreakerGrantedPermit) {
    try {
      const signal = AbortSignal.any([this.stop.signal, AbortSignal.timeout(this.clients.timeoutMs())]);
      const response = await client.analyzeAccessRequest(
        { contractVersion: '2', invocationId, locale: 'vi', context: source.context.wire },
        signal,
      );
      if (source.work.providerMode === 'MODEL') this.breaker.recordSuccess(permit);
      const checked = postCheck(source.context.wire, response.parsed, source.context.factPeople);
      const usable = checked !== null && Object.values(checked).some((entries) => Object.keys(entries).length > 0);
      const readings = usable
        ? toStoredReadings(source.context, checked)
        : toStoredDeterministicReadings(source.context);
      const outcome: InvocationOutcome = {
        status: usable ? 'COMPLETED' : 'NO_VALID_OUTPUT',
        errorCode: usable ? null : 'AI.OUTPUT_INVALID',
        metadata: {
          modelId: response.modelId,
          modelRevision: response.modelRevision,
          promptVersion: response.promptVersion,
          schemaVersion: response.schemaVersion,
          configFingerprint: source.work.fingerprint,
          latencyMs: response.latencyMs,
          promptTokens: response.usage.promptTokens,
          completionTokens: response.usage.completionTokens,
        },
        content: {
          promptText: response.promptText,
          rawResponse: response.rawResponse,
          parsed: response.parsed,
          result: { feature: 'ACCESS_REQUEST_ANALYSIS', data: readings ?? {} },
        },
      };
      return { outcome, readings };
    } catch (error) {
      return this.failedCall(source, error, permit);
    }
  }

  private failedCall(source: Prepared, error: unknown, permit: BreakerGrantedPermit) {
    if (!this.stop.signal.aborted && source.work.providerMode === 'MODEL') {
      this.breaker.recordCallError(error, this.clock.now().getTime(), permit);
    }
    const deferSeconds = isProviderConfigurationFailure(error)
      ? BREAKER_PAUSE_MS / 1000
      : isTransientJobDatabaseError(error)
        ? AI_JOB_TIMING.retryDelaySeconds
        : undefined;
    const outcome = this.callFailure(error);
    const readings = outcome.status === 'NO_VALID_OUTPUT' ? toStoredDeterministicReadings(source.context) : null;
    return { outcome, readings, deferSeconds };
  }

  private callFailure(error: unknown): InvocationOutcome {
    if (error instanceof AiServiceAnswerInvalidError) {
      return { status: 'NO_VALID_OUTPUT', errorCode: 'AI.OUTPUT_INVALID', metadata: null, content: null };
    }
    if (error instanceof AiServiceTimeoutError) return failure('AI.PROVIDER_TIMEOUT');
    if (error instanceof AiServiceUnavailableError || error instanceof AiServiceNotConfiguredError) {
      return failure('AI.PROVIDER_UNAVAILABLE');
    }
    const reason =
      error instanceof AiServiceContextRejectedError
        ? `The AI service rejected a decision-analysis context (status=${error.status} code=${error.serviceCode ?? 'none'})`
        : 'The decision-analysis call did not complete';
    this.logger.error(`${reason}: ${describeForOperator(error)}`, traceForOperator(error));
    return failure('AI.INTERNAL_ERROR');
  }
}
