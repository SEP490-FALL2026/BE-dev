import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { leaverCutoff, usageCutoff } from '../public/usage-retention.policy';
import {
  VENDOR_USAGE_RETENTION_BATCH,
  VendorUsageRetentionRepo,
  type LeaverRetentionTarget,
} from './vendor-usage-retention.repo';

export interface VendorUsagePurgeCounts {
  activityDays: number;
  importRows: number;
}

const isPartial = (batch: VendorUsagePurgeCounts): boolean =>
  batch.activityDays < VENDOR_USAGE_RETENTION_BATCH && batch.importRows < VENDOR_USAGE_RETENTION_BATCH;

@Injectable()
export class VendorUsageRetentionService {
  constructor(
    private readonly repo: VendorUsageRetentionRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async purge(now: Date = new Date()): Promise<VendorUsagePurgeCounts> {
    const total: VendorUsagePurgeCounts = { activityDays: 0, importRows: 0 };
    const organization = await this.organizationReads.getOrganization();
    if (!organization) return total;
    const today = businessDateAt(now, organization.timeZone);
    await this.purgeOlderThanCutoff(total, organization.id, usageCutoff(today), now);
    await this.purgeLeavers(total, organization.id, leaverCutoff(today), now);

    return total;
  }

  private async purgeOlderThanCutoff(
    total: VendorUsagePurgeCounts,
    organizationId: string,
    cutoff: BusinessDate,
    now: Date,
  ): Promise<void> {
    for (;;) {
      const batch = await this.runner.run(async (tx) => {
        const activityDays = await this.repo.deleteDaysBefore(tx, organizationId, cutoff);
        const importRows = await this.repo.deleteRowsOfImportsBefore(tx, organizationId, cutoff, now);
        if (activityDays + importRows > 0) {
          await this.audit.record(tx, {
            organizationId,
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            action: 'VENDOR_USAGE.PURGED',
            resourceType: 'Organization',
            resourceId: organizationId,
            before: null,
            after: { activityDays, importRows, before: cutoff },
            correlationId: `vendor-usage-retention:${cutoff}`,
          });
        }

        return { activityDays, importRows };
      });
      total.activityDays += batch.activityDays;
      total.importRows += batch.importRows;
      if (isPartial(batch)) break;
    }
  }

  private async purgeLeavers(
    total: VendorUsagePurgeCounts,
    organizationId: string,
    cutoff: BusinessDate,
    now: Date,
  ): Promise<void> {
    const leavers: readonly LeaverRetentionTarget[] = await this.organizationReads.leaversBy(cutoff);
    if (leavers.length === 0) return;
    for (;;) {
      const batch = await this.runner.run(async (tx) => {
        const activityDays = await this.repo.deleteDaysOfLeavers(tx, organizationId, leavers);
        const importRows = await this.repo.deleteRowsOfLeavers(tx, organizationId, leavers, now);
        if (activityDays + importRows > 0) {
          await this.audit.record(tx, {
            organizationId,
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            action: 'VENDOR_USAGE.PURGED',
            resourceType: 'Organization',
            resourceId: organizationId,
            before: null,
            after: { activityDays, importRows, before: cutoff, reason: 'HOLDER_LEFT' },
            correlationId: `vendor-usage-retention:holder-left:${cutoff}`,
          });
        }

        return { activityDays, importRows };
      });
      total.activityDays += batch.activityDays;
      total.importRows += batch.importRows;
      if (isPartial(batch)) break;
    }
  }
}
