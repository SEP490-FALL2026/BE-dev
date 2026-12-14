import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { ProposalRecord } from '../access-request/assessment-record.types';
import {
  PricingViewService,
  type CostView,
  type MoneyView,
  type PricingView,
  type VendorChargeUntilRenewalView,
} from './pricing-view.service';
import { RequestCostViewService } from './request-cost-view.service';
import type { BlockReason } from '../spend/budget-check.policy';
import type { SpendStage } from '../access-request/access-request.types';
import { SpendStatusService, type SpendStatusReader, type SpendStatusView } from '../spend/spend-status.service';
import { AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { viewFactsOf, hasSpendStep } from '../access-request/access-request.policy';
import {
  AccessRequestViewFactsService,
  type PlanSwitchOutcome,
  type PlanSwitchRawView,
} from './access-request-view-facts.service';
import { RequestReadAccessService } from './request-read-access.service';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type {
  AccessRequestRecord,
  ApprovalRecordRecord,
  NeedStepRecord,
  TicketRef,
} from '../access-request/access-request.types';
import type { ReadableCancelCause } from '../access-request/group-request.types';
import type { LimitExemption } from '../request-limits/request-limits.policy';
import type { LatestReply } from '../request-reply/request-reply.types';

export interface EmployeeRefView {
  employeeId: string;
  employeeCode: string;
  fullName: string;
}

/** The decision of the need step as a reader sees it: who decided, in which role, what, why and when. */
export interface NeedDecisionView extends Omit<ApprovalRecordRecord, 'decidedByEmployeeId'> {
  decidedBy: EmployeeRefView;
}

export interface NeedStepView extends Omit<
  NeedStepRecord,
  'assigneeEmployeeId' | 'samePersonAsSpend' | 'slaWorkingDays'
> {
  assignee: EmployeeRefView | null;
  slaWorkingDays: number | null;
}

/** Where the request stands on its way to the spending approver, as the wire writes it (`BR-MF1-06g`). */
export interface SpendView {
  stage: SpendStage;
  blockedReasons: (BlockReason | 'PRICE_MISSING')[];
  /** How far over the base (waiting for the reserve to be confirmed) or over the reserve (blocked for that); null otherwise. */
  overBy: MoneyView | null;
  refusalReason: string | null;
  /** What the first check took from the reserve, with its cap (budget-lite H2); null when it took nothing. */
  reserveDraw: MoneyView | null;
  reserveDrawCap: MoneyView | null;
}

export interface PlanSwitchView {
  fromAssignmentId: string;
  fromPlan: { id: string; name: string };
  fromProvisioningType: 'K1' | 'K2' | 'K3' | 'K4' | 'K5';
  fromMonthlyPrice: MoneyView | null;
  fromPaidThroughOn: string | null;
  outcome: PlanSwitchOutcome | null;
  revocationTaskId: string | null;
}

/** A request as a reader sees it: the record with the names of the people, the plan, the department and the Cost Center. */
export interface AccessRequestView extends Omit<
  AccessRequestRecord,
  | 'organizationId'
  | 'oneStepBlockedReason'
  | 'switchFromAssignmentId'
  | 'planId'
  | 'departmentId'
  | 'costCenterId'
  | 'requesterEmployeeId'
  | 'beneficiaryEmployeeIds'
  | 'needStep'
  | 'needSteps'
  | 'lines'
  | 'needDecision'
  | 'withdrawal'
  | 'cancellation'
  | 'serviceAccount'
  | 'renewal'
  | 'policy'
  | 'pricing'
  | 'budgetYear'
  | 'planLine'
  | 'offPlan'
  | 'ticket'
> {
  plan: { planId: string; planName: string; applicationId: string; applicationName: string } | null;
  /** What the Employee declared of software that is not in the catalog; null for any other request. */
  proposal: ProposalRecord | null;
  department: { id: string; code: string; name: string };
  /** Null for a free internal request of a department that has no Cost Center in use (`QĐ-87g(2)`). */
  costCenter: { id: string; code: string } | null;
  requester: EmployeeRefView;
  /** The one person it is for; null for a request for a group, which reads its people from `GET /access-requests/{id}/lines`. */
  beneficiary: EmployeeRefView | null;
  /** How many people the request is for, those refused or withdrawn included: 1 for any request but one for a group. */
  lineCount: number;
  /** The chain of steps is not listed: whether a spend step stands in it is the one fact a reader needs. */
  policy: { version: number; hasSpendStep: boolean; slaWorkingDays: number };
  budgetYear: number | null;
  pricing: PricingView;
  /** The cost by the year before tax, with the part of the year after (`QĐ-111j`, `QĐ-111k`); null when nothing is priced by the month. */
  cost: CostView | null;
  vendorChargeUntilRenewal?: VendorChargeUntilRenewalView;
  /** Where the request stands on its way to the spending approver, for a request that costs money; never what is left of the budget. */
  spend: SpendView | null;
  needStep: NeedStepView;
  /** Null until the need step is decided. */
  needDecision: NeedDecisionView | null;
  /** Who withdrew the request, when and why; null unless it was withdrawn or waits for the IT Admin to close its task. */
  withdrawal: WithdrawalView | null;
  /** Who closed the request because its beneficiary left, when, why and the note given; null for any other request. */
  cancellation: CancellationView | null;
  /** What a request for the renewal of a right adds; null for any other request. */
  renewal: RenewalView | null;
  /** What a request for a service account adds; null for any other request. */
  serviceAccount: ServiceAccountView | null;
  /** Why the request was left out of GH-1/GH-2 when it was sent (`QĐ-110q`); null for every other request. */
  limitExemption: LimitExemption | null;
  planSwitch: PlanSwitchView | null;
  /** Ticket membership reference when submitted inside a ticket; null for standalone requests. */
  ticketRef: TicketRef | null;
  /** Latest human resubmission reply attached to this request; null when none exists. */
  latestReply: LatestReply | null;
}

export interface RenewalView {
  assignmentId: string;
  previousExpectedEndDate: string;
  newExpectedEndDate: string | null;
  consecutiveMonths: number;
  /** The record approval wrote after the old one; null until the request is approved. */
  applied: { successorAssignmentId: string; appliedAt: Date } | null;
}

export interface ServiceAccountView {
  purpose: string;
  expectedIdentifier: string;
  responsible: EmployeeRefView;
  boundary: {
    state: 'PENDING' | 'ACCEPTED' | 'REJECTED';
    reason: string | null;
    decidedBy: EmployeeRefView | null;
    decidedAt: Date | null;
    selfExecuted: boolean;
  };
}

export interface WithdrawalView {
  requestedBy: EmployeeRefView;
  requestedAt: Date;
  reason: string | null;
  /** Null while the IT Admin has still to close the task of the grant that failed. */
  withdrawnAt: Date | null;
}

export interface CancellationView {
  /** Null when the conversion command closed the request for the spending approver (`SPENDING_APPROVER_PARTY`, OD-6). */
  cancelledBy: EmployeeRefView | null;
  cancelledAt: Date;
  cause: ReadableCancelCause;
  note: string | null;
}

/** Reading a request (`US-05-03` AC-12: who holds the step and why). Only the people `canReadRequest` names see it. */
@Injectable()
export class AccessRequestQueryService {
  constructor(
    private readonly repo: AccessRequestRepo,
    private readonly facts: AccessRequestViewFactsService,
    private readonly pricing: PricingViewService,
    private readonly costs: RequestCostViewService,
    private readonly spendStatus: SpendStatusService,
    private readonly readAccess: RequestReadAccessService,
  ) {}

  async get(actor: AuthenticatedPrincipal, id: string): Promise<AccessRequestView> {
    const record = await this.repo.findById(id);
    // Whoever reads the history of the request reads its detail too: the head of its department, the spending approver once a
    // spend step was opened, Finance once its spend was approved (`US-06-09` AC-2). Nobody else learns that it exists.
    const access = record && (await this.readAccess.accessOf(actor, this.subjectOf(record)));
    if (!record || !access?.read) throw new AccessRequestNotFoundError();

    const headsRequestDepartment = await this.readAccess.heads(actor, record.departmentId);

    return this.view(record, { employeeId: actor.employeeId, roles: actor.roles, headsRequestDepartment });
  }

  private subjectOf(record: AccessRequestRecord) {
    return {
      ...viewFactsOf(record),
      id: record.id,
      isGroup: record.type === 'GROUP_GRANT',
      departmentId: record.departmentId,
    };
  }

  /** The record with its names, read in the calls of the facades of the other modules (one read each, not one per row). */
  async view(record: AccessRequestRecord, reader?: SpendStatusReader): Promise<AccessRequestView> {
    const { needStep } = record;
    const beneficiaryId = record.type === 'GROUP_GRANT' ? null : record.beneficiaryEmployeeIds[0];
    const peopleIds = [
      ...new Set(
        [
          record.requesterEmployeeId,
          beneficiaryId,
          needStep.assigneeEmployeeId,
          record.needDecision?.decidedByEmployeeId ?? null,
          record.withdrawal?.requestedByEmployeeId ?? null,
          record.cancellation?.cancelledByEmployeeId ?? null,
          record.serviceAccount?.responsibleEmployeeId ?? null,
          record.serviceAccount?.boundaryDecidedByEmployeeId ?? null,
        ].filter((v) => v !== null),
      ),
    ];
    const [
      { people, plans, department, costCenters, proposal, latestReply, planSwitch },
      spend,
      vendorChargeUntilRenewal,
    ] = await Promise.all([
      this.facts.load(record, peopleIds),
      this.spendStatus.of(record, reader),
      record.branch === 'INTERNAL_FREE' || record.pricing.status === 'NOT_APPLICABLE'
        ? Promise.resolve(undefined)
        : this.pricing.vendorChargeUntilRenewalOf(record.planId),
    ]);
    const spendView = spend && (await this.spendViewOf(spend));
    const person = (id: string): EmployeeRefView => {
      const found = people.find((candidate) => candidate.id === id);
      if (!found) throw new Error(`The employee ${id} of the request ${record.id} does not exist.`);

      return { employeeId: found.id, employeeCode: found.employeeCode, fullName: found.fullName };
    };
    const plan = plans[0] ?? null;
    const costCenter = costCenters[0] ?? null;
    if ((record.planId !== null && !plan) || !department || (record.costCenterId !== null && !costCenter)) {
      throw new Error(`The request ${record.id} points at a missing record.`);
    }

    const { assigneeEmployeeId, ...legacyStep } = needStep;
    const step = { ...legacyStep };
    Reflect.deleteProperty(step, 'samePersonAsSpend');
    const decision = record.needDecision;

    return {
      id: record.id,
      type: record.type,
      branch: record.branch,
      state: record.state,
      routing: record.routing ?? { mode: 'VIA_HEAD', oneStepReason: null },
      plan: plan && {
        planId: plan.planId,
        planName: plan.planName,
        applicationId: plan.applicationId,
        applicationName: plan.applicationName,
      },
      proposal,
      department: { id: department.id, code: department.code, name: department.name },
      costCenter: costCenter && { id: costCenter.id, code: costCenter.code },
      requester: person(record.requesterEmployeeId),
      beneficiary: beneficiaryId === null ? null : person(beneficiaryId),
      lineCount: record.beneficiaryEmployeeIds.length,
      businessReason: record.businessReason,
      termMonths: record.termMonths,
      termUntilYearEnd: record.termUntilYearEnd ?? false,
      expectedEndDate: record.expectedEndDate,
      spend: spendView,
      budgetYear: record.pricing.budgetYear,
      pricing: await this.pricing.view(record.pricing),
      cost: await this.costs.of(record, record.pricing),
      ...(vendorChargeUntilRenewal ? { vendorChargeUntilRenewal } : {}),
      policy: {
        version: record.policy.version,
        hasSpendStep: hasSpendStep(record.policy),
        slaWorkingDays: record.policy.slaWorkingDays,
      },
      submittedAt: record.submittedAt,
      ticketRef: record.ticket,
      latestReply,
      withdrawal:
        record.withdrawal === null
          ? null
          : {
              requestedBy: person(record.withdrawal.requestedByEmployeeId),
              requestedAt: record.withdrawal.requestedAt,
              reason: record.withdrawal.reason,
              withdrawnAt: record.withdrawal.withdrawnAt,
            },
      cancellation:
        record.cancellation === null
          ? null
          : {
              cancelledBy:
                record.cancellation.cancelledByEmployeeId === null
                  ? null
                  : person(record.cancellation.cancelledByEmployeeId),
              cancelledAt: record.cancellation.cancelledAt,
              cause: record.cancellation.cause,
              note: record.cancellation.note,
            },
      serviceAccount: this.serviceAccountOf(record.serviceAccount, person),
      limitExemption: record.limitExemption ?? null,
      planSwitch: await this.planSwitchViewOf(planSwitch),
      renewal: this.renewalOf(record.renewal),
      needStep: {
        ...step,
        slaWorkingDays: step.state === 'NOT_REQUIRED' ? null : step.slaWorkingDays,
        assignee: assigneeEmployeeId === null ? null : person(assigneeEmployeeId),
      },
      needDecision:
        decision === null
          ? null
          : {
              decision: decision.decision,
              decidedBy: person(decision.decidedByEmployeeId),
              deciderRole: decision.deciderRole,
              reason: decision.reason,
              decidedAt: decision.decidedAt,
            },
    };
  }

  private async planSwitchViewOf(raw: PlanSwitchRawView | null | undefined): Promise<PlanSwitchView | null> {
    if (!raw) return null;
    return {
      ...raw,
      fromMonthlyPrice: raw.fromMonthlyPrice ? await this.pricing.moneyView(raw.fromMonthlyPrice) : null,
    };
  }

  private async spendViewOf(status: SpendStatusView): Promise<SpendView> {
    const money = async (of: SpendStatusView['overBy']) =>
      of && (await this.pricing.moneyView({ amountMinor: of.minor, currency: of.currency }));

    return {
      stage: status.stage,
      blockedReasons: status.blockedReasons,
      overBy: await money(status.overBy),
      refusalReason: status.refusalReason,
      reserveDraw: await money(status.reserveDraw),
      reserveDrawCap: await money(status.reserveDrawCap),
    };
  }

  private renewalOf(detail: AccessRequestRecord['renewal']): RenewalView | null {
    if (detail === null) return null;

    return {
      assignmentId: detail.assignmentId,
      previousExpectedEndDate: detail.previousExpectedEndDate,
      newExpectedEndDate: detail.newExpectedEndDate,
      consecutiveMonths: detail.consecutiveMonths,
      applied:
        detail.successorAssignmentId !== null && detail.appliedAt !== null
          ? { successorAssignmentId: detail.successorAssignmentId, appliedAt: detail.appliedAt }
          : null,
    };
  }

  private serviceAccountOf(
    detail: AccessRequestRecord['serviceAccount'],
    person: (id: string) => EmployeeRefView,
  ): ServiceAccountView | null {
    if (detail === null) return null;
    const { boundaryDecidedByEmployeeId: decidedById } = detail;

    return {
      purpose: detail.purpose,
      expectedIdentifier: detail.expectedIdentifier,
      responsible: person(detail.responsibleEmployeeId),
      boundary: {
        state: detail.boundaryState,
        reason: detail.boundaryReason,
        decidedBy: decidedById === null ? null : person(decidedById),
        decidedAt: detail.boundaryDecidedAt,
        selfExecuted: detail.boundarySelfExecuted,
      },
    };
  }
}
