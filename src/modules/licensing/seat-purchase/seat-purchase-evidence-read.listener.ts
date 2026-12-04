import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';

@Injectable()
export class SeatPurchaseEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'SUBSCRIPTION_LINE';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly ledger: SeatLedgerApi,
  ) {}

  onModuleInit(): void {
    this.access.add('licensing.seat-purchase-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const line = await this.ledger.findWithPurchaseContext(ownerId, tx);
    if (!line) return false;
    return (
      actor.roles.includes('SUPER_ADMIN') ||
      (actor.roles.includes('IT_ADMIN') && line.period.responsibleItAdminEmployeeId === actor.employeeId)
    );
  }
}
