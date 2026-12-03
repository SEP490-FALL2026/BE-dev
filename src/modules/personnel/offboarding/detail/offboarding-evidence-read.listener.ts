import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../../catalog/public/catalog.extension-points';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { unplacedWorkKey } from '../../../organization/public/organization.types';
import { OffboardingRepo } from '../offboarding.repo';

@Injectable()
export class OffboardingEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'OFFBOARDING_CASE';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly cases: OffboardingRepo,
    private readonly organization: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  onModuleInit(): void {
    this.access.add('personnel.offboarding-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const record = await this.cases.find(ownerId, tx);
    if (!record) return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    if (!actor.roles.includes('IT_ADMIN') || actor.employeeId === record.employeeId) return false;

    const usable = (ids: readonly string[]) => this.identity.findUsableItAdminEmployeeIds(ids, tx);
    if (record.departmentId === null) {
      const acting = await this.organization.itAdminsActingForUnplacedWork(
        [{ workKind: 'OFFBOARDING_CASE', workId: record.id, employeeId: record.employeeId }],
        usable,
        tx,
      );
      return acting.get(unplacedWorkKey('OFFBOARDING_CASE', record.id)) === actor.employeeId;
    }
    const acting = await this.organization.itAdminsActingFor([record.departmentId], usable, tx);
    return acting.get(record.departmentId)?.actors.includes(actor.employeeId) ?? false;
  }
}
