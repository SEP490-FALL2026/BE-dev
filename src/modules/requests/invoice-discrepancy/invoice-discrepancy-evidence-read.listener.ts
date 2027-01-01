import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { InvoiceDiscrepancyAccessService } from './invoice-discrepancy-access.service';

@Injectable()
export class InvoiceDiscrepancyEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'INVOICE_DISCREPANCY';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly discrepancyAccess: InvoiceDiscrepancyAccessService,
  ) {}

  onModuleInit(): void {
    this.access.add('requests.invoice-discrepancy-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    if (!actor.roles.includes('FINANCE') && !actor.roles.includes('IT_ADMIN')) return false;

    return (await this.discrepancyAccess.readableRow(actor, ownerId, tx)) !== null;
  }
}
