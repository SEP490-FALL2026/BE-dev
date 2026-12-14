import { Injectable } from '@nestjs/common';
import { toDateColumn } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import { pricingColumns } from './access-request-pricing.mapper';
import { SELECT_REQUEST, toRecord } from './access-request-record.mapper';
import type { AccessRequestBranchCode, RequestPolicy } from './access-request.policy';
import { requestPolicyJson } from './access-request.json';
import {
  ENDED_STATES,
  type AccessRequestState,
  type PricingRecord,
  type NewAccessRequest,
  type NewNeedDecision,
  type NewNeedStep,
  type WithdrawalRecord,
  type AccessRequestRecord,
  type CancellationRecord,
} from './access-request.types';
import type { TimingStep, TimingStepKind } from './access-request.policy';

/** The durable routing columns and policy come from the same need decision. */
function routingColumns(step: NewNeedStep, policy: RequestPolicy) {
  const oneStep = step.state === 'NOT_REQUIRED';
  const chain = oneStep
    ? policy.chain.filter((kind) => kind !== 'NEED')
    : policy.chain.includes('NEED')
      ? policy.chain
      : ['NEED' as const, ...policy.chain];
  return {
    routingMode: oneStep ? ('ONE_STEP' as const) : ('VIA_HEAD' as const),
    oneStepReason: oneStep ? (step.routingRow === 2 ? 'REQUESTER_IS_HEAD' : 'NO_DEPARTMENT_HEAD') : null,
    policy: requestPolicyJson.encode({ ...policy, chain }),
  };
}

export async function markRequestOneStep(
  tx: DbTx,
  requestId: string,
  oneStepReason: 'REQUESTER_IS_HEAD' | 'NO_DEPARTMENT_HEAD' | 'HEAD_LEFT',
): Promise<void> {
  const { policy } = await tx.accessRequest.findUniqueOrThrow({ where: { id: requestId }, select: { policy: true } });
  const current = requestPolicyJson.decode(policy);
  await tx.accessRequest.update({
    where: { id: requestId },
    data: {
      routingMode: 'ONE_STEP',
      oneStepReason,
      policy: requestPolicyJson.encode({ ...current, chain: current.chain.filter((kind) => kind !== 'NEED') }),
    },
  });
}

/** Returns ticket foreign-key columns when the request is part of a ticket. */
function ticketColumns(ticket?: { id: string; position: number }) {
  return ticket ? { ticketId: ticket.id, ticketPosition: ticket.position } : {};
}

const NEED_SEQUENCE = 1;

const exemptionColumns = (input: NewAccessRequest) => ({
  ...(input.limitExemption
    ? { limitExemption: input.limitExemption, replacesAssignmentId: input.replacesAssignmentId ?? null }
    : {}),
  ...(input.switchFromAssignmentId ? { switchFromAssignmentId: input.switchFromAssignmentId } : {}),
});

