import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import type { ChecklistBody, ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import { accessRequestAuditEvent } from '../access-request/access-request-audit-event.mapper';
import {
  AccessRequestNotFoundError,
  AccessRequestReplyNoteRequiredError,
} from '../access-request/access-request.errors';
import { isOpenStepState, type AccessRequestStepState } from '../access-request/access-request.policy';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { pendingSpendReturn } from '../request-reply/request-reply.policy';
import { RequestReplyRepo } from '../request-reply/request-reply.repo';
import type { BlockReason, BudgetOutcome } from '../spend/budget-check.policy';
import { BudgetCheckRepo, type CheckRecord } from '../spend/budget-check.repo';
import { SpendNotHeadError, SpendReserveRefusedError } from '../spend/spend.errors';
import { SpendRoutingService, type RoutingOutcome } from '../spend/spend-routing.service';
import type { SpendStepRecord } from '../spend/spend-step.repo';
import { ReserveConfirmationChecklist } from './reserve-confirmation-checklist.service';
import { ReserveConfirmationRepo } from './reserve-confirmation.repo';
import { awaitsReserveConfirmation, checkConfirmer } from './reserve-confirmation.policy';

/** What a confirmation of the reserve did: the request after the check made again for the day of the confirmation. */
export interface ReserveConfirmationResult {
  requestId: string;
  result: 'SPEND_STEP_OPENED' | 'BLOCKED';
  budgetOutcome: BudgetOutcome;
  blockedReasons: BlockReason[];
  /** False when the check made again finds the request within the base, which needs no confirmation (nothing is written for it). */
  confirmationKept: boolean;
}

type Routed = Extract<RoutingOutcome, { status: 'ROUTED' }>;

/**
 * The head confirms, with one line of reason, that a request uses the reserve (`BR-MF1-06h`, `US-06-16` AC-1), alone or in the act of
 * sending the batch. The check is made again for the day of the confirmation (`QĐ-109e`) and decides: it still uses the reserve, and the spend
 * step is opened and the confirmation kept with it, the SLA of the step counted from now; it is within the base now, and the step is opened
 * with no confirmation; it is blocked now, and nothing is opened or kept. The confirmation belongs to the step it opened, so it stays when the
 * head changes, and a request sent back and sent on again is checked again and needs a new one.
 */
@Injectable()
export class ReserveConfirmationService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly requests: AccessRequestRepo,
    private readonly checks: BudgetCheckRepo,
    private readonly replies: RequestReplyRepo,
    private readonly confirmations: ReserveConfirmationRepo,
    private readonly routing: SpendRoutingService,
    private readonly audit: AuditApi,
    private readonly checklist: ReserveConfirmationChecklist,
  ) {}

  /**
   * Throws AccessRequestNotFoundError, SpendNotHeadError (the caller does not head the department of the request),
   * SpendReserveRefusedError (the request does not wait for the confirmation, or the head is a party to it),
   * AccessRequestReplyNoteRequiredError (a spending approver return awaits a reply note via batch resubmission),
   * and what the checklist of the step refuses (`QĐ-111ap`, `QĐ-111be`): a No locks the confirmation, so the request stays in the queue of the head.
   */
  async confirm(
    actor: AuthenticatedPrincipal,
    requestId: string,
    given: { reason: string; checklist: ChecklistBody },
  ): Promise<ReserveConfirmationResult> {
    const { reason } = given;
    const headed = await this.checklist.headedDepartmentId(actor);

    return this.runner.run(async (tx) => {
      const request = await this.requests.lockById(tx, requestId);
      if (!request) throw new AccessRequestNotFoundError();
      const refusal = checkConfirmer({
        actorEmployeeId: actor.employeeId,
        headedDepartmentId: headed,
        requestDepartmentId: request.departmentId,
        requesterEmployeeId: request.requesterEmployeeId,
        beneficiaryEmployeeIds: request.beneficiaryEmployeeIds,
      });
      if (refusal === 'NOT_HEAD') throw new SpendNotHeadError();
      if (refusal) throw new SpendReserveRefusedError('RESERVE_CONFIRMER_IS_BENEFICIARY');

      const newest = await this.checks.latest(request.id, tx);
      const facts = (await this.replies.returnFactsOf([request.id], tx)).get(request.id) ?? {
        steps: [],
        repliedStepIds: new Set<string>(),
      };
      const hasOpenSpendStep = facts.steps.some(
        (step) => step.kind === 'SPEND_APPROVAL' && isOpenStepState(step.state as AccessRequestStepState),
      );
      const waiting = awaitsReserveConfirmation({
        state: request.state,
        newestCheckOutcome: newest?.outcome ?? null,
        hasOpenSpendStep,
      });
      if (!waiting) throw new SpendReserveRefusedError('RESERVE_NOT_PENDING');
      const pendingReturn = pendingSpendReturn(facts);
      if (pendingReturn) throw new AccessRequestReplyNoteRequiredError(pendingReturn.stepId);
      const verdict = await this.checklist.judge(tx, request, given.checklist);

      const now = new Date();
      const routed = await this.routing.route(tx, actor, request, 'RESERVE_CONFIRMATION', now);
      // A request that cannot be priced or converted now is not at fault of the head: it stays in the queue, as nothing was confirmed.
      if (routed.status === 'NOT_CHECKABLE') throw new SpendReserveRefusedError('RESERVE_NOT_PENDING');
      const result = await this.resultOf(tx, actor, request, { routed, reason, now });
      // The answers are kept with the confirmation they were given for (`US-05-04` AC-21): none was kept when the check made again said no confirmation was needed.
      if (result.confirmationKept) {
        await this.checklist.record(tx, actor, request, { verdict, decidedAt: now });
      }

      return result;
    });
  }

  /** The one checklist of a batch that confirms the reserve (`QĐ-111aq`), judged before any request of it is checked; throws what the checklist refuses. */
  judgeBatchChecklist(tx: DbTx, organizationId: string, checklist: ChecklistBody): Promise<ChecklistVerdict> {
    return this.checklist.judgeFor(tx, organizationId, checklist);
  }

  /** The answers of that checklist, once for each request whose confirmation was applied. */
  recordBatchChecklist(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    organizationId: string,
    kept: { verdict: ChecklistVerdict; decidedAt: Date; requestIds: readonly string[] },
  ): Promise<void> {
    return this.checklist.recordFor(tx, actor, organizationId, kept);
  }

  /**
   * The confirmation the head gave in the act of sending a batch, for a request whose check just said it uses the reserve (the check was
   * made in the same transaction, so it is not made again): opens the spend step, keeps the confirmation with it and moves the request.
   * Returns the step it opened, whose holder the batch tells (`SPEND_BATCH_SUBMITTED`); `via` says whether the batch or the confirmation alone
   * gave it, since only the second tells the approver of this request by itself (the batch has no id yet when this runs).
   */
  async confirmOnCheck(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    request: AccessRequestRecord,
    check: CheckRecord,
    by: { reason: string; now: Date; via: 'BATCH' | 'CONFIRMATION' },
  ): Promise<SpendStepRecord> {
    const { state, step } = await this.routing.openSpend(tx, request, by.now);
    await this.requests.setState(tx, request.id, state);
    await this.confirmations.insert(tx, {
      organizationId: request.organizationId,
      requestId: request.id,
      checkId: check.id,
      spendStepId: step.id,
      reason: by.reason,
      confirmedByEmployeeId: actor.employeeId,
      confirmedAt: by.now,
    });
    await this.audit.record(
      tx,
      accessRequestAuditEvent(
        actor,
        request.organizationId,
        'ACCESS_REQUEST.RESERVE_CONFIRMED',
        'ACCESS_REQUEST',
        request.id,
        {
          requestId: request.id,
          checkId: check.id,
          stepId: step.id,
          reason: by.reason,
          overBaseBy: check.overBaseByMinor?.toString() ?? null,
          state,
          via: by.via,
          // Who holds the step just opened, for the notice of a confirmation given alone (null while it waits).
          spendAssigneeEmployeeId: step.assigneeEmployeeId,
        },
      ),
    );

    return step;
  }

  private async resultOf(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    request: AccessRequestRecord,
    by: { routed: Routed; reason: string; now: Date },
  ): Promise<ReserveConfirmationResult> {
    const { routed } = by;
    const base = { requestId: request.id, budgetOutcome: routed.outcome, blockedReasons: routed.check.blockReasons };
    if (routed.outcome === 'BLOCKED') return { ...base, result: 'BLOCKED', confirmationKept: false };
    if (routed.outcome === 'WITHIN_BASE') return { ...base, result: 'SPEND_STEP_OPENED', confirmationKept: false };

    await this.confirmOnCheck(tx, actor, request, routed.check, {
      reason: by.reason,
      now: by.now,
      via: 'CONFIRMATION',
    });

    return { ...base, result: 'SPEND_STEP_OPENED', confirmationKept: true };
  }
}
