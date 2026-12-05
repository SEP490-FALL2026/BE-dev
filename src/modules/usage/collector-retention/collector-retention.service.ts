import { Injectable } from '@nestjs/common';
import { businessDateAt } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { collectorCutoff } from './collector-retention.policy';
import {
  COLLECTOR_RETENTION_BATCH,
  CollectorRetentionRepo,
  type CollectorPurgeCounts,
} from './collector-retention.repo';

@Injectable()
export class CollectorRetentionService {
  constructor(
    private readonly repo: CollectorRetentionRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async purge(now: Date = new Date()): Promise<CollectorPurgeCounts> {
    const total = { aiUsageDays: 0, toolStatusSnapshots: 0, intakeRejections: 0 };
    const organization = await this.organizationReads.getOrganization();
    if (!organization) return total;
    const cutoff = collectorCutoff(businessDateAt(now, organization.timeZone));
    for (;;) {
      const batch = await this.runner.run(async (tx) => {
        const counts = await this.repo.deleteBatch(tx, organization.id, cutoff, organization.timeZone);
        if (counts.aiUsageDays + counts.toolStatusSnapshots + counts.intakeRejections > 0) {
          await this.audit.record(tx, {
            organizationId: organization.id,
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            action: 'COLLECTOR_DATA.PURGED',
            resourceType: 'Organization',
            resourceId: organization.id,
            before: null,
            after: { ...counts, before: cutoff },
            correlationId: `collector-retention:${cutoff}`,
          });
        }

        return counts;
      });
      total.aiUsageDays += batch.aiUsageDays;
      total.toolStatusSnapshots += batch.toolStatusSnapshots;
      total.intakeRejections += batch.intakeRejections;
      if (Object.values(batch).every((count) => count < COLLECTOR_RETENTION_BATCH)) return total;
    }
  }
}
