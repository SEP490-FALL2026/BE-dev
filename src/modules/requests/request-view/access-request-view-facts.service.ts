import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { k1PaidThroughOn } from '../../../core/term-limit';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { AssessmentReadRepo } from '../access-request/assessment-read.repo';
import type { LatestReply } from '../request-reply/request-reply.types';
import { RequestReplyRepo } from '../request-reply/request-reply.repo';

export type PlanSwitchOutcome = 'REVOKE_AFTER_GRANT' | 'NOTHING_TO_REVOKE' | 'NOT_REVOKED';

export interface PlanSwitchRawView {
  fromAssignmentId: string;
  fromPlan: { id: string; name: string };
  fromProvisioningType: 'K1' | 'K2' | 'K3' | 'K4' | 'K5';
  fromMonthlyPrice: { amountMinor: bigint; currency: string } | null;
  fromPaidThroughOn: BusinessDate | null;
  outcome: PlanSwitchOutcome | null;
  revocationTaskId: string | null;
}

function parseSwitchOutcome(after: Record<string, unknown> | null | undefined): {
  outcome: PlanSwitchOutcome | null;
  revocationTaskId: string | null;
} {
  const mode = after?.mode;
  const outcome: PlanSwitchOutcome | null =
    mode === 'REVOKE_AFTER_GRANT' || mode === 'NOTHING_TO_REVOKE' || mode === 'NOT_REVOKED' ? mode : null;
  const revocationTaskId = typeof after?.revocationTaskId === 'string' ? after.revocationTaskId : null;
  return { outcome, revocationTaskId };
}

/** Batch-loads cross-module facts and latest resubmission reply needed to render one access request detail view. */
@Injectable()
export class AccessRequestViewFactsService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly assessments: AssessmentReadRepo,
    private readonly replies: RequestReplyRepo,
    private readonly licensing: LicensingApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async load(record: AccessRequestRecord, peopleIds: string[]) {
    const [people, plans, department, costCenters, proposal, rawReply, planSwitch] = await Promise.all([
      this.organizationReads.getEmployees(peopleIds),
      record.planId === null ? Promise.resolve([]) : this.catalog.getPlanSummaries([record.planId]),
      this.organizationReads.getDepartmentBrief(record.departmentId),
      record.costCenterId === null
        ? Promise.resolve([])
        : this.organizationReads.costCentersByIds([record.costCenterId]),
      record.branch === 'NEW_SOFTWARE' ? this.assessments.findProposal(record.id) : Promise.resolve(null),
      this.replies.latestOf(record.id),
      this.loadPlanSwitch(record),
    ]);

    let latestReply: LatestReply | null = null;
    if (rawReply) {
      const author =
        people.find((employee) => employee.id === rawReply.authorEmployeeId) ??
        (await this.organizationReads.getEmployees([rawReply.authorEmployeeId]))[0];
      if (!author) {
        throw new Error(`The reply author ${rawReply.authorEmployeeId} of the request ${record.id} does not exist.`);
      }
      latestReply = {
        kind: rawReply.kind,
        note: rawReply.note,
        author: { id: author.id, name: author.fullName },
        createdAt: rawReply.createdAt,
      };
    }

    return { people, plans, department, costCenters, proposal, latestReply, planSwitch };
  }

  private async loadPlanSwitch(record: AccessRequestRecord): Promise<PlanSwitchRawView | null> {
    const fromId = record.switchFromAssignmentId;
    if (!fromId) return null;
    const [seat] = await this.licensing.findAssignmentsByIds([fromId]);
    if (!seat) return null;
    const [target] = await this.catalog.findPlanSeatTargets([seat.planId]);
    if (!target) return null;

    const quote = await this.catalog.getPlanPrice(seat.planId);
    const fromMonthlyPrice = this.monthlyFromQuote(quote);
    const today = await this.organizationReads.businessToday();
    const fromPaidThroughOn =
      target.provisioningType === 'K1' && seat.billingAnchorOn && seat.personalCommitmentMonths
        ? k1PaidThroughOn(seat.billingAnchorOn, today, seat.personalCommitmentMonths)
        : null;

    const { outcome, revocationTaskId } =
      record.state === 'COMPLETED'
        ? await this.loadSwitchOutcome(record.id)
        : { outcome: null, revocationTaskId: null };

    return {
      fromAssignmentId: fromId,
      fromPlan: { id: target.planId, name: target.planName },
      fromProvisioningType: target.provisioningType,
      fromMonthlyPrice,
      fromPaidThroughOn,
      outcome,
      revocationTaskId,
    };
  }

  private monthlyFromQuote(
    quote: Awaited<ReturnType<CatalogApi['getPlanPrice']>>,
  ): { amountMinor: bigint; currency: string } | null {
    if (!quote || quote.kind !== 'RECURRING' || !quote.unitPrice) return null;
    const divisor = quote.billingCycle === 'ANNUAL' ? 12n : quote.billingCycle === 'QUARTERLY' ? 3n : 1n;
    return { amountMinor: quote.unitPrice.amountMinor / divisor, currency: quote.unitPrice.currency };
  }

  private async loadSwitchOutcome(requestId: string): Promise<{
    outcome: PlanSwitchOutcome | null;
    revocationTaskId: string | null;
  }> {
    const { rows } = await this.runner.run((tx) =>
      this.audit.pageOfResources(tx, [{ type: 'ACCESS_REQUEST', id: requestId }], {
        actions: ['ACCESS_REQUEST.PLAN_SWITCH_APPLIED'],
        onlySubject: null,
        skip: 0,
        take: 1,
      }),
    );
    const after = rows[0]?.after;
    return parseSwitchOutcome(after && typeof after === 'object' ? after : null);
  }
}
