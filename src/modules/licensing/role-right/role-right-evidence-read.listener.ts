import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { AssignmentRepo } from '../assignment/assignment.repo';
import { RoleRightQueryService } from './role-right-query.service';

@Injectable()
export class RoleRightEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'LICENSE_ASSIGNMENT';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly assignments: AssignmentRepo,
    private readonly query: RoleRightQueryService,
    private readonly catalog: CatalogApi,
    private readonly lots: LicenseLotApi,
  ) {}

  onModuleInit(): void {
    this.access.add('licensing.role-right-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const origin = await this.assignments.find(ownerId, tx);
    if (origin?.source !== 'ROLE_RIGHT') return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    if (!actor.roles.includes('IT_ADMIN')) return false;

    const current = await this.assignments.currentOfRoleRightChain(ownerId, await this.query.today(tx), tx);
    if (!current) return false;
    if (current.licenseLotId) {
      const lot = await this.lots.findLot(current.licenseLotId, tx);
      return lot?.responsibleItAdminEmployeeId === actor.employeeId;
    }

    return (
      current.subscriptionId !== null &&
      (await this.catalog.getSubscriptionResponsibleItAdmin(current.subscriptionId, tx)) === actor.employeeId
    );
  }
}
