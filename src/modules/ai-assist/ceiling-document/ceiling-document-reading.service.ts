import { Inject, Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetsApi, type CeilingDocumentPdf, type CeilingDocumentPdfHandle } from '../../budgets/public/budgets.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { AiServiceDocumentUnreadableError, AiServiceTimeoutError } from '../ai-service/ai-service.errors';
import { ProviderBreaker, type BreakerGrantedPermit } from '../ai-service/provider-breaker.policy';
import { aiInvocationEvent } from '../invocation/invocation-audit-event.mapper';
import { AiInvocationHistoryStore } from '../invocation/invocation-history-store.types';
import { AiDisabledError, AiProviderUnavailableError } from '../invocation/invocation.errors';
import { AiInvocationRepo } from '../invocation/invocation.repo';
import { ProviderModeService } from '../invocation/provider-mode.service';
import { verifyCeilingSpans } from './ceiling-span.policy';

const FEATURE = 'CEILING_DOCUMENT_READING' as const;
const CEILING_PDF_MAX_BYTES = 3 * 1024 * 1024;
const CEILING_AI_TIMEOUT_MS = 30_000;
const CEILING_HOURLY_LIMIT = 30;
const CEILING_RATE_WINDOW_MS = 3_600_000;

export type CeilingCheckOutcome =
  | { status: 'OK'; part: CeilingDocumentPdf }
  | { status: 'MISSING' | 'CYCLE_NOT_FOUND' | 'YEAR_PAST' }
  | { status: 'RATE_LIMITED'; retryAfterSeconds: number };

function errorCodeOfSaved(status: 'MISSING' | 'CYCLE_NOT_FOUND' | 'YEAR_PAST'): string {
  if (status === 'YEAR_PAST') return 'BUDGET.CYCLE_YEAR_PAST';
  if (status === 'CYCLE_NOT_FOUND') return 'BUDGET.CYCLE_NOT_FOUND';
  return 'BUDGET_CYCLE.CEILING_DOCUMENT_MISSING';
}

@Injectable()
export class CeilingDocumentReadingService {
  private readonly breaker = new ProviderBreaker();

  @Inject(AccountRateLimiter)
  private readonly rateLimiter!: AccountRateLimiter;

  @Inject(AuditApi)
  private readonly audit!: AuditApi;

  constructor(
    private readonly budgets: BudgetsApi,
    private readonly parameters: OperatingParametersApi,
    private readonly providers: ProviderModeService,
    private readonly clients: AiServiceClients,
    private readonly invocations: AiInvocationRepo,
    private readonly history: AiInvocationHistoryStore,
    private readonly transactions: TransactionRunner,
  ) {}

  async check(actor: AuthenticatedPrincipal, year: number): Promise<CeilingCheckOutcome> {
    const checkedAt = new Date();
    const checkedAtIso = checkedAt.toISOString();
    if ((await this.parameters.getValue('AI_ENABLED')) !== 'ON') throw new AiDisabledError();

    const lookup = await this.budgets.ceilingDocumentOf(year);
    if (lookup.status !== 'OK') return lookup;

    const providerMode = await this.providers.current(FEATURE);
    const client = this.clients.forMode(providerMode);
    if (!client.configured()) throw new AiProviderUnavailableError();
    let permit: BreakerGrantedPermit = 'CLOSED';
    if (providerMode === 'MODEL') {
      const granted = this.breaker.allows(Date.now());
      if (granted === 'DENIED') throw new AiProviderUnavailableError();
      permit = granted;
    }

    try {
      return await this.checkPermitted(
        actor,
        year,
        lookup.handle,
        providerMode,
        client,
        permit,
        checkedAt,
        checkedAtIso,
      );
    } finally {
      if (providerMode === 'MODEL' && permit === 'TRIAL') this.breaker.cancelTrial();
    }
  }

  private async checkPermitted(
    actor: AuthenticatedPrincipal,
    year: number,
    handle: CeilingDocumentPdfHandle,
    providerMode: 'MODEL' | 'SIMULATED',
    client: ReturnType<AiServiceClients['forMode']>,
    permit: BreakerGrantedPermit,
    checkedAt: Date,
    checkedAtIso: string,
  ): Promise<CeilingCheckOutcome> {
    const quota = await this.rateLimiter.consume({
      bucket: 'ai-ceiling-reading',
      appUserId: actor.appUserId,
      limit: CEILING_HOURLY_LIMIT,
      windowMs: CEILING_RATE_WINDOW_MS,
    });
    if (!quota.allowed) {
      return { status: 'RATE_LIMITED', retryAfterSeconds: Math.max(1, Math.ceil(quota.retryAfterMs / 1000)) };
    }
    if (handle.sizeBytes <= 0 || handle.sizeBytes > CEILING_PDF_MAX_BYTES) {
      return this.recordUnreadable(year, handle.attachmentId, checkedAtIso, providerMode);
    }
    const bytes = Buffer.from(await handle.readBytes(CEILING_PDF_MAX_BYTES + 1));
    if (bytes.length === 0 || bytes.length > CEILING_PDF_MAX_BYTES) {
      return this.recordUnreadable(year, handle.attachmentId, checkedAtIso, providerMode);
    }
    return this.runReading({ actor, year, handle, bytes, providerMode, client, permit, checkedAt, checkedAtIso });
  }

