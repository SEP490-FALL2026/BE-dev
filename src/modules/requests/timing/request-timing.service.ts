import { Injectable } from '@nestjs/common';
import { addDays, businessDateAt, type BusinessDate } from '../../../core/business-date';
import { instantAtWallClock } from '../../../core/working-days';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import type { AuditResourceRef } from '../../audit/public/audit.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { RequestReadAccessService } from '../request-view/request-read-access.service';
import { stepWaitKey, summaryOf, type StepWaitEvent, type TimingSummaryResult } from './request-timing-summary.policy';
import { timingsOf, type RequestTimings } from './request-timing.policy';
import { RequestTimingRepo } from './request-timing.repo';

const STEP_WAIT_ACTIONS = [
  'ACCESS_REQUEST.STEP_WAITING',
  'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
  'ACCESS_REQUEST.STEP_NOT_REQUIRED',
] as const;

const AUDIT_PAGE_SIZE = 500;

/** The time a request took, for the people who may read the request (`US-05-15`, `canReadRequest`) and Super Admin KPI-2. */
@Injectable()
export class RequestTimingService {
  constructor(
    private readonly repo: RequestTimingRepo,
    private readonly readAccess: RequestReadAccessService,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  /** Throws AccessRequestNotFoundError when the request does not exist or the caller may not read it. */
  async timingsOf(actor: AuthenticatedPrincipal, requestId: string): Promise<RequestTimings & { requestId: string }> {
    const source = await this.repo.sourceOf(requestId);
    if (source === null || !(await this.readAccess.accessOf(actor, source)).read) {
      throw new AccessRequestNotFoundError();
    }

    return { requestId, ...timingsOf(source.facts) };
  }

  async summary(
    _actor: AuthenticatedPrincipal,
    query: { readonly from: BusinessDate; readonly to: BusinessDate; readonly departmentId?: string },
  ): Promise<TimingSummaryResult> {
    return this.runner.run(async (tx) => {
      const organization = await this.organizationReads.getOrganization(tx);
      const timeZone = organization?.timeZone ?? 'Asia/Ho_Chi_Minh';
      const windowStart = instantAtWallClock({ date: query.from, msOfDay: 0 }, timeZone);
      const windowEndExclusive = instantAtWallClock({ date: addDays(query.to, 1), msOfDay: 0 }, timeZone);
      const requests = await this.repo.factsInWindow(tx, {
        windowStart,
        windowEndExclusive,
        departmentId: query.departmentId,
      });

      const stepRefs: AuditResourceRef[] = [];
      for (const req of requests) {
        if ((req.type !== 'GRANT' && req.type !== 'GROUP_GRANT') || req.facts.grantCompletedAt === null) continue;
        const completedDate = businessDateAt(req.facts.grantCompletedAt, timeZone);
        if (completedDate < query.from || completedDate > query.to) continue;
        for (const step of req.needSteps) {
          stepRefs.push({ type: 'ACCESS_REQUEST_STEP', id: step.id });
        }
      }

      const eventsByStepKey = await this.loadStepWaitEvents(tx, stepRefs);

      return summaryOf({
        from: query.from,
        to: query.to,
        timeZone,
        requests,
        eventsByStepKey,
      });
    });
  }

  private async loadStepWaitEvents(
    tx: DbTx,
    stepRefs: readonly AuditResourceRef[],
  ): Promise<Map<string, Omit<StepWaitEvent, 'stepCreatedAt'>[]>> {
    const grouped = new Map<string, Omit<StepWaitEvent, 'stepCreatedAt'>[]>();
    if (stepRefs.length === 0) return grouped;

    let skip = 0;
    let total = 0;
    do {
      const page = await this.audit.pageOfResources(tx, stepRefs, {
        actions: STEP_WAIT_ACTIONS,
        onlySubject: null,
        skip,
        take: AUDIT_PAGE_SIZE,
      });
      total = page.total;
      for (const row of page.rows) {
        const parsed = toStepWaitEntry(row);
        if (!parsed) continue;
        const list = grouped.get(parsed.key) ?? [];
        list.push(parsed.event);
        grouped.set(parsed.key, list);
      }
      if (page.rows.length === 0) break;
      skip += page.rows.length;
    } while (skip < total);

    return grouped;
  }
}

function toStepWaitEntry(row: {
  action: string;
  occurredAt: Date;
  after: Record<string, unknown> | null;
}): { key: string; event: Omit<StepWaitEvent, 'stepCreatedAt'> } | null {
  const after = row.after;
  const requestId = typeof after?.requestId === 'string' ? after.requestId : null;
  const stepCreatedAtRaw = typeof after?.stepCreatedAt === 'string' ? after.stepCreatedAt : null;
  if (!requestId || !stepCreatedAtRaw) return null;
  const stepCreatedAt = new Date(stepCreatedAtRaw);
  if (Number.isNaN(stepCreatedAt.getTime())) return null;

  return {
    key: stepWaitKey(requestId, stepCreatedAt),
    event: {
      action: row.action,
      occurredAt: row.occurredAt,
      waitingReason: typeof after?.waitingReason === 'string' ? after.waitingReason : null,
      requesterBecameHead: after?.requesterBecameHead === true,
    },
  };
}
