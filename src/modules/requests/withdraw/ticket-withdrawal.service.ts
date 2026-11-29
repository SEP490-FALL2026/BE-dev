import { Injectable } from '@nestjs/common';
import { TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  AccessRequestNotFoundError,
  AccessRequestWithdrawalRefusedError,
} from '../access-request/access-request.errors';
import type { WithdrawalRefusal } from '../access-request/withdrawal.policy';
import type { TicketWithdrawResultWire } from '../request-ticket/request-ticket.dto';
import { RequestTicketNotRequesterError } from '../request-ticket/request-ticket.errors';
import { ticketSelection } from '../request-ticket/request-ticket.policy';
import { RequestReadAccessService } from '../request-view/request-read-access.service';
import { WithdrawalService } from './withdrawal.service';

type SkippableReason =
  | 'WITHDRAWAL_AFTER_DECISION'
  | 'ALREADY_ENDED'
  | 'WITHDRAWAL_PENDING'
  | 'GRANT_RUNNING'
  | 'GRANT_COMPLETED'
  | 'NOT_IN_TICKET';

function toSkippableReason(reason: WithdrawalRefusal): SkippableReason {
  switch (reason) {
    case 'WITHDRAWAL_AFTER_DECISION':
    case 'ALREADY_ENDED':
    case 'WITHDRAWAL_PENDING':
    case 'GRANT_RUNNING':
    case 'GRANT_COMPLETED':
      return reason;
    case 'REASON_REQUIRED':
      return 'WITHDRAWAL_AFTER_DECISION';
    case 'NOT_REQUESTER':
      return 'NOT_IN_TICKET';
  }
}

/**
 * Withdraws a whole request ticket on behalf of its requester.
 *
 * Lock order: reads ticket membership and visibility in one read transaction via `readAccess.visibleTicket`, then
 * withdraws each item sequentially in the ascending `position` order returned by `visibleTicket`, one transaction per
 * item via `WithdrawalService.withdrawTicketItem` (grant task at level 3a -> access request at level 4; no ticket lock).
 */
@Injectable()
export class TicketWithdrawalService {
  constructor(
    private readonly readAccess: RequestReadAccessService,
    private readonly withdrawals: WithdrawalService,
  ) {}

  /** Throws RequestTicketNotFoundError and RequestTicketNotRequesterError. */
  async withdraw(
    actor: AuthenticatedPrincipal,
    ticketId: string,
    input: { reason?: string },
  ): Promise<TicketWithdrawResultWire[]> {
    const { ticket, items, records, visibleIds } = await this.readAccess.visibleTicket(actor, ticketId);
    if (ticket.requesterEmployeeId !== actor.employeeId) {
      throw new RequestTicketNotRequesterError();
    }

    const results: TicketWithdrawResultWire[] = [];
    for (const entry of ticketSelection({ items, visibleIds, records })) {
      results.push(
        entry.kind === 'NOT_IN_TICKET'
          ? { requestId: entry.requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' }
          : await this.withdrawOne(actor, entry.requestId, input),
      );
    }
    return results;
  }

  private async withdrawOne(
    actor: AuthenticatedPrincipal,
    requestId: string,
    input: { reason?: string },
  ): Promise<TicketWithdrawResultWire> {
    try {
      const outcome = await this.withdrawals.withdrawTicketItem(actor, requestId, input);
      return {
        requestId,
        outcome: 'WITHDRAWN',
        reason: outcome === 'ALREADY_WITHDRAWN' ? 'ALREADY_WITHDRAWN' : null,
      };
    } catch (error) {
      if (error instanceof TransientDatabaseError) {
        return { requestId, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' };
      }
      if (error instanceof AccessRequestNotFoundError) {
        return { requestId, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' };
      }
      if (error instanceof AccessRequestWithdrawalRefusedError) {
        return { requestId, outcome: 'SKIPPED', reason: toSkippableReason(error.reason) };
      }
      throw error;
    }
  }
}