  private async runReading(ctx: {
    actor: AuthenticatedPrincipal;
    year: number;
    handle: CeilingDocumentPdfHandle;
    bytes: Buffer;
    providerMode: 'MODEL' | 'SIMULATED';
    client: ReturnType<AiServiceClients['forMode']>;
    permit: BreakerGrantedPermit;
    checkedAt: Date;
    checkedAtIso: string;
  }): Promise<CeilingCheckOutcome> {
    const { actor, year, handle, bytes, providerMode, client, permit, checkedAt, checkedAtIso } = ctx;
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const admitContext = { documentId: handle.attachmentId, sha256, sizeBytes: bytes.length };
    const invocationId = await this.admit(actor, handle, admitContext, providerMode, checkedAt);

    try {
      const response = await client.readCeilingDecision(
        {
          contractVersion: '2',
          invocationId,
          locale: 'vi',
          document: { mediaType: 'application/pdf', contentBase64: bytes.toString('base64') },
        },
        AbortSignal.timeout(CEILING_AI_TIMEOUT_MS),
      );
      if (providerMode === 'MODEL') this.breaker.recordSuccess(permit);
      return await this.saveCeilingResponse({
        actor,
        year,
        handle,
        invocationId,
        providerMode,
        admitContext,
        checkedAtIso,
        sha256,
        response,
      });
    } catch (error) {
      if (error instanceof AiProviderUnavailableError) throw error;
      return this.handleFailure(error, {
        actor,
        year,
        handle,
        invocationId,
        providerMode,
        permit,
        admitContext,
        checkedAtIso,
      });
    }
  }

  private async saveCeilingResponse(ctx: {
    actor: AuthenticatedPrincipal;
    year: number;
    handle: CeilingDocumentPdfHandle;
    invocationId: string;
    providerMode: 'MODEL' | 'SIMULATED';
    admitContext: { documentId: string; sha256: string; sizeBytes: number };
    checkedAtIso: string;
    sha256: string;
    response: Awaited<ReturnType<ReturnType<AiServiceClients['forMode']>['readCeilingDecision']>>;
  }): Promise<CeilingCheckOutcome> {
    const { actor, year, handle, invocationId, providerMode, admitContext, checkedAtIso, sha256, response } = ctx;
    // Small window between isRunning check and PDF write is accepted (SPEC 0.4 §6.4); finish() still guards history/audit.
    if (!(await this.invocations.isRunning(invocationId))) throw new AiProviderUnavailableError();
    const part: CeilingDocumentPdf = {
      attachmentId: handle.attachmentId,
      checkedAt: checkedAtIso,
      unreadable: false,
      providerMode,
      ...verifyCeilingSpans(response.parsed, response.sourceText),
    };
    const saved = await this.budgets.recordCeilingDocumentPdf(year, handle.attachmentId, part);
    const outcome =
      saved.status !== 'OK'
        ? {
            status: 'FAILED' as const,
            errorCode: errorCodeOfSaved(saved.status),
            metadata: null,
            content: null,
          }
        : this.buildOutcome(response, sha256, part);
    await this.finish(actor, handle.organizationId, invocationId, providerMode, admitContext, outcome);
    return saved;
  }

  private buildOutcome(
    response: Awaited<ReturnType<ReturnType<AiServiceClients['forMode']>['readCeilingDecision']>>,
    sha256: string,
    part: CeilingDocumentPdf,
  ): Parameters<AiInvocationRepo['finish']>[2] {
    return {
      status: response.parseStatus === 'OK' ? 'COMPLETED' : 'NO_VALID_OUTPUT',
      errorCode: response.parseStatus === 'OK' ? null : 'AI.OUTPUT_INVALID',
      metadata: {
        modelId: response.modelId,
        modelRevision: response.modelRevision,
        promptVersion: response.promptVersion,
        schemaVersion: response.schemaVersion,
        configFingerprint: sha256,
        latencyMs: response.latencyMs,
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
      },
      content: {
        promptText: response.promptText,
        rawResponse: response.rawResponse,
        parsed: response.parsed,
        result: { feature: FEATURE, data: part },
      },
    };
  }

