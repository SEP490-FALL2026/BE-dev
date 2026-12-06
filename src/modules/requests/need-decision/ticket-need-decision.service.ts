import { Injectable } from '@nestjs/common';
import {
  TransactionRunner,
  TransientDatabaseError,
  toTransientError,
} from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import {
  AccessRequestDecisionRefusedError,
  AccessRequestGroupUsesLinesError,
  AccessRequestNotFoundError,
} from '../access-request/access-request.errors';
import { RECORDED_AS, replayOutcome } from '../access-request/access-request.policy';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { checkNeedDecision } from '../access-request/need-decision.policy';
import type { TicketDecideBody, TicketNeedResultWire } from '../request-ticket/request-ticket.dto';
import { ticketSelection } from '../request-ticket/request-ticket.policy';
import { RequestReadAccessService } from '../request-view/request-read-access.service';
import { NeedDecisionService, type JudgedNeedChecklist } from './need-decision.service';
import { PolicyCrossCheckService } from '../policy-cross-check/policy-cross-check.service';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import { mismatchEvidenceOf } from '../policy-cross-check/policy-cross-check.policy';
import type { CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';

/**
 * Judges the ticket checklist once, then decides only selected items.
 * Lock order: membership/visibility reads and checklist judgement finish before item writes; each item uses
 * NeedDecisionService's own transaction (Request at level 4, followed by its existing effects). No ticket lock.
 */
@Injectable()
export class TicketNeedDecisionService {
  constructor(
    private readonly readAccess: RequestReadAccessService,
    private readonly runner: TransactionRunner,
    private readonly checklists: PolicyChecklistApi,
    private readonly decisions: NeedDecisionService,
    private readonly requests: AccessRequestRepo,
    private readonly crossChecks: PolicyCrossCheckService,
  ) {}

  async decide(
    actor: AuthenticatedPrincipal,
    ticketId: string,
    body: TicketDecideBody,
  ): Promise<TicketNeedResultWire[]> {
    const { items, records, visibleIds } = await this.readAccess.visibleTicket(actor, ticketId);
    const selection = ticketSelection({ items, visibleIds, requestIds: body.requestIds, records });
    const { judged, mismatches } = await this.runner.run(async (tx) => {
      const judged = await this.checklists.judge(tx, {
        organizationId: records[0].organizationId,
        stepCode: '1.2',
        checklist: body.checklist,
        decision: body.decision,
        reason: body.reason,
      });
      const eligible = selection.flatMap((entry) =>
        entry.kind === 'SELECTED' && entry.record.type !== 'GROUP_GRANT' && !this.refusalOf(actor, entry.record)
          ? [{ requestId: entry.requestId }]
          : [],
      );
      if (
        body.decision !== 'APPROVE' ||
        !judged.verdict.answers.some((item) => item.crossCheck === 'SAME_GROUP_HELD') ||
        eligible.length === 0
      )
        return { judged, mismatches: [] as readonly CrossCheckResult[] };
      try {
        await this.crossChecks.check(tx, {
          stepCode: '1.2',
          decision: body.decision,
          items: eligible,
          answers: judged.verdict.answers,
          mode: 'COLLECT',
          confirmations: body.confirmations ?? [],
        });
        return { judged, mismatches: [] as readonly CrossCheckResult[] };
      } catch (error) {
        if (error instanceof PolicyCrossCheckUnconfirmedError) return { judged, mismatches: error.mismatches };
        throw error;
      }
    });
    const results: TicketNeedResultWire[] = [];
    for (const entry of selection) {
      results.push(
        entry.kind === 'NOT_IN_TICKET'
          ? { requestId: entry.requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' }
          : mismatches.length > 0
            ? await this.preflightResult(actor, entry.record, body.decision, mismatches)
            : await this.decideOne(actor, entry.requestId, body, judged, entry.record),
      );
    }
    return results;
  }

  private async decideOne(
    actor: AuthenticatedPrincipal,
    requestId: string,
    body: TicketDecideBody,
    judged: JudgedNeedChecklist,
    request: AccessRequestRecord,
  ): Promise<TicketNeedResultWire> {
    // Ticket readers include the head today, even when the older single-decision visibility predicate excludes them.
    const refusal = this.refusalOf(actor, request);
    if (refusal === 'NOT_THE_ASSIGNEE') return { requestId, outcome: 'SKIPPED', reason: refusal };
    try {
      await this.decisions.decide(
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
      return { requestId, outcome: RECORDED_AS[body.decision], reason: null };
    } catch (error) {
      if (error instanceof AccessRequestNotFoundError)
        return { requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' };
      if (error instanceof TransientDatabaseError)
        return { requestId, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' };
      if (error instanceof AccessRequestDecisionRefusedError) {
        if (error.reason === 'STEP_NOT_PENDING') return this.afterClosedStep(actor, requestId, body.decision);
        return { requestId, outcome: 'SKIPPED', reason: error.reason };
      }
      if (error instanceof PolicyCrossCheckUnconfirmedError)
        return {
          requestId,
          outcome: 'SKIPPED',
          reason: 'CROSS_CHECK_UNCONFIRMED',
          mismatches: error.mismatches.map(mismatchEvidenceOf),
        };
      throw error;
    }
  }

  private async afterClosedStep(
    actor: AuthenticatedPrincipal,
    requestId: string,
    decision: TicketDecideBody['decision'],
  ): Promise<TicketNeedResultWire> {
    try {
      const request = await this.requests.findById(requestId);
      const recorded = request?.needSteps.at(-1)?.decision;
      const replayed =
        recorded?.decidedByEmployeeId === actor.employeeId ? replayOutcome(recorded.decision, decision) : null;
      return replayed ? { requestId, ...replayed } : { requestId, outcome: 'SKIPPED', reason: 'STEP_NOT_PENDING' };
    } catch (error) {
      if (error instanceof TransientDatabaseError || toTransientError(error))
        return { requestId, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' };
      throw error;
    }
  }

  private refusalOf(actor: AuthenticatedPrincipal, request: AccessRequestRecord) {
    return checkNeedDecision({
      actorEmployeeId: actor.employeeId,
      requesterEmployeeId: request.requesterEmployeeId,
      beneficiaryEmployeeIds: request.beneficiaryEmployeeIds,
      assigneeEmployeeId: request.needStep.assigneeEmployeeId,
      stepState: request.needStep.state,
    });
  }

  private async preflightResult(
    actor: AuthenticatedPrincipal,
    request: AccessRequestRecord,
    decision: TicketDecideBody['decision'],
    mismatches: readonly CrossCheckResult[],
  ): Promise<TicketNeedResultWire> {
    if (request.type === 'GROUP_GRANT') throw new AccessRequestGroupUsesLinesError();
    const refusal = this.refusalOf(actor, request);
    if (refusal === 'STEP_NOT_PENDING') return this.afterClosedStep(actor, request.id, decision);
    if (refusal) return { requestId: request.id, outcome: 'SKIPPED', reason: refusal };
    const own = mismatches.filter((item) => item.requestId === request.id);
    return {
      requestId: request.id,
      outcome: 'SKIPPED',
      reason: own.length ? 'CROSS_CHECK_UNCONFIRMED' : 'CROSS_CHECK_PENDING',
      ...(own.length ? { mismatches: own.map(mismatchEvidenceOf) } : {}),
    };
  }
}
