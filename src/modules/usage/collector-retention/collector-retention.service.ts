import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { DevicesApi } from '../../devices/public/devices.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { collectorCutoff, leaverCutoff } from './collector-retention.policy';
import {
  COLLECTOR_RETENTION_BATCH,
  CollectorRetentionRepo,
  type CollectorPurgeCounts,
} from './collector-retention.repo';

const addCounts = (total: CollectorPurgeCounts, batch: CollectorPurgeCounts): void => {
  total.aiUsageDays += batch.aiUsageDays;
  total.toolStatusSnapshots += batch.toolStatusSnapshots;
  total.intakeRejections += batch.intakeRejections;
};

const isPartialBatch = (batch: CollectorPurgeCounts): boolean =>
  Object.values(batch).every((count) => count < COLLECTOR_RETENTION_BATCH);

@Injectable()
export class CollectorRetentionService {
  constructor(
    private readonly repo: CollectorRetentionRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
    private readonly devices: DevicesApi,
  ) {}

  async purge(now: Date = new Date()): Promise<CollectorPurgeCounts> {
    const total: CollectorPurgeCounts = { aiUsageDays: 0, toolStatusSnapshots: 0, intakeRejections: 0 };
    const organization = await this.organizationReads.getOrganization();
    if (!organization) return total;
    const today = businessDateAt(now, organization.timeZone);
    await this.purgeOlderThanCutoff(total, organization, collectorCutoff(today));
    await this.purgeLeavers(total, organization.id, leaverCutoff(today));

    return total;
  }

  private async purgeOlderThanCutoff(
    total: CollectorPurgeCounts,
    organization: { id: string; timeZone: string },
    cutoff: BusinessDate,
  ): Promise<void> {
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
      addCounts(total, batch);
      if (isPartialBatch(batch)) break;
    }
  }

  private async purgeLeavers(total: CollectorPurgeCounts, organizationId: string, cutoff: BusinessDate): Promise<void> {
    const leaverIds = await this.organizationReads.employeesLeftBy(cutoff);
    const registrationIds = await this.devices.registrationIdsOfHolders(leaverIds);
    if (registrationIds.length === 0) return;
    for (;;) {
      const batch = await this.runner.run(async (tx) => {
        const counts = await this.repo.deleteOfRegistrations(tx, organizationId, registrationIds);
        if (counts.aiUsageDays + counts.toolStatusSnapshots + counts.intakeRejections > 0) {
          await this.audit.record(tx, {
            organizationId,
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            action: 'COLLECTOR_DATA.PURGED',
            resourceType: 'Organization',
            resourceId: organizationId,
            before: null,
            after: { ...counts, before: cutoff, reason: 'HOLDER_LEFT' },
            correlationId: `collector-retention:holder-left:${cutoff}`,
          });
        }

        return counts;
      });
      addCounts(total, batch);
      if (isPartialBatch(batch)) break;
    }
  }
}
