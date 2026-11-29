import { Injectable } from '@nestjs/common';
import {
  TransactionRunner,
  TransientDatabaseError,
  toTransientError,
} from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import type { TicketDecideBody, TicketSpendResultWire } from '../request-ticket/request-ticket.dto';
import { ticketSelection } from '../request-ticket/request-ticket.policy';
import { RequestReadAccessService } from '../request-view/request-read-access.service';
import { SpendDecisionRepo } from '../spend/spend-decision.repo';
import { SpendDecisionService, type JudgedSpendChecklist } from './spend-decision.service';
import { spendItemOutcome } from './spend-item-outcome.policy';

const RECORDED_AS = { APPROVE: 'APPROVED', REJECT: 'REJECTED', RETURN: 'RETURNED' } as const;

/**
 * Decides selected one-step ticket items on one checklist judgement.
 * Lock order: ticket visibility and checklist reads finish before writing; SpendDecisionService owns each item
 * transaction (Request level 4, then existing commitment/CC-year locks at levels 9/10). No ticket lock.
 */
@Injectable()
export class TicketSpendDecisionService {
  constructor(
    private readonly readAccess: RequestReadAccessService,
    private readonly runner: TransactionRunner,
    private readonly checklists: PolicyChecklistApi,
    private readonly decisions: SpendDecisionService,
    private readonly recorded: SpendDecisionRepo,
  ) {}

  async decide(
    actor: AuthenticatedPrincipal,
    ticketId: string,
    body: TicketDecideBody,
  ): Promise<TicketSpendResultWire[]> {
    const { items, records, visibleIds } = await this.readAccess.visibleTicket(actor, ticketId);
    const judged = await this.runner.run((tx) =>
      this.checklists.judge(tx, {
        organizationId: records[0].organizationId,
        stepCode: '1.7',
        checklist: body.checklist,
        decision: body.decision,
        reason: body.reason,
      }),
    );
    const results: TicketSpendResultWire[] = [];
    for (const entry of ticketSelection({ items, visibleIds, requestIds: body.requestIds, records })) {
      if (entry.kind === 'NOT_IN_TICKET') {
        results.push({ requestId: entry.requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' });
      } else if (entry.record.routing?.mode !== 'ONE_STEP') {
        results.push({ requestId: entry.requestId, outcome: 'SKIPPED', reason: 'USE_BATCH' });
      } else {
        results.push(await this.decideOne(actor, entry.requestId, body, judged));
      }
    }
    return results;
  }

  private async decideOne(
    actor: AuthenticatedPrincipal,
    requestId: string,
    body: TicketDecideBody,
    judged: JudgedSpendChecklist,
  ): Promise<TicketSpendResultWire> {
    let outcome: ReturnType<typeof spendItemOutcome>;
    try {
      const result = await this.decisions.decide(
        actor,
        requestId,
        { decision: body.decision, reason: body.reason, checklist: body.checklist },
        judged,
      );
      outcome = spendItemOutcome({ context: 'TICKET', result });
    } catch (error) {
      outcome = spendItemOutcome({ context: 'TICKET', error });
      if (outcome === null) throw error;
    }
    if (outcome?.kind === 'RESULT') return { requestId, outcome: outcome.outcome, reason: outcome.reason };
    if (outcome?.kind === 'NO_OPEN_STEP' || outcome?.kind === 'STEP_NOT_PENDING') {
      return this.afterClosedStep(
        actor,
        requestId,
        body.decision,
        outcome.kind === 'NO_OPEN_STEP' ? 'NO_SPEND_STEP' : 'NOT_CHECKABLE',
      );
    }
    throw new Error(`A one-step ticket item produced an incompatible spend outcome: ${requestId}`);
  }

  private async afterClosedStep(
    actor: AuthenticatedPrincipal,
    requestId: string,
    asked: TicketDecideBody['decision'],
    fallback: 'NO_SPEND_STEP' | 'NOT_CHECKABLE',
  ): Promise<TicketSpendResultWire> {
    try {
      const decision = await this.recorded.decisionOfLatestStep(requestId, actor.employeeId);
      if (decision === RECORDED_AS[asked]) return { requestId, outcome: decision, reason: 'ALREADY_DECIDED' };
      return { requestId, outcome: 'SKIPPED', reason: fallback };
    } catch (error) {
      if (error instanceof TransientDatabaseError || toTransientError(error))
        return { requestId, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' };
      throw error;
    }
  }
}
