import type { Prisma } from '../../../generated/prisma/client';
import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import { toPricing } from './access-request-pricing.mapper';
import type { NeedStepState, AccessRequestRecord, ReadableNeedWaitingReason, TicketRef } from './access-request.types';
import { requestPolicyJson } from './access-request.json';
import { currentMissingReasonOf } from './access-request.policy';
import { LIMIT_EXEMPTIONS, type LimitExemption } from './access-request.types';

/** What a request is read as: the columns, the people it is for, its need steps with their decisions, and the lines of a group. */
export const SELECT_REQUEST = {
  id: true,
  organizationId: true,
  type: true,
  branch: true,
  state: true,
  routingMode: true,
  oneStepReason: true,
  oneStepBlockedReason: true,
  limitExemption: true,
  replacesAssignmentId: true,
  switchFromAssignmentId: true,
  planId: true,
  requesterEmployeeId: true,
  departmentId: true,
  costCenterId: true,
  businessReason: true,
  termMonths: true,
  termUntilYearEnd: true,
  pricingStatus: true,
  priceMissingReason: true,
  priceKind: true,
  budgetYear: true,
  amountMonths: true,
  amountMinor: true,
  amountCurrency: true,
  unitPriceMinor: true,
  monthlyPriceMinor: true,
  billingCycle: true,
  expectedEndDate: true,
  nextYearAmountMinor: true,
  planLineVersionId: true,
  planLinePosition: true,
  planLineConfirmed: true,
  offPlan: true,
  policy: true,
  submittedAt: true,
  ticketId: true,
  ticketPosition: true,
  ticket: { select: { _count: { select: { items: true } } } },
  withdrawalRequestedAt: true,
  withdrawnByEmployeeId: true,
  withdrawalReason: true,
  withdrawnAt: true,
  cancelledAt: true,
  cancelledByEmployeeId: true,
  cancelCause: true,
  cancelNote: true,
  serviceAccount: {
    select: {
      purpose: true,
      expectedIdentifier: true,
      responsibleEmployeeId: true,
      boundaryState: true,
      boundaryReason: true,
      boundaryDecidedByEmployeeId: true,
      boundaryDecidedAt: true,
      boundarySelfExecuted: true,
    },
  },
  renewal: {
    select: {
      assignmentId: true,
      previousExpectedEndDate: true,
      newExpectedEndDate: true,
      consecutiveMonths: true,
      successorAssignmentId: true,
      appliedAt: true,
    },
  },
  beneficiaries: { select: { employeeId: true }, orderBy: { position: 'asc' } },
  steps: {
    where: { kind: 'NEED' },
    select: {
      id: true,
      state: true,
      assigneeEmployeeId: true,
      routingRow: true,
      waitingReason: true,
      samePersonAsSpend: true,
      slaWorkingDays: true,
      createdAt: true,
      assignedAt: true,
      decidedAt: true,
      approvalRecord: {
        select: {
          decision: true,
          decidedByEmployeeId: true,
          deciderRole: true,
          reason: true,
          decidedAt: true,
        },
      },
    },
    orderBy: { sequence: 'asc' },
  },
  lines: {
    select: {
      employeeId: true,
      state: true,
      needStepId: true,
      expectedEndDate: true,
      endedAt: true,
      endedByEmployeeId: true,
      endReason: true,
      cancelCause: true,
      withdrawalRequestedAt: true,
      beneficiary: { select: { position: true } },
    },
    orderBy: { beneficiary: { position: 'asc' } },
  },
} satisfies Prisma.AccessRequestSelect;

export type RequestRow = Prisma.AccessRequestGetPayload<{ select: typeof SELECT_REQUEST }>;

/**
 * A request that is read as a request has been sent, so it has the moment it was sent: only a draft has none (the table checks it),
 * and a draft is never read here (`AccessRequestRepo.findById` leaves it out). Its Cost Center is the one it is charged to; a free
 * internal request of a department that has none carries none (the table checks that too).
 */
function sentColumns(row: RequestRow): { costCenterId: string | null; submittedAt: Date } {
  if (row.submittedAt === null) {
    throw new Error(
      `The request ${row.id} has not been sent: it is a draft and is read as one only by the draft operations.`,
    );
  }

  return { costCenterId: row.costCenterId, submittedAt: row.submittedAt };
}

/** The exemption a request carries, as the policy knows it; a value the policy does not know (the overlap of a transfer of the old rule) reads as none. */
export function limitExemptionOf(value: string | null): LimitExemption | null {
  return (LIMIT_EXEMPTIONS as readonly string[]).includes(value ?? '') ? (value as LimitExemption) : null;
}

/** A date column that may be empty, as a business date. */
const dayOrNull = (value: Date | null): BusinessDate | null => (value === null ? null : fromDateColumn(value));

/**
 * A request for a group keeps the step of its first head first; the step of a request for one person is the last it has, as a request that was
 * sent back and sent on again has a new one (`QĐ-111ap`, R-24).
 */
function currentNeedStepOf<S>(type: string, steps: readonly S[]): S | undefined {
  return type === 'GROUP_GRANT' ? steps[0] : steps[steps.length - 1];
}

