import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestRepo } from '../access-request/access-request.repo';

@Injectable()
export class RequestEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'ACCESS_REQUEST';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly requests: AccessRequestRepo,
    private readonly organization: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  onModuleInit(): void {
    this.access.add('requests.evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const request = await this.requests.findById(ownerId, tx);
    if (!request) return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    const employeeId = actor.employeeId;
    if (!actor.roles.includes('IT_ADMIN') || !employeeId) return false;

    const today = await this.organization.businessToday(new Date(), tx);
    const departments = await this.organization.workDepartmentsOf(request.beneficiaryEmployeeIds, today, tx);
    const acting = await this.organization.itAdminsActingFor(
      [...departments.values()],
      (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
      tx,
    );
    return [...acting.values()].some(({ actors }) => actors.includes(employeeId));
  }
}
