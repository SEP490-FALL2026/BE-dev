import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../../catalog/public/catalog.extension-points';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { SaasIssueError } from '../saas-issue.errors';
import { SaasIssueHandlingService } from '../saas-issue-handling.service';
import { SaasIssueRepo } from '../saas-issue.repo';

@Injectable()
export class SaasIssueEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'SAAS_ISSUE';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly issues: SaasIssueRepo,
    private readonly organization: OrganizationReadApi,
    private readonly handling: SaasIssueHandlingService,
  ) {}

  onModuleInit(): void {
    this.access.add('licensing.saas-issue-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const issue = await this.issues.find(ownerId, tx);
    if (!issue) return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    if (!actor.roles.includes('IT_ADMIN')) return false;
    if (issue.assignedItAdminEmployeeId === actor.employeeId) return true;
    const today = await this.organization.businessToday(new Date(), tx);
    try {
      await this.handling.assertActingItAdmin(tx, actor, issue, today);
      return true;
    } catch (error) {
      if (error instanceof SaasIssueError && error.problem === 'NOT_IN_CHARGE') return false;
      throw error;
    }
  }
}
