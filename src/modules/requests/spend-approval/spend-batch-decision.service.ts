import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import { replayOutcome } from '../access-request/access-request.policy';
import { SpendBatchRepo } from '../spend/spend-batch.repo';
import { SpendDecisionRepo } from '../spend/spend-decision.repo';
import { SpendBatchGroupReturnService } from './spend-batch-group-return.service';
import { SpendDecisionService, type JudgedSpendChecklist, type SpendDecisionInput } from './spend-decision.service';
import { spendItemOutcome, spendResultOf, type BatchReason, type SpendItemOutcome } from './spend-item-outcome.policy';
import { SpendBatchNotFoundError } from '../spend/spend.errors';
import type { BatchDecisionResultWire } from '../spend-approval-view/spend-approval.dto';
import type { CrossCheckConfirmation } from '../policy-cross-check/policy-cross-check.types';
import { mismatchEvidenceOf } from '../policy-cross-check/policy-cross-check.policy';

type BatchDecisionInput = SpendDecisionInput & {
  requestIds?: readonly string[];
  confirmations?: readonly CrossCheckConfirmation[];
};

/**
 * The spending approver decides the requests they hold in a batch together, approving or refusing them one by one, in the
 * order chosen (`US-06-01` AC-19, AC-20). Each request is decided on its own, with its own check, snapshot, record and
 * commitment, so one that stops does not stop the others: a request that is not in the batch or not the caller's, one that
 * has no spend step (it was withdrawn), and one that was checked again and went back to its head (blocked, or a reserve nobody
 * confirmed) are skipped and say why; the requester and the head are told of each one that went back. A refusal gives one reason for all (`AC-20`). The batch
 * has no decision of its own.
 *
 * One checklist answers for the whole batch and is kept for each request decided (`QĐ-111aq`): it is judged once, before any request is decided, and
 * every request is decided on that judgement (a policy published meanwhile leaves no batch half decided); what it refuses is told once, and a return
 * (the only thing a No leaves besides a refusal) takes every request of the batch the person holds, a request for a group too (sent back whole, its
 * people decided by none), so a batch with a problem goes back whole and the head drops the request at fault and sends a new batch.
 *
 * A request whose transaction the database could not complete for a moment (a deadlock, a serialization failure) answers `RETRYABLE`: only that request is
 * sent again, the rest of the batch was decided. A batch sent again finds the requests it already decided with no open step; when the newest spend step of
 * one holds a record of this very person with this very decision, it answers what was decided with `ALREADY_DECIDED` and writes nothing, so the sender can
 * send the whole batch again after a failure without a request being decided twice or counted as skipped.
 */
@Injectable()
export class SpendBatchDecisionService {
  constructor(
    private readonly batches: SpendBatchRepo,
    private readonly decisions: SpendDecisionService,
    private readonly runner: TransactionRunner,
    private readonly checklists: PolicyChecklistApi,
    private readonly groupReturns: SpendBatchGroupReturnService,
    private readonly spendDecisions: SpendDecisionRepo,
  ) {}

  /** Throws SpendBatchNotFoundError for a batch the caller holds nothing of, and what the checklist refuses. */
  async decide(
    actor: AuthenticatedPrincipal,
    batchId: string,
    body: BatchDecisionInput,
  ): Promise<BatchDecisionResultWire[]> {
    const held = await this.batches.heldBy(batchId, actor.employeeId);
    const batch = await this.batches.findById(batchId);
    if (held.length === 0 || !batch) throw new SpendBatchNotFoundError();
    const inBatch = new Set(await this.batches.requestIdsOf(batchId));
    const requestIds = body.decision === 'RETURN' ? [...new Set(held)] : (body.requestIds ?? []);
    const { judged, preflight } = await this.runner.run(async (tx) => {
      const { verdict, reason } = await this.checklists.judge(tx, {
        organizationId: batch.organizationId,
        stepCode: '1.7',
        checklist: body.checklist,
        decision: body.decision,
        reason: body.reason,
      });

      const preflight =
        body.decision === 'APPROVE' && verdict.answers.some((item) => item.crossCheck === 'SAME_GROUP_HELD')
          ? await this.decisions.preflight(tx, actor, {
              requestIds: requestIds.filter((id) => inBatch.has(id)),
              eligibleRequestIds: new Set(held),
              answers: verdict.answers,
              confirmations: body.confirmations ?? [],
            })
          : null;
      return { judged: { verdict, reason }, preflight };
    });

    const results: BatchDecisionResultWire[] = [];
    for (const requestId of requestIds) {
      results.push(
        await this.decideOne(actor, requestId, body, {
          inBatch,
          judged,
          preflight: preflight?.mismatches.length ? preflight : undefined,
        }),
      );
    }

    return results;
  }

