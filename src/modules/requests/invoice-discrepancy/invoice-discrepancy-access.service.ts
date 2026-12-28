import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { InvoiceDiscrepancyRepo, type InvoiceDiscrepancyRow } from './invoice-discrepancy.repo';
import type { InvoiceDiscrepancyScope } from './invoice-discrepancy.types';

/** Shared visibility scope and lookup for invoice discrepancies used by queue queries and evidence reads (H4). */
@Injectable()
export class InvoiceDiscrepancyAccessService {
  constructor(
    private readonly cases: InvoiceDiscrepancyRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  async scopeOf(actor: AuthenticatedPrincipal, tx?: DbTx): Promise<InvoiceDiscrepancyScope> {
    if (actor.roles.includes('FINANCE')) return { kind: 'ALL' };

    return {
      kind: 'IT_ADMIN',
      employeeId: actor.employeeId,
      departmentIds: await this.organizationReads.getItAdminScope(
        actor.employeeId,
        (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
        tx,
      ),
    };
  }

  async readableRow(actor: AuthenticatedPrincipal, id: string, tx?: DbTx): Promise<InvoiceDiscrepancyRow | null> {
    return this.cases.readableBy(id, await this.scopeOf(actor, tx), tx);
  }
}