/** Maps ticket columns and aggregate item count to a TicketRef, or null for standalone requests. */
function ticketRefOf(row: RequestRow): TicketRef | null {
  if (row.ticketId === null || row.ticketPosition === null || row.ticket === null) return null;

  return { id: row.ticketId, position: row.ticketPosition, itemCount: row.ticket._count.items };
}

export function toRecord(row: RequestRow): AccessRequestRecord {
  const sent = sentColumns(row);
  const needSteps = row.steps.map((step) => ({
    id: step.id,
    // A need step is only ever held, waiting, approved or refused.
    state: step.state as NeedStepState,
    assigneeEmployeeId: step.assigneeEmployeeId,
    routingRow: step.routingRow,
    waitingReason: step.waitingReason as ReadableNeedWaitingReason | null,
    samePersonAsSpend: step.samePersonAsSpend,
    slaWorkingDays: step.slaWorkingDays,
    createdAt: step.createdAt,
    assignedAt: step.assignedAt,
    decidedAt: step.decidedAt,
    decision: step.approvalRecord && {
      ...step.approvalRecord,
      deciderRole:
        step.approvalRecord.deciderRole === 'MANAGER' ? ('MANAGER' as const) : ('SPENDING_APPROVER' as const),
    },
  }));
  const first = currentNeedStepOf(row.type, needSteps);
  if (!first) throw new Error(`The request ${row.id} has no need step.`);
  const { decision: firstDecision, ...step } = first;

  return {
    // An older release also wrote RATE_MISSING; it is read as the missing price it comes to (`currentMissingReasonOf`).
    oneStepBlockedReason:
      row.oneStepBlockedReason === null
        ? null
        : currentMissingReasonOf(row.oneStepBlockedReason as 'PRICE_MISSING' | 'RATE_MISSING'),
    limitExemption: limitExemptionOf(row.limitExemption),
    replacesAssignmentId: row.replacesAssignmentId,
    switchFromAssignmentId: row.switchFromAssignmentId,
    id: row.id,
    organizationId: row.organizationId,
    type: row.type,
    branch: row.branch,
    state: row.state,
    routing: {
      mode: row.routingMode,
      oneStepReason: row.oneStepReason as import('./routing.policy').OneStepReason | null,
    },
    planId: row.planId,
    requesterEmployeeId: row.requesterEmployeeId,
    departmentId: row.departmentId,
    costCenterId: sent.costCenterId,
    businessReason: row.businessReason,
    termMonths: row.termMonths,
    termUntilYearEnd: row.termUntilYearEnd,
    pricing: toPricing(row),
    planLine:
      row.planLineVersionId !== null && row.planLinePosition !== null
        ? { versionId: row.planLineVersionId, position: row.planLinePosition, confirmed: row.planLineConfirmed }
        : null,
    offPlan: row.offPlan,
    expectedEndDate: row.expectedEndDate ? fromDateColumn(row.expectedEndDate) : null,
    policy:
      row.routingMode === 'ONE_STEP'
        ? {
            ...requestPolicyJson.decode(row.policy),
            chain: requestPolicyJson.decode(row.policy).chain.filter((kind) => kind !== 'NEED'),
          }
        : requestPolicyJson.decode(row.policy),
    submittedAt: sent.submittedAt,
    ticket: ticketRefOf(row),
    withdrawal:
      row.withdrawalRequestedAt !== null && row.withdrawnByEmployeeId !== null
        ? {
            requestedAt: row.withdrawalRequestedAt,
            requestedByEmployeeId: row.withdrawnByEmployeeId,
            reason: row.withdrawalReason,
            withdrawnAt: row.withdrawnAt,
          }
        : null,
    cancellation:
      row.cancelledAt !== null && row.cancelCause !== null
        ? {
            cancelledAt: row.cancelledAt,
            cancelledByEmployeeId: row.cancelledByEmployeeId,
            cause: row.cancelCause,
            note: row.cancelNote,
          }
        : null,
    serviceAccount: row.serviceAccount,
    renewal:
      row.renewal === null
        ? null
        : {
            assignmentId: row.renewal.assignmentId,
            previousExpectedEndDate: fromDateColumn(row.renewal.previousExpectedEndDate),
            newExpectedEndDate: dayOrNull(row.renewal.newExpectedEndDate),
            consecutiveMonths: row.renewal.consecutiveMonths,
            successorAssignmentId: row.renewal.successorAssignmentId,
            appliedAt: row.renewal.appliedAt,
          },
    beneficiaryEmployeeIds: row.beneficiaries.map((beneficiary) => beneficiary.employeeId),
    needStep: step,
    needSteps,
    needDecision: firstDecision,
    lines: row.lines.map((line) => ({
      requestId: row.id,
      employeeId: line.employeeId,
      position: line.beneficiary.position,
      state: line.state,
      needStepId: line.needStepId,
      expectedEndDate: line.expectedEndDate ? fromDateColumn(line.expectedEndDate) : null,
      endedAt: line.endedAt,
      endedByEmployeeId: line.endedByEmployeeId,
      endReason: line.endReason,
      cancelCause: line.cancelCause,
      withdrawalRequestedAt: line.withdrawalRequestedAt,
    })),
  };
}
