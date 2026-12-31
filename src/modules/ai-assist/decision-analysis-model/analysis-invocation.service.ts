import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { aiInvocationEvent } from '../invocation/invocation-audit-event.mapper';
import { AiInvocationHistoryStore } from '../invocation/invocation-history-store.types';
import type { CheckedAiPayload } from '../invocation/invocation-content.json';
import { AI_JOB_TIMING, CONFIGURATION_DEFERRAL } from '../invocation/ai-job-queue.types';
import { AiInvocationRepo } from '../invocation/invocation.repo';
import type { InvocationOutcome } from '../invocation/invocation.types';
import { RequestAnalysisRepo, sourceRevisionOf, type RequestAnalysisRecord } from '../invocation/request-analysis.repo';
import { AnalysisClaimLost } from './analysis-invocation.errors';
import { AnalysisWorkService } from './analysis-work.service';

export const ANALYSIS_FEATURE = 'ACCESS_REQUEST_ANALYSIS' as const;
const ACTIVE_INVOCATION_INDEX = 'ai_invocations_active_per_revision';
type Prepared = NonNullable<Awaited<ReturnType<AnalysisWorkService['prepare']>>>;

@Injectable()
export class AnalysisInvocationService {
  private readonly logger = new Logger(AnalysisInvocationService.name);

  constructor(
    private readonly transactions: TransactionRunner,
    private readonly invocations: AiInvocationRepo,
    private readonly history: AiInvocationHistoryStore,
    private readonly audit: AuditApi,
    private readonly work: RequestAnalysisRepo,
    private readonly queue: AnalysisWorkService,
  ) {}

  async admit(row: RequestAnalysisRecord, source: Prepared, at: Date): Promise<string | null> {
    return this.transactions
      .run(async (tx) => {
        const revision = sourceRevisionOf(row.subjectKind, row.subjectId, row.fingerprint, row.id);
        const { id } = await this.invocations.insertRunning(tx, {
          organizationId: row.organizationId,
          feature: ANALYSIS_FEATURE,
          actorAppUserId: source.holder.appUserId,
          actorEmployeeId: source.holder.employeeId,
          providerMode: row.providerMode,
          sourceRevision: revision,
          at,
          startedAt: at,
        });
        if (!(await this.work.attachInvocation(tx, row.id, id))) throw new AnalysisClaimLost();
        await this.history.recordAdmitted(tx, {
          invocationId: id,
          organizationId: row.organizationId,
          at,
          context: source.context.wire,
        });
        await this.audit.record(
          tx,
          aiInvocationEvent('REQUESTED', source.holder, row.organizationId, id, ANALYSIS_FEATURE, {
            providerMode: row.providerMode,
          }),
        );
        return id;
      })
      .catch(async (error: unknown) => {
        if (error instanceof AnalysisClaimLost) return null;
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
        const target = error.meta?.target;
        const matchesIndex =
          target === ACTIVE_INVOCATION_INDEX || (Array.isArray(target) && target.includes(ACTIVE_INVOCATION_INDEX));
        if (error.meta?.modelName !== 'AiInvocation' && !matchesIndex) throw error;
        this.logger.error(
          `Could not admit the decision-analysis invocation: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
        await this.work.finish(row.id, { status: 'FAILED', readings: null, errorCode: 'AI.INTERNAL_ERROR' });
        return null;
      });
  }

  async finish(input: {
    row: RequestAnalysisRecord;
    source: Prepared;
    invocationId: string;
    outcome: InvocationOutcome;
    readings: CheckedAiPayload | null;
    stopped: boolean;
    deferSeconds?: number;
    at: Date;
  }): Promise<boolean> {
    const { row, source, invocationId, outcome, readings, stopped, deferSeconds, at } = input;
    return this.transactions.run(async (tx) => {
      const status = outcome.status === 'FAILED' ? 'FAILED' : 'DONE';
      const updated =
        stopped || deferSeconds !== undefined
          ? await this.work.releaseToPending(
              row.id,
              tx,
              deferSeconds,
              deferSeconds !== undefined && outcome.errorCode === CONFIGURATION_DEFERRAL,
            )
          : await this.work.finish(row.id, { status, readings, errorCode: outcome.errorCode }, tx);
      if (!updated) return false;

      await this.invocations.finish(tx, invocationId, outcome, at);
      if (outcome.content) {
        await this.history.recordAnswered(tx, {
          invocationId,
          organizationId: row.organizationId,
          at,
          context: source.context.wire,
          answer: outcome.content,
        });
      }
      await this.audit.record(
        tx,
        aiInvocationEvent(
          status === 'FAILED' ? 'FAILED' : 'COMPLETED',
          source.holder,
          row.organizationId,
          invocationId,
          ANALYSIS_FEATURE,
          {
            status: outcome.status,
            providerMode: row.providerMode,
            errorCode: outcome.errorCode,
          },
        ),
      );
      if (!stopped && deferSeconds === undefined && status === 'FAILED' && outcome.errorCode) {
        await this.queue.retry(row, outcome.errorCode, tx);
      }
      return true;
    });
  }

  async expire(at: Date) {
    const stuckBefore = new Date(at.getTime() - AI_JOB_TIMING.runningStuckSeconds * 1000);
    let firstError: unknown;
    let hasError = false;
    try {
      await this.transactions.run(async (tx) => {
        const running = await this.work.expireRunning(tx);
        for (const row of running) {
          if (row.invocationId) {
            await this.invocations.expire(tx, row.invocationId, stuckBefore, at);
          }
        }
        for (const row of [...running, ...(await this.work.expirePending(tx))]) {
          if (row.errorCode) await this.queue.retry(row, row.errorCode, tx);
        }
      });
    } catch (error) {
      firstError = error;
      hasError = true;
    }
    try {
      await this.transactions.run((tx) => this.invocations.expireStuckCeiling(tx, stuckBefore, at));
    } catch (error) {
      if (!hasError) {
        firstError = error;
        hasError = true;
      }
    }
    if (hasError) throw firstError;
  }
}
