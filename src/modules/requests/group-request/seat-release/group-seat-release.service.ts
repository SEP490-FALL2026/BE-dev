import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../../budgets/public/budgets.api';
import type { CommitmentReleaseInput, MonthReleaseInput, SeatCommitment } from '../../../budgets/public/budgets.types';
import { releasedByYear } from '../group-withdrawal.policy';
import { LineAmountRepo } from '../line-amount.repo';
import { shareToRelease } from '../../spend/line-allocation.policy';
import { SettledNextYearService } from '../../late-grant/settled-next-year.service';

type ReleaseAmount = NonNullable<CommitmentReleaseInput['amounts']>[number];

function monthlyRelease(year: number, monthly: readonly bigint[], heldMinor: bigint): ReleaseAmount | null {
  const months: MonthReleaseInput[] = [];
  let remaining = heldMinor;
  for (const [index, amount] of monthly.entries()) {
    const amountMinor = amount < remaining ? amount : remaining;
    if (amountMinor <= 0n) continue;
    months.push({ month: `${year}-${String(index + 1).padStart(2, '0')}-01`, amountMinor });
    remaining -= amountMinor;
  }
  return months.length > 0 ? { year, amountMinor: heldMinor - remaining, months } : null;
}

/** Releases the selected people’s approval shares and the separately recorded year-start shares. */
@Injectable()
export class GroupSeatReleaseService {
  constructor(
    private readonly budgets: BudgetsApi,
    private readonly amounts: LineAmountRepo,
    private readonly settled: SettledNextYearService,
  ) {}

  amountsOf(tx: DbTx, requestId: string, employeeIds: readonly string[]): Promise<ReleaseAmount[]> {
    return this.planAmountsOf(tx, requestId, employeeIds, (yearFrom) =>
      this.budgets.lockSeatCommitments(tx, [requestId], yearFrom),
    );
  }

  previewAmountsOf(tx: DbTx, requestId: string, employeeId: string): Promise<ReleaseAmount[]> {
    return this.planAmountsOf(tx, requestId, [employeeId], (yearFrom) =>
      this.budgets.readSeatCommitments([requestId], yearFrom, tx),
    );
  }

  private async planAmountsOf(
    tx: DbTx,
    requestId: string,
    employeeIds: readonly string[],
    commitmentsFrom: (yearFrom: number) => Promise<SeatCommitment[]>,
  ): Promise<ReleaseAmount[]> {
    if (employeeIds.length === 0) return [];
    const people = new Set(employeeIds);
    const unpaid = (await this.amounts.of(requestId, null, tx)).filter(
      (row) => people.has(row.employeeId) && row.releasedAt === null,
    );
    if (unpaid.length === 0) return [];
    const approvals = new Map(releasedByYear([shareToRelease(unpaid)]).map((share) => [share.year, share.amountMinor]));
    const activePeople = new Set(unpaid.map((row) => row.employeeId));
    const yearFrom = Math.min(...unpaid.map((row) => row.budgetYear));
    const commitments = await commitmentsFrom(yearFrom);
    const result: ReleaseAmount[] = [];
    for (const commitment of commitments) {
      const { year, heldMinor } = commitment;
      if (heldMinor <= 0n) continue;
      if (commitment.origin === 'YEAR_START') {
        const release = await this.yearStartReleaseOf(tx, commitment, activePeople);
        if (release) result.push(release);
        continue;
      }
      const amount = approvals.get(year) ?? 0n;
      if (amount > 0n) result.push({ year, amountMinor: amount < heldMinor ? amount : heldMinor });
    }
    return result;
  }

  private async yearStartReleaseOf(tx: DbTx, commitment: SeatCommitment, people: ReadonlySet<string>) {
    const { requestId, year, heldMinor } = commitment;
    const hold = (await this.settled.heldOf(tx, [requestId], year)).get(requestId);
    if (!hold) return null;
    const monthly = Array<bigint>(12).fill(0n);
    for (const [employeeId, seat] of hold) {
      if (!people.has(employeeId)) continue;
      for (let month = 0; month < seat.months; month++) monthly[month] += seat.monthlyMinor;
    }
    return monthlyRelease(year, monthly, heldMinor);
  }
}
