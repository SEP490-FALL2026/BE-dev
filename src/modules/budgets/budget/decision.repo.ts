import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export type DecisionKind = 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED';

export interface DecisionRecord {
  decision: DecisionKind;
  decidedByEmployeeId: string;
  reason: string | null;
  totalMinor: bigint;
  previousTotalMinor: bigint | null;
  currency: string;
  decidedAt: Date;
}

export interface NewDecision extends DecisionRecord {
  organizationId: string;
  versionId: string;
  /** Who decided: Finance for a confirmed transfer or the spending approver for a budget approval (`QĐ-93d`(1)); the substitute is only read from the history. */
  deciderRole: 'SPENDING_APPROVER' | 'FINANCE';
}

/** The one writer of `budget_version_decisions`: the record of a decision, which is written once and never changed. */
@Injectable()
export class DecisionRepo {
  constructor(private readonly prisma: PrismaService) {}

  async insert(tx: DbTx, input: NewDecision): Promise<void> {
    await tx.budgetVersionDecision.create({
      data: {
        organizationId: input.organizationId,
        versionId: input.versionId,
        decision: input.decision,
        decidedByEmployeeId: input.decidedByEmployeeId,
        deciderRole: input.deciderRole,
        reason: input.reason,
        totalMinor: input.totalMinor,
        previousTotalMinor: input.previousTotalMinor,
        currency: input.currency,
        decidedAt: input.decidedAt,
      },
    });
  }

  /** The latest decision of each of these versions; a version nobody has decided is absent. */
  async latestOf(versionIds: readonly string[]): Promise<Map<string, DecisionRecord>> {
    if (versionIds.length === 0) return new Map();
    const rows = await this.prisma.budgetVersionDecision.findMany({
      where: { versionId: { in: [...versionIds] } },
      orderBy: [{ decidedAt: 'desc' }, { id: 'asc' }],
    });
    const latest = new Map<string, DecisionRecord>();
    for (const row of rows) {
      if (latest.has(row.versionId)) continue;
      latest.set(row.versionId, {
        decision: row.decision,
        decidedByEmployeeId: row.decidedByEmployeeId,
        reason: row.reason,
        totalMinor: row.totalMinor,
        previousTotalMinor: row.previousTotalMinor,
        currency: row.currency,
        decidedAt: row.decidedAt,
      });
    }

    return latest;
  }
}
