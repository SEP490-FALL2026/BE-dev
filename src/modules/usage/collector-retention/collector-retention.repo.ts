import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export const COLLECTOR_RETENTION_BATCH = 5000;

export interface CollectorPurgeCounts {
  aiUsageDays: number;
  toolStatusSnapshots: number;
  intakeRejections: number;
}

@Injectable()
export class CollectorRetentionRepo {
  /** Each statement locks at most one batch; competing passes skip it. Snapshot windows cascade in PostgreSQL. */
  async deleteBatch(
    tx: DbTx,
    organizationId: string,
    cutoff: BusinessDate,
    timeZone: string,
  ): Promise<CollectorPurgeCounts> {
    const aiUsageDays = await tx.$executeRaw(Prisma.sql`
      DELETE FROM ai_usage_days WHERE id IN (
        SELECT id FROM ai_usage_days WHERE organization_id = ${organizationId}::uuid AND usage_date < ${cutoff}::date
        ORDER BY usage_date, id LIMIT ${COLLECTOR_RETENTION_BATCH} FOR UPDATE SKIP LOCKED)`);
    const toolStatusSnapshots = await tx.$executeRaw(Prisma.sql`
      DELETE FROM tool_status_snapshots WHERE id IN (
        SELECT id FROM tool_status_snapshots WHERE organization_id = ${organizationId}::uuid
          AND observed_at < (${cutoff}::date::timestamp AT TIME ZONE ${timeZone})
        ORDER BY observed_at, id LIMIT ${COLLECTOR_RETENTION_BATCH} FOR UPDATE SKIP LOCKED)`);
    // Receipt time is stored as rejected_at in the existing schema.
    const intakeRejections = await tx.$executeRaw(Prisma.sql`
      DELETE FROM intake_rejections WHERE id IN (
        SELECT id FROM intake_rejections WHERE organization_id = ${organizationId}::uuid
          AND rejected_at < (${cutoff}::date::timestamp AT TIME ZONE ${timeZone})
        ORDER BY rejected_at, id LIMIT ${COLLECTOR_RETENTION_BATCH} FOR UPDATE SKIP LOCKED)`);

    return { aiUsageDays, toolStatusSnapshots, intakeRejections };
  }

  /** Deletes up to one batch per table for registrations ever held by leavers (`SPEC-DOT-5 §4.1`). */
  async deleteOfRegistrations(
    tx: DbTx,
    organizationId: string,
    registrationIds: readonly string[],
  ): Promise<CollectorPurgeCounts> {
    if (registrationIds.length === 0) return { aiUsageDays: 0, toolStatusSnapshots: 0, intakeRejections: 0 };
    const regs = [...registrationIds];
    const aiUsageDays = await tx.$executeRaw(Prisma.sql`
      DELETE FROM ai_usage_days WHERE id IN (
        SELECT id FROM ai_usage_days
         WHERE organization_id = ${organizationId}::uuid AND registration_id = ANY(${regs}::uuid[])
        ORDER BY usage_date, id LIMIT ${COLLECTOR_RETENTION_BATCH} FOR UPDATE SKIP LOCKED)`);
    const toolStatusSnapshots = await tx.$executeRaw(Prisma.sql`
      DELETE FROM tool_status_snapshots WHERE id IN (
        SELECT id FROM tool_status_snapshots
         WHERE organization_id = ${organizationId}::uuid AND registration_id = ANY(${regs}::uuid[])
        ORDER BY observed_at, id LIMIT ${COLLECTOR_RETENTION_BATCH} FOR UPDATE SKIP LOCKED)`);
    const intakeRejections = await tx.$executeRaw(Prisma.sql`
      DELETE FROM intake_rejections WHERE id IN (
        SELECT id FROM intake_rejections
         WHERE organization_id = ${organizationId}::uuid AND registration_id = ANY(${regs}::uuid[])
        ORDER BY rejected_at, id LIMIT ${COLLECTOR_RETENTION_BATCH} FOR UPDATE SKIP LOCKED)`);

    return { aiUsageDays, toolStatusSnapshots, intakeRejections };
  }
}