/** The one writer of `access_requests`, `access_request_beneficiaries` and `access_request_steps`, and the read of a request. */
@Injectable()
export class AccessRequestRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Lightweight unlocked read of `switch_from_assignment_id` for lock-order preparation before task completion. */
  async findSwitchSourceById(tx: DbTx, requestId: string): Promise<string | null> {
    const row = await tx.accessRequest.findUnique({
      where: { id: requestId },
      select: { switchFromAssignmentId: true },
    });

    return row?.switchFromAssignmentId ?? null;
  }

  /**
   * Writes the request, the people it is for and its need step together, and returns its id and the id of its need step. A request
   * made from a draft (`draftId`) is the draft row itself, given its Cost Center, its price, its policy and the moment it was sent in
   * one statement (the checks of the table accept a row only with all of them), and then its people and its need step.
   */
  async insert(tx: DbTx, input: NewAccessRequest): Promise<{ id: string; needStepId: string }> {
    // Only a free internal request is charged to nothing (`QĐ-87g(2)`): the table says so too, but a request that costs money and
    // has no Cost Center is a defect of the caller, and it is told here, as one, before the table answers with an unmapped 23514.
    if (input.costCenterId === null && (input.branch !== 'INTERNAL_FREE' || input.type === 'SERVICE_ACCOUNT')) {
      throw new Error(
        `A ${input.branch} request of the type ${input.type ?? 'GRANT'} cannot be written without a Cost Center.`,
      );
    }
    const { needStep } = input;
    const columns = {
      organizationId: input.organizationId,
      type: input.type ?? 'GRANT',
      branch: input.branch,
      state: input.state,
      ...routingColumns(needStep, input.policy),
      planId: input.planId,
      requesterEmployeeId: input.requesterEmployeeId,
      departmentId: input.departmentId,
      costCenterId: input.costCenterId,
      businessReason: input.businessReason,
      termMonths: input.termMonths,
      termUntilYearEnd: input.termUntilYearEnd ?? false,
      ...exemptionColumns(input),
      ...pricingColumns(input.pricing),
      // The end the request names itself (a free request, a renewal) wins over the one its pricing carries.
      ...(input.expectedEndDate === undefined
        ? {}
        : { expectedEndDate: input.expectedEndDate ? toDateColumn(input.expectedEndDate) : null }),
      createdByAppUserId: input.createdByAppUserId,
      submittedAt: input.now,
      ...ticketColumns(input.ticket),
    };
    const step = {
      kind: 'NEED' as const,
      sequence: NEED_SEQUENCE,
      state: needStep.state,
      assigneeEmployeeId: needStep.assigneeEmployeeId,
      routingRow: needStep.routingRow,
      waitingReason: needStep.waitingReason,
      samePersonAsSpend: false,
      slaWorkingDays: needStep.slaWorkingDays,
      createdAt: input.now,
      assignedAt: needStep.state === 'PENDING' ? input.now : null,
    };
    const people = input.beneficiaryEmployeeIds.map((employeeId, index) => ({ employeeId, position: index + 1 }));

    const draftId = input.draftId;
    if (draftId) {
      // The draft stops being one first: the table refuses a step of a request that is still a draft.
      await tx.accessRequest.update({ where: { id: draftId, state: 'DRAFT' }, data: columns });
      await tx.accessRequestBeneficiary.createMany({
        data: people.map((person) => ({ requestId: draftId, ...person })),
      });
      const made = await tx.accessRequestStep.create({ data: { requestId: draftId, ...step }, select: { id: true } });

      return { id: draftId, needStepId: made.id };
    }

    const created = await tx.accessRequest.create({
      data: { ...columns, beneficiaries: { create: people }, steps: { create: step } },
      select: { id: true, steps: { select: { id: true }, take: 1 } },
    });

    return { id: created.id, needStepId: created.steps[0].id };
  }

  async setOneStepBlockedReason(tx: DbTx, id: string, reason: 'PRICE_MISSING' | null): Promise<void> {
    await tx.accessRequest.update({ where: { id }, data: { oneStepBlockedReason: reason } });
  }

  /** Marks an open request as one-step for the given reason and drops `NEED` from its policy chain. */
  markOneStep(
    tx: DbTx,
    id: string,
    oneStepReason: 'REQUESTER_IS_HEAD' | 'NO_DEPARTMENT_HEAD' | 'HEAD_LEFT',
  ): Promise<void> {
    return markRequestOneStep(tx, id, oneStepReason);
  }

  async addAssessmentStep(
    tx: DbTx,
    requestId: string,
    assignee: string | null,
    slaWorkingDays: number,
    now: Date,
  ): Promise<void> {
    const existing = await tx.accessRequestStep.findFirst({
      where: { requestId, kind: 'IT_ASSESSMENT' },
      select: { id: true },
    });
    if (existing) return;
    await this.createAssessmentStep(tx, { requestId, sequence: 2, assignee, slaWorkingDays, now });
  }

  /** Whether the IT Admin sent the proposal back to its sender at the assessment: the last step of the assessment is closed (`QĐ-111ap`, R-24). */
  async assessmentSentBack(tx: DbTx, requestId: string): Promise<boolean> {
    const last = await tx.accessRequestStep.findFirst({
      where: { requestId, kind: 'IT_ASSESSMENT' },
      orderBy: { sequence: 'desc' },
      select: { state: true },
    });

    return last?.state === 'CLOSED';
  }

  /** A new step of the assessment after the one that was sent back, given to the IT Admin in charge or left waiting for one; the closed step stays as the record. */
  async reopenAssessmentStep(
    tx: DbTx,
    input: { requestId: string; assignee: string | null; slaWorkingDays: number; now: Date },
  ): Promise<void> {
    const last = await tx.accessRequestStep.aggregate({
      where: { requestId: input.requestId },
      _max: { sequence: true },
    });
    await this.createAssessmentStep(tx, { ...input, sequence: (last._max.sequence ?? 1) + 1 });
  }

  private async createAssessmentStep(
    tx: DbTx,
    input: { requestId: string; sequence: number; assignee: string | null; slaWorkingDays: number; now: Date },
  ): Promise<void> {
    const { assignee, now } = input;
    await tx.accessRequestStep.create({
      data: {
        requestId: input.requestId,
        kind: 'IT_ASSESSMENT',
        sequence: input.sequence,
        state: assignee === null ? 'WAITING' : 'PENDING',
        assigneeEmployeeId: assignee,
        routingRow: 9,
        waitingReason: assignee === null ? 'NO_IT_ADMIN_IN_CHARGE' : null,
        slaWorkingDays: input.slaWorkingDays,
        createdAt: now,
        assignedAt: assignee === null ? null : now,
      },
    });
  }

  /**
   * Adds a need step after the ones the request has: a request for a group has one for the people the head decides on and one for
   * the head themselves, which a different person decides (`US-05-03` AC-8). Returns its id.
   */
  async addNeedStep(tx: DbTx, input: { requestId: string; step: NewNeedStep; now: Date }): Promise<string> {
    const last = await tx.accessRequestStep.aggregate({
      where: { requestId: input.requestId },
      _max: { sequence: true },
    });
    const { step } = input;
    const created = await tx.accessRequestStep.create({
      data: {
        requestId: input.requestId,
        kind: 'NEED',
        sequence: (last._max.sequence ?? 0) + 1,
        state: step.state,
        assigneeEmployeeId: step.assigneeEmployeeId,
        routingRow: step.routingRow,
        waitingReason: step.waitingReason,
        samePersonAsSpend: false,
        slaWorkingDays: step.slaWorkingDays,
        createdAt: input.now,
        assignedAt: step.state === 'PENDING' ? input.now : null,
      },
      select: { id: true },
    });

    return created.id;
  }

  /** The request, locked `FOR UPDATE` until the transaction ends so two decisions of one step queue; null when none. */
  async lockById(tx: DbTx, id: string): Promise<AccessRequestRecord | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM access_requests WHERE id = ${id}::uuid FOR UPDATE`;

    return rows.length === 0 ? null : this.findById(id, tx);
  }

  /** Decides the need step: the step and the request move, and the record of the decision is written, together. */
  async recordNeedDecision(tx: DbTx, input: NewNeedDecision): Promise<void> {
    const { record } = input;
    await tx.accessRequestStep.update({
      where: { id: input.stepId },
      // A step that was sent back is closed: its record says it was returned, and the request waits for its sender, who sends it again (`QĐ-111ap`, R-24).
      data: { state: record.decision === 'RETURNED' ? 'CLOSED' : record.decision, decidedAt: record.decidedAt },
    });
    await tx.accessRequest.update({ where: { id: input.requestId }, data: { state: input.requestState } });
    await tx.approvalRecord.create({
      data: {
        organizationId: input.organizationId,
        requestId: input.requestId,
        stepId: input.stepId,
        decision: record.decision,
        decidedByEmployeeId: record.decidedByEmployeeId,
        deciderRole: record.deciderRole,
        departmentId: input.departmentId,
        reason: record.reason,
        decidedAt: record.decidedAt,
      },
    });
  }

  /** Moves the request to a state; the caller holds the lock and has judged that the move is allowed. */
  async setState(tx: DbTx, id: string, state: AccessRequestState): Promise<void> {
    await tx.accessRequest.update({ where: { id }, data: { state } });
  }

  /**
   * Ends the carrying out of the grant: COMPLETED (with the moment the task was completed, which is what the time of the grant is
   * measured to, `US-05-15` AC-11) or FAILED. The caller holds the lock and has judged that the move is allowed.
   */
  async setGrantOutcome(tx: DbTx, id: string, outcome: 'COMPLETED' | 'FAILED', now: Date): Promise<void> {
    await tx.accessRequest.update({
      where: { id },
      data: { state: outcome, grantCompletedAt: outcome === 'COMPLETED' ? now : null },
    });
  }

  /**
   * Writes the withdrawal: the request ends as withdrawn (`withdrawnAt` set), or waits for the IT Admin to close the task of
   * its grant (`withdrawnAt` null). The caller holds the lock and has judged that the move is allowed (`US-05-08`).
   */
  async setWithdrawal(
    tx: DbTx,
    id: string,
    withdrawal: WithdrawalRecord,
    state: 'WITHDRAWN' | 'AWAITING_IT_CLOSE',
  ): Promise<void> {
    await tx.accessRequest.update({
      where: { id },
      data: {
        state,
        withdrawalRequestedAt: withdrawal.requestedAt,
        withdrawnByEmployeeId: withdrawal.requestedByEmployeeId,
        withdrawalReason: withdrawal.reason,
        withdrawnAt: withdrawal.withdrawnAt,
      },
    });
  }

  /**
   * Writes the cancellation: the request ends as cancelled because its beneficiary left, with who closed it and when. The caller holds
   * the lock and has judged that the move is allowed (`US-03-04` AC-25).
   */
  async setCancellation(tx: DbTx, id: string, cancellation: CancellationRecord): Promise<void> {
    await tx.accessRequest.update({
      where: { id },
      data: {
        state: 'CANCELLED',
        cancelledAt: cancellation.cancelledAt,
        cancelledByEmployeeId: cancellation.cancelledByEmployeeId,
        cancelCause: cancellation.cause,
        cancelNote: cancellation.note,
      },
    });
  }

  /** Writes what the request costs and moves it on, together: the IT Admin completing the assessment prices it (`US-05-06`). */
  async setPriced(tx: DbTx, id: string, pricing: PricingRecord, state: AccessRequestState): Promise<void> {
    await tx.accessRequest.update({ where: { id }, data: { ...pricingColumns(pricing), state } });
  }

  /**
   * The software of a proposal is registered (`US-05-20`): the request takes the plan, and the branch, chain, price and state
   * that go with what was decided, together.
   */
  async setRegistered(
    tx: DbTx,
    id: string,
    registration: {
      planId: string;
      branch: AccessRequestBranchCode;
      policy: RequestPolicy;
      pricing: PricingRecord;
      state: AccessRequestState;
    },
  ): Promise<void> {
    await tx.accessRequest.update({
      where: { id },
      data: {
        planId: registration.planId,
        branch: registration.branch,
        policy: requestPolicyJson.encode(registration.policy),
        state: registration.state,
        ...pricingColumns(registration.pricing),
      },
    });
  }

  /** Writes a new price over the old one: the day the money goes out changed (`QĐ-82n`, `US-05-04` AC-16). */
  async setPricing(tx: DbTx, id: string, pricing: PricingRecord): Promise<void> {
    await tx.accessRequest.update({ where: { id }, data: pricingColumns(pricing) });
  }

  /**
   * The time of use of the request, in months, after a supplementary file shortened it (`QĐ-111i`) or null when the plan concluded for a proposal
   * is bought once and takes none; the price is written by `setPricing`.
   */
  async setTermMonths(tx: DbTx, id: string, termMonths: number | null, termUntilYearEnd = false): Promise<void> {
    await tx.accessRequest.update({ where: { id }, data: { termMonths, termUntilYearEnd } });
  }

  /** Links the plan registered in the catalog to a proposal that waits for its grant (`US-05-06` AC-8). */
  async setPlan(tx: DbTx, id: string, planId: string): Promise<void> {
    await tx.accessRequest.update({ where: { id }, data: { planId } });
  }

  /**
   * The people of these who have a request for the plan open: one of their own that is still being decided or carried out, or a line
   * of a request for a group that has not ended. Nobody who has it open is named in another request for the plan (`US-05-17` AC-15).
   */
  async openRequestHolders(tx: DbTx, planId: string, employeeIds: readonly string[]): Promise<Set<string>> {
    if (employeeIds.length === 0) return new Set();
    const rows = await tx.$queryRaw<{ employee_id: string }[]>`
      SELECT DISTINCT b.employee_id
        FROM access_request_beneficiaries b
        JOIN access_requests r ON r.id = b.request_id
        LEFT JOIN access_request_lines l ON l.request_id = b.request_id AND l.employee_id = b.employee_id
       WHERE r.plan_id = ${planId}::uuid AND b.employee_id = ANY(${[...employeeIds]}::uuid[])
         AND r.type IN ('GRANT', 'GROUP_GRANT') AND r.state <> 'DRAFT'
         AND (
           (r.type = 'GRANT' AND r.state NOT IN ('REJECTED', 'IT_REJECTED', 'FAILED', 'WITHDRAWN', 'CANCELLED', 'COMPLETED'))
           OR (r.type = 'GROUP_GRANT'
               AND l.state NOT IN ('NEED_REJECTED', 'SPEND_REJECTED', 'COMPLETED', 'FAILED', 'WITHDRAWN', 'DROPPED', 'CANCELLED'))
         )`;

    return new Set(rows.map((row) => row.employee_id));
  }

  /**
   * How many requests for the plan are not in a final state (`QĐ-103e`): a request of one person, a request for a group (its own
   * `plan_id`) and a request to go on using, each counted once, at any step (need, assessment, spend, execution). A draft is not a
   * request yet and a request that waits for the IT Admin to close a withdrawal is still work, so it counts.
   */
  countOpenOfPlan(planId: string, tx?: DbTx): Promise<number> {
    return (tx ?? this.prisma).accessRequest.count({ where: { planId, state: { notIn: ['DRAFT', ...ENDED_STATES] } } });
  }

  /**
   * The people the requests for the plan approved in full are still to be granted for (`QĐ-103e`, `QĐ-103v`(2)): a request of one person
   * (or of a service account) that waits for the IT Admin (`AWAITING_EXECUTION`) is one; a request for a group is one for each person
   * whose line is approved and not taken yet. They are the people the queue of grants shows as waiting. A request to go on using is no
   * grant (its seat is held and read as a renewal waiting), and a request whose task was made is read by the seat it holds.
   */
  async countApprovedAwaitingGrantOfPlan(planId: string, tx?: DbTx): Promise<number> {
    const db = tx ?? this.prisma;
    // One query at a time: the client of a transaction runs one statement at once.
    const single = await db.accessRequest.count({
      where: { planId, type: { in: ['GRANT', 'SERVICE_ACCOUNT'] }, state: 'AWAITING_EXECUTION' },
    });
    const grouped = await db.accessRequestLine.count({
      where: {
        state: 'APPROVED',
        request: { planId, type: 'GROUP_GRANT', state: { in: ['AWAITING_EXECUTION', 'EXECUTING'] } },
      },
    });

    return single + grouped;
  }

  /**
   * A request that is being drafted (`DRAFT`, spec L.1) is written by the release after this one and is not read here: it is
   * answered as a request that does not exist, so no service of this release can see, list, decide or move it.
   */
  async findById(id: string, tx?: DbTx): Promise<AccessRequestRecord | null> {
    const row = await (tx ?? this.prisma).accessRequest.findUnique({
      where: { id, state: { not: 'DRAFT' } },
      select: SELECT_REQUEST,
    });

    return row ? toRecord(row) : null;
  }

  async findByIds(ids: readonly string[], tx?: DbTx): Promise<AccessRequestRecord[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).accessRequest.findMany({
      where: { id: { in: [...ids] }, state: { not: 'DRAFT' } },
      select: SELECT_REQUEST,
    });

    return rows.map(toRecord);
  }

  /** Every step of `requestId` in creation order, for computing the final approval moment (`approvedAtOf`). */
  async findTimingSteps(requestId: string, tx?: DbTx): Promise<TimingStep[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<
      { kind: TimingStepKind; state: string; created_at: Date; decided_at: Date | null }[]
    >`
      SELECT kind::text AS kind, state::text AS state, created_at, decided_at
        FROM access_request_steps
       WHERE request_id = ${requestId}::uuid
       ORDER BY created_at, id`;

    return rows.map((row) => ({
      kind: row.kind,
      state: row.state,
      createdAt: row.created_at,
      decidedAt: row.decided_at,
    }));
  }
}