  private async handleFailure(
    error: unknown,
    ctx: {
      actor: AuthenticatedPrincipal;
      year: number;
      handle: CeilingDocumentPdfHandle;
      invocationId: string;
      providerMode: 'MODEL' | 'SIMULATED';
      permit: BreakerGrantedPermit;
      admitContext: { documentId: string; sha256: string; sizeBytes: number };
      checkedAtIso: string;
    },
  ): Promise<CeilingCheckOutcome> {
    const { actor, year, handle, invocationId, providerMode, permit, admitContext, checkedAtIso } = ctx;
    if (error instanceof AiServiceDocumentUnreadableError) {
      if (providerMode === 'MODEL') this.breaker.recordSuccess(permit);
      // Small window between isRunning check and PDF write is accepted (SPEC 0.4 §6.4).
      if (!(await this.invocations.isRunning(invocationId))) {
        throw new AiProviderUnavailableError();
      }
      const saved = await this.recordUnreadable(year, handle.attachmentId, checkedAtIso, providerMode);
      await this.finish(actor, handle.organizationId, invocationId, providerMode, admitContext, {
        status: 'FAILED',
        errorCode: saved.status !== 'OK' ? errorCodeOfSaved(saved.status) : 'AI.SOURCE_UNREADABLE',
        metadata: null,
        content: null,
      });
      return saved;
    }
    if (providerMode === 'MODEL') this.breaker.recordCallError(error, Date.now(), permit);
    const code = error instanceof AiServiceTimeoutError ? 'AI.PROVIDER_TIMEOUT' : 'AI.PROVIDER_UNAVAILABLE';
    await this.finish(actor, handle.organizationId, invocationId, providerMode, admitContext, {
      status: 'FAILED',
      errorCode: code,
      metadata: null,
      content: null,
    });
    throw new AiProviderUnavailableError();
  }

  private recordUnreadable(
    year: number,
    attachmentId: string,
    checkedAt: string,
    providerMode: 'MODEL' | 'SIMULATED',
  ): ReturnType<BudgetsApi['recordCeilingDocumentPdf']> {
    return this.budgets.recordCeilingDocumentPdf(year, attachmentId, {
      attachmentId,
      checkedAt,
      unreadable: true,
      providerMode,
    });
  }

  private admit(
    actor: AuthenticatedPrincipal,
    handle: { organizationId: string; attachmentId: string },
    context: { documentId: string; sha256: string; sizeBytes: number },
    providerMode: 'MODEL' | 'SIMULATED',
    at: Date,
  ): Promise<string> {
    const { organizationId, attachmentId } = handle;
    return this.transactions.run(async (tx) => {
      const { id } = await this.invocations.insertRunning(tx, {
        organizationId,
        feature: FEATURE,
        actorAppUserId: actor.appUserId,
        actorEmployeeId: actor.employeeId,
        providerMode,
        sourceRevision: ['CEILING_PDF', attachmentId, randomUUID()].join(':'),
        at,
        startedAt: at,
      });
      await this.history.recordAdmitted(tx, {
        invocationId: id,
        organizationId,
        at,
        context,
      });
      await this.audit.record(tx, aiInvocationEvent('REQUESTED', actor, organizationId, id, FEATURE, { providerMode }));
      return id;
    });
  }

  private finish(
    actor: AuthenticatedPrincipal,
    organizationId: string,
    invocationId: string,
    providerMode: 'MODEL' | 'SIMULATED',
    context: { documentId: string; sha256: string; sizeBytes: number },
    outcome: Parameters<AiInvocationRepo['finish']>[2],
  ): Promise<boolean> {
    const at = new Date();
    return this.transactions.run(async (tx) => {
      const finished = await this.invocations.finish(tx, invocationId, outcome, at);
      if (!finished) return false;
      if (outcome.content !== null) {
        await this.history.recordAnswered(tx, {
          invocationId,
          organizationId,
          context,
          answer: outcome.content,
          at,
        });
      }
      await this.audit.record(
        tx,
        aiInvocationEvent(
          outcome.status === 'FAILED' ? 'FAILED' : 'COMPLETED',
          actor,
          organizationId,
          invocationId,
          FEATURE,
          { providerMode, status: outcome.status, errorCode: outcome.errorCode },
        ),
      );
      return true;
    });
  }
}
