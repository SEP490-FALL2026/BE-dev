import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { TicketWire } from '../request-ticket/request-ticket.dto';
import { RequestTicketNotFoundError } from '../request-ticket/request-ticket.errors';
import { toTicketWire } from '../request-ticket/request-ticket.mapper';
import { assembleTicketView } from '../request-ticket/request-ticket-detail-view.service';
import { RequestTicketRepo } from '../request-ticket/request-ticket.repo';
import { RequestReadAccessService } from '../request-view/request-read-access.service';

/**
 * Ticket detail reader: returns the ticket with only the items the caller may read, while preserving ticket-wide status.
 * Lock order: read-only service, acquires no row locks.
 */
@Injectable()
export class RequestTicketViewService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly tickets: RequestTicketRepo,
    private readonly readAccess: RequestReadAccessService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
  ) {}

  async get(actor: AuthenticatedPrincipal, ticketId: string): Promise<TicketWire> {
    const { rawView, visibleIds } = await this.runner.run(async (tx) => {
      const rawView = await this.tickets.view(tx, ticketId);
      if (!rawView) throw new RequestTicketNotFoundError();
      const { visibleIds } = await this.readAccess.visibleTicket(actor, ticketId, tx);
      return { rawView, visibleIds };
    });

    return toTicketWire(
      await assembleTicketView(rawView, {
        organizationReads: this.organizationReads,
        catalog: this.catalog,
      }),
      visibleIds,
    );
  }
}
