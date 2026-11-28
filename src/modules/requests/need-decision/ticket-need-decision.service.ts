import { Injectable } from '@nestjs/common';
import { TransactionRunner, TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import { AccessRequestDecisionRefusedError, AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { TicketDecideBody, TicketNeedResultWire } from '../request-ticket/request-ticket.dto';
import { orderByPosition } from '../request-ticket/request-ticket.policy';
import { RequestReadAccessService } from '../request-view/request-read-access.service';
import { NeedDecisionService, type JudgedNeedChecklist } from './need-decision.service';

const RECORDED_AS = { APPROVE: 'APPROVED', REJECT: 'REJECTED', RETURN: 'RETURNED' } as const;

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
  ) {}

  async decide(
    actor: AuthenticatedPrincipal,
    ticketId: string,
    body: TicketDecideBody,
  ): Promise<TicketNeedResultWire[]> {
    const { items, records, visibleIds } = await this.readAccess.visibleTicket(actor, ticketId);
    const judged = await this.runner.run((tx) =>
      this.checklists.judge(tx, {
        organizationId: records[0].organizationId,
        stepCode: '1.2',
        checklist: body.checklist,
        decision: body.decision,
        reason: body.reason,
      }),
    );
    const selected = new Set(body.requestIds);
    const members = new Set(items.map((item) => item.requestId));
    const results: TicketNeedResultWire[] = [];
    for (const item of orderByPosition(items.filter((item) => selected.has(item.requestId)))) {
      results.push(
        visibleIds.has(item.requestId)
          ? await this.decideOne(actor, item.requestId, body, judged)
          : { requestId: item.requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
      );
    }
    for (const requestId of body.requestIds) {
      if (!members.has(requestId)) results.push({ requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' });
    }
    return results;
  }

  private async decideOne(
    actor: AuthenticatedPrincipal,
    requestId: string,
    body: TicketDecideBody,
    judged: JudgedNeedChecklist,
  ): Promise<TicketNeedResultWire> {
    try {
      await this.decisions.decide(actor, requestId, body, judged);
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
      throw error;
    }
  }

  private async afterClosedStep(
    actor: AuthenticatedPrincipal,
    requestId: string,
    decision: TicketDecideBody['decision'],
  ): Promise<TicketNeedResultWire> {
    const request = await this.requests.findById(requestId);
    const recorded = request?.needSteps.at(-1)?.decision;
    if (recorded?.decidedByEmployeeId === actor.employeeId && recorded.decision === RECORDED_AS[decision]) {
      return { requestId, outcome: recorded.decision, reason: 'ALREADY_DECIDED' };
    }
    return { requestId, outcome: 'SKIPPED', reason: 'STEP_NOT_PENDING' };
  }
}
