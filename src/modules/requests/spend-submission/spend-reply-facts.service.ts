import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { pendingSpendReturn } from '../request-reply/request-reply.policy';
import { RequestReplyRepo } from '../request-reply/request-reply.repo';
import type { HumanReturn } from '../request-reply/request-reply.types';
import { RequestTicketRepo } from '../request-ticket/request-ticket.repo';
import { SpendDecisionRepo } from '../spend/spend-decision.repo';
import type { TicketRef } from '../access-request/access-request.types';

/** Shared batch reader for ticket references and pending spend human returns across spend queue, batch, and view. */
@Injectable()
export class SpendReplyFactsService {
  constructor(
    private readonly tickets: RequestTicketRepo,
    private readonly replies: RequestReplyRepo,
    private readonly spendDecisions: SpendDecisionRepo,
  ) {}

  async pendingSpendReturnsOf(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, HumanReturn>> {
    const factsByRequest = tx
      ? await this.replies.returnFactsOf(requestIds, tx)
      : await this.replies.returnFactsOf(requestIds);
    const pending = new Map<string, HumanReturn>();
    for (const [requestId, facts] of factsByRequest) {
      const hit = pendingSpendReturn(facts);
      if (hit) pending.set(requestId, hit);
    }
    return pending;
  }

  async queueReplyAndReturnFacts(
    requestIds: readonly string[],
    tx?: DbTx,
  ): Promise<{
    awaitingReplies: Set<string>;
    latestSpendReturns: Map<string, Date>;
    ticketRefs: Map<string, TicketRef>;
  }> {
    const [factsByRequest, ticketRefs, latestSpendReturns] = tx
      ? [
          await this.replies.returnFactsOf(requestIds, tx),
          await this.tickets.refsOf(requestIds, tx),
          await this.spendDecisions.latestSpendReturnAtOf(requestIds, tx),
        ]
      : await Promise.all([
          this.replies.returnFactsOf(requestIds),
          this.tickets.refsOf(requestIds),
          this.spendDecisions.latestSpendReturnAtOf(requestIds),
        ]);
    const awaitingReplies = new Set<string>();
    for (const [requestId, facts] of factsByRequest) {
      if (pendingSpendReturn(facts)) awaitingReplies.add(requestId);
    }
    return { awaitingReplies, latestSpendReturns, ticketRefs };
  }
}
