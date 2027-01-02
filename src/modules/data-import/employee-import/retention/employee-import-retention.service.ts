import { Injectable } from '@nestjs/common';
import { addDays, businessDateAt } from '../../../../core/business-date';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../../audit/public/audit.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { EMPLOYEE_IMPORT_RETENTION_BATCH, EmployeeImportRetentionRepo } from './employee-import-retention.repo';

export const EMPLOYEE_IMPORT_RETENTION_DAYS = 30;

@Injectable()
export class EmployeeImportRetentionService {
  constructor(
    private readonly repo: EmployeeImportRetentionRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async purge(now: Date = new Date()): Promise<{ rows: number }> {
    let total = 0;
    const organization = await this.organizationReads.getOrganization();
    if (!organization) return { rows: 0 };
    const today = businessDateAt(now, organization.timeZone);
    const cutoff = addDays(today, -EMPLOYEE_IMPORT_RETENTION_DAYS);

    for (;;) {
      const deleted = await this.runner.run(async (tx) => {
        const rows = await this.repo.deleteClosedBefore(tx, organization.id, cutoff, organization.timeZone);
        if (rows > 0) {
          await this.audit.record(tx, {
            organizationId: organization.id,
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            action: 'EMPLOYEE_IMPORT_ROWS.PURGED',
            resourceType: 'Organization',
            resourceId: organization.id,
            before: null,
            after: { rows, before: cutoff },
            correlationId: `employee-import-retention:${cutoff}`,
          });
        }

        return rows;
      });
      total += deleted;
      if (deleted < EMPLOYEE_IMPORT_RETENTION_BATCH) break;
    }

    return { rows: total };
  }
}