  private async decideOne(
    actor: AuthenticatedPrincipal,
    requestId: string,
    body: BatchDecisionInput,
    of: {
      inBatch: ReadonlySet<string>;
      judged: JudgedSpendChecklist;
      preflight?: Awaited<ReturnType<SpendDecisionService['preflight']>>;
    },
  ): Promise<BatchDecisionResultWire> {
    if (!of.inBatch.has(requestId)) return { requestId, outcome: 'SKIPPED', reason: 'NOT_IN_BATCH' };

    let outcome: SpendItemOutcome<BatchReason> | null;
    try {
      if (of.preflight) return this.preflightResult(requestId, of.preflight);
      const result = await this.decideRequest(actor, requestId, body, of.judged);
      outcome = spendItemOutcome({ context: 'BATCH', result });
    } catch (error) {
      outcome = spendItemOutcome({ context: 'BATCH', error });
      if (outcome === null) throw error;
    }
    if (outcome?.kind === 'RESULT') return spendResultOf(requestId, outcome);
    if (outcome?.kind === 'NO_OPEN_STEP') return this.withoutOpenStep(actor, requestId, body.decision);
    if (outcome?.kind === 'GROUP_USES_LINES') {
      // Each person in a group is decided separately. Returning a batch sends the whole group back.
      if (body.decision === 'RETURN') return this.returnGroup(actor, requestId, of.judged, body.analysisId);
      return { requestId, outcome: 'SKIPPED', reason: 'GROUP_NEEDS_LINES' };
    }

    throw new Error(`No outcome for spend decision ${requestId}`);
  }

  private preflightResult(
    requestId: string,
    preflight: Awaited<ReturnType<SpendDecisionService['preflight']>>,
  ): BatchDecisionResultWire {
    if (preflight.errors.has(requestId)) throw preflight.errors.get(requestId);
    const own = preflight.mismatches.filter((item) => item.requestId === requestId);
    return {
      requestId,
      outcome: 'SKIPPED',
      reason: own.length ? 'CROSS_CHECK_UNCONFIRMED' : 'CROSS_CHECK_PENDING',
      ...(own.length ? { mismatches: own.map(mismatchEvidenceOf) } : {}),
    };
  }

  private decideRequest(
    actor: AuthenticatedPrincipal,
    requestId: string,
    body: BatchDecisionInput,
    judged: JudgedSpendChecklist,
  ) {
    return this.decisions.decide(
      actor,
      requestId,
      {
        decision: body.decision,
        reason: body.reason,
        checklist: body.checklist,
        ...(body.analysisId === undefined ? {} : { analysisId: body.analysisId }),
      },
      judged,
      { mode: body.decision === 'APPROVE' ? 'COLLECT' : 'SKIP', confirmations: body.confirmations ?? [] },
    );
  }

  /** The group goes back whole on the judgement of the batch; refused like any request of the batch when the person does not hold its step. */
  private async returnGroup(
    actor: AuthenticatedPrincipal,
    requestId: string,
    judged: JudgedSpendChecklist,
    analysisId?: string,
  ): Promise<BatchDecisionResultWire> {
    try {
      await this.groupReturns.returnWhole(actor, requestId, judged, analysisId);

      return { requestId, outcome: 'RETURNED', reason: null };
    } catch (error) {
      const outcome = spendItemOutcome({ context: 'BATCH', error });
      if (!outcome || outcome.kind === 'GROUP_USES_LINES') throw error;
      if (outcome.kind === 'NO_OPEN_STEP') return this.withoutOpenStep(actor, requestId, 'RETURN');
      return { requestId, outcome: outcome.outcome, reason: outcome.reason };
    }
  }

  /** A request with no open spend step: what this person already decided on its newest step when it is the same decision, otherwise skipped. */
  private async withoutOpenStep(
    actor: AuthenticatedPrincipal,
    requestId: string,
    decision: SpendDecisionInput['decision'],
  ): Promise<BatchDecisionResultWire> {
    const replayed = replayOutcome(
      await this.spendDecisions.decisionOfLatestStep(requestId, actor.employeeId),
      decision,
    );
    return replayed ? { requestId, ...replayed } : { requestId, outcome: 'SKIPPED', reason: 'NO_SPEND_STEP' };
  }
}
