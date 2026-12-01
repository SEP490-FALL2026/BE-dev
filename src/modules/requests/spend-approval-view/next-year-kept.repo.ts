import { Injectable } from '@nestjs/common';
import { DONG } from '../../../core/money/money';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { YEAR_START_REQUEST_STATES } from '../year-start-commitments/year-start-commitments.policy';

/** What the approval of each request kept of a year, one entry for each request: the rows `NextYearBudgetRepo.keptByCostCenter` adds up by Cost Center. It reads only. */
@Injectable()
export class NextYearKeptRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * What each of these requests kept of `year` at its approval and the Cost Center it was approved in: the same rows `keptByCostCenter` adds up (approved as
   * spend and not ended, kept in dong, for the year after the year of the approval), one entry for each request; one that kept none is left out.
   */
  async keptOfRequests(
    requestIds: readonly string[],
    year: number,
    tx?: DbTx,
  ): Promise<Map<string, { costCenterId: string; amountMinor: bigint }>> {
    if (requestIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).accessRequest.findMany({
      where: {
        id: { in: [...new Set(requestIds)] },
        budgetYear: year - 1,
        state: { in: [...YEAR_START_REQUEST_STATES] },
        nextYearAmountMinor: { not: null },
        amountCurrency: DONG,
        costCenterId: { not: null },
      },
      select: { id: true, costCenterId: true, nextYearAmountMinor: true },
    });

    const kept = new Map<string, { costCenterId: string; amountMinor: bigint }>();
    for (const row of rows) {
      if (row.costCenterId === null || row.nextYearAmountMinor === null) continue;
      kept.set(row.id, { costCenterId: row.costCenterId, amountMinor: row.nextYearAmountMinor });
    }

    return kept;
  }
}
