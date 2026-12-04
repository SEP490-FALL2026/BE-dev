import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { LicenseKeyRepo } from './license-key.repo';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { CatalogApi } from '../../catalog/public/catalog.api';

@Injectable()
export class LicenseKeyEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'LICENSE_KEY';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly keys: LicenseKeyRepo,
    private readonly lots: LicenseLotApi,
    private readonly catalog: CatalogApi,
  ) {}

  onModuleInit(): void {
    this.access.add('licensing.license-key-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const purchase = await this.keys.findPurchaseReference(ownerId, tx);
    if (!purchase) return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    if (!actor.roles.includes('IT_ADMIN')) return false;
    if (purchase.licenseLotId) {
      const lot = await this.lots.findLot(purchase.licenseLotId, tx);
      return lot?.responsibleItAdminEmployeeId === actor.employeeId;
    }
    return (
      purchase.subscriptionId !== null &&
      (await this.catalog.getSubscriptionResponsibleItAdmin(purchase.subscriptionId, tx)) === actor.employeeId
    );
  }
}
