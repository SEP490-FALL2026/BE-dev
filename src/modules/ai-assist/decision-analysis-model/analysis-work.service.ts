import { Injectable, Logger } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { AiProviderMode } from '../ai-service/ai-service.types';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { BREAKER_WINDOW_MS } from '../ai-service/provider-breaker.policy';
import { DecisionAnalysisInputsService } from '../decision-analysis/decision-analysis-inputs.service';
import { ProviderModeService } from '../invocation/provider-mode.service';
import {
  RequestAnalysisRepo,
  type NewRequestAnalysis,
  type RequestAnalysisRecord,
} from '../invocation/request-analysis.repo';
import { ANALYSIS_CONTEXT_VERSION, composeAnalysisContext, fingerprintOf } from './analysis-context.policy';

type Step = NonNullable<Awaited<ReturnType<RequestsDecisionFactsApi['openAnalysisStep']>>>;
type ScanPage = Awaited<ReturnType<RequestsDecisionFactsApi['openStepsAfter']>>;
export type AnalysisStep = Omit<Step, 'assignedAt'>;
const retryable = new Set(['AI.PROVIDER_TIMEOUT', 'AI.PROVIDER_UNAVAILABLE', 'AI.QUEUE_EXPIRED']);

function subjectOf(step: AnalysisStep): { kind: 'REQUEST' | 'GROUP' | 'TICKET'; id: string } {
  if (step.isGroup) return { kind: 'GROUP', id: step.requestId };
  return step.ticketId ? { kind: 'TICKET', id: step.ticketId } : { kind: 'REQUEST', id: step.requestId };
}

@Injectable()
export class AnalysisWorkService {
  private readonly logger = new Logger(AnalysisWorkService.name);
  private cursor: ScanPage['next'] = null;
  private lastConfigurationWarningAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly parameters: OperatingParametersApi,
    private readonly modes: ProviderModeService,
    private readonly facts: DecisionAnalysisInputsService,
    private readonly requests: RequestsDecisionFactsApi,
    private readonly work: RequestAnalysisRepo,
    private readonly clients: AiServiceClients,
  ) {}

  async mode(): Promise<AiProviderMode | null> {
    const [enabled, feature] = await Promise.all([
      this.parameters.getValue('AI_ENABLED'),
      this.parameters.getValue('AI_APPROVER_ASSIST_ENABLED'),
    ]);
    if (enabled !== 'ON' || feature !== 'ON') return null;
    const mode = await this.modes.current('ACCESS_REQUEST_ANALYSIS');
    return this.configured(mode) ? mode : null;
  }

  private configured(mode: AiProviderMode): boolean {
    if (mode !== 'MODEL' || this.clients.forMode(mode).configured()) return true;
    const now = Date.now();
    if (now - this.lastConfigurationWarningAt >= BREAKER_WINDOW_MS) {
      this.logger.warn('AI decision analysis is unavailable because the MODEL provider is not configured.');
      this.lastConfigurationWarningAt = now;
    }
    return false;
  }

  async enqueueStep(step: AnalysisStep, providerMode?: AiProviderMode) {
    const mode = providerMode ?? (await this.mode());
    if (!mode) return null;
    const prepared = await this.prepare(step, mode);
    if (!prepared) return null;
    return this.admit(prepared.work);
  }

  async prepare(
    step: AnalysisStep,
    providerMode: AiProviderMode,
    override?: { kind: NewRequestAnalysis['subjectKind']; id: string },
    supplied?: Awaited<ReturnType<DecisionAnalysisInputsService['collect']>>,
  ) {
    const subject = override ?? subjectOf(step);
    const ids = subject.kind === 'TICKET' ? await this.requests.ticketRequestIds(subject.id) : [step.requestId];
    if (!ids?.length) return null;
    const holder = {
      employeeId: step.assigneeEmployeeId,
      appUserId: step.assigneeAppUserId,
      subject: step.assigneeAppUserId,
      sessionId: step.stepId,
      directRoles: [],
      roles: [],
    };
    const rows = supplied ?? (await this.facts.collect(holder, ids));
    const facts = subject.kind === 'GROUP' ? rows.filter((row) => row.stepId === step.stepId) : rows;
    const trigger = facts.find((row) => row.stepId === step.stepId);
    if (!trigger) return null;
    // Ticket facts are returned in ticketPosition order and include only steps held by this actor.
    const anchor = subject.kind === 'TICKET' ? facts[0] : trigger;
    const context = composeAnalysisContext(facts);
    const fingerprint = fingerprintOf(context, ANALYSIS_CONTEXT_VERSION, providerMode);
    const work: NewRequestAnalysis = {
      organizationId: step.organizationId,
      subjectKind: subject.kind,
      subjectId: subject.id,
      stepId: anchor.stepId,
      stepKind: anchor.role === 'NEED' ? 'NEED' : 'SPEND',
      providerMode,
      fingerprint,
      attempt: 1,
    };
    return { context, work, holder, facts };
  }

  async currentStep(row: RequestAnalysisRecord) {
    const step = await this.requests.openAnalysisStep(row.stepId);
    if (!step || (step.assignedAt !== null && step.assignedAt > row.createdAt)) return null;
    return step;
  }

  async scan() {
    const provider = await this.mode();
    if (!provider) return;
    const newest = await this.requests.openStepsAfter(null, 50);
    await this.admitPage(newest, provider);
    let after = this.cursor ?? newest.next;
    for (let page = 1; page < 10 && after; page += 1) {
      const steps = await this.requests.openStepsAfter(after, 50);
      await this.admitPage(steps, provider);
      after = steps.next;
    }
    this.cursor = after;
  }

  private async admitPage(page: ScanPage, provider: AiProviderMode) {
    const steps = new Map<string, AnalysisStep>();
    for (const step of page.items) {
      const { kind, id } = subjectOf(step);
      const key = `${kind}:${id}`;
      if (!steps.has(key)) steps.set(key, step);
    }
    const existing = await this.work.hasAnyForSubjects([...steps.values()].map(subjectOf));
    for (const [key, step] of steps) if (!existing.has(key)) await this.enqueueStep(step, provider);
  }

  async admit(work: NewRequestAnalysis) {
    if (!this.configured(work.providerMode)) return null;
    const failed = await this.work.latestFailed(work);
    if (!failed || failed.errorCode === 'AI.SOURCE_STALE') return this.work.insertPending(work);
    if (failed.attempt === 1 && failed.errorCode !== null && retryable.has(failed.errorCode)) {
      return this.work.insertPending({ ...work, attempt: 2 });
    }
    return failed;
  }

  async retry(row: RequestAnalysisRecord, code: string, tx?: DbTx) {
    if (row.attempt === 1 && retryable.has(code)) {
      return this.work.insertPending(
        {
          ...row,
          attempt: 2,
          subjectKind: row.subjectKind as NewRequestAnalysis['subjectKind'],
          stepKind: row.stepKind as NewRequestAnalysis['stepKind'],
        },
        tx,
      );
    }
    return null;
  }
}
