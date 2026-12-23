import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export interface ApplicationThresholdRecord {
  organizationId: string;
  applicationId: string;
  monitorDays: number;
  reviewDays: number;
  actionDays: number;
  updatedByAppUserId: string;
  updatedAt: Date;
}

/** The SQL of the thresholds of days without use of an application (`FR-4.13`). */
@Injectable()
export class UsageRulesRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Acquires transaction-scoped advisory locks `usage-evidence:<applicationId>:<employeeId>` in sorted string order so collector
   * batches and the weekly G3/G4 pass serialize evidence reads and writes without deadlocking.
   */
  async lockUsageEvidence(tx: DbTx, pairs: readonly { applicationId: string; employeeId: string }[]): Promise<void> {
    const keys = [...new Set(pairs.map((pair) => `usage-evidence:${pair.applicationId}:${pair.employeeId}`))].sort();
    for (const key of keys) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    }
  }

  /**
   * Runs `work` behind a savepoint of `tx`: when it throws, what it wrote is undone and the transaction of the caller goes on (a failed
   * statement would otherwise abort it). Returns whether the work was kept.
   */
  async fenced(tx: DbTx, work: () => Promise<void>): Promise<{ kept: true } | { kept: false; error: unknown }> {
    await tx.$executeRaw`SAVEPOINT usage_rules_fence`;
    try {
      await work();
      await tx.$executeRaw`RELEASE SAVEPOINT usage_rules_fence`;

      return { kept: true };
    } catch (error) {
      await tx.$executeRaw`ROLLBACK TO SAVEPOINT usage_rules_fence`;

      return { kept: false, error };
    }
  }

  async thresholdsOf(applicationIds: readonly string[], tx?: DbTx): Promise<Map<string, ApplicationThresholdRecord>> {
    if (applicationIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).ghostSeatApplicationThreshold.findMany({
      where: { applicationId: { in: [...applicationIds] } },
    });

    return new Map(rows.map((row) => [row.applicationId, row]));
  }

  async listThresholds(
    organizationId: string,
    page: { skip: number; take: number },
    tx?: DbTx,
  ): Promise<{ items: ApplicationThresholdRecord[]; total: number }> {
    const db = tx ?? this.prisma;
    const items = await db.ghostSeatApplicationThreshold.findMany({
      where: { organizationId },
      orderBy: { applicationId: 'asc' },
      skip: page.skip,
      take: page.take,
    });

    return { items, total: await db.ghostSeatApplicationThreshold.count({ where: { organizationId } }) };
  }

  upsertThreshold(
    tx: DbTx,
    input: Omit<ApplicationThresholdRecord, 'updatedAt'>,
    at: Date,
  ): Promise<ApplicationThresholdRecord> {
    const data = {
      monitorDays: input.monitorDays,
      reviewDays: input.reviewDays,
      actionDays: input.actionDays,
      updatedByAppUserId: input.updatedByAppUserId,
      updatedAt: at,
    };

    return tx.ghostSeatApplicationThreshold.upsert({
      where: { applicationId: input.applicationId },
      create: { organizationId: input.organizationId, applicationId: input.applicationId, ...data },
      update: data,
    });
  }

  async deleteThreshold(tx: DbTx, applicationId: string): Promise<ApplicationThresholdRecord | null> {
    const found = await tx.ghostSeatApplicationThreshold.findUnique({ where: { applicationId } });
    if (!found) return null;
    await tx.ghostSeatApplicationThreshold.delete({ where: { applicationId } });

    return found;
  }
}
