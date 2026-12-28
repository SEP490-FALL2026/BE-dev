import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { KeptOfSeat, KeptSeat } from '../../budgets/public/budgets.extension-points';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { settledSeatMonthsOf, type SettledNextYear } from '../late-grant/settled-next-year.policy';
import { SettledNextYearService } from '../late-grant/settled-next-year.service';
import { YearStartCommitmentsRepo, keptLinesOfGroups } from './year-start-commitments.repo';
import {
  approvalPriceOfRequest,
  keptAmountOf,
  keptNumberOf,
  lastDayOfSeat,
  seatApprovalPrice,
  seatCountsOn,
  type YearStartSeat,
} from './year-start-commitments.policy';

/**
 * What the approval of a request kept of the year after for each seat that stands (`QĐ-104a`, `QĐ-111k`), worked out by the rule of the pass of 01/01 for the
 * seat (`keptNumberOf`: the share of the person for a group, the number of the request for a single one; `keptAmountOf`: a seat that closes in the year holds the
 * months to its close at the price of the approval, capped at what was kept; `seatCountsOn`: a seat that ended before 01/01 holds nothing), so that the running
 * cost of the year after counts a seat of a request at the number the year will really start with. It only reads, as the dry run of the carried-over amount
 * does. A seat whose request kept no number in dong for the year is left out: its cost is its months at the price of today, to its last day.
 */
@Injectable()
export class YearStartKeptSeatsService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: YearStartCommitmentsRepo,
    private readonly settledNextYear: SettledNextYearService,
    private readonly organization: OrganizationReadApi,
  ) {}

  /** The amount of each of these seats, by assignment id, and the Cost Center of its request. Reads in `tx`, or in a transaction of its own. */
  async keptOfSeats(seats: readonly KeptSeat[], year: number, tx?: DbTx): Promise<Map<string, KeptOfSeat>> {
    if (seats.length === 0) return new Map();

    return tx === undefined ? this.runner.run((own) => this.read(own, seats, year)) : this.read(tx, seats, year);
  }

  private async read(tx: DbTx, seats: readonly KeptSeat[], year: number): Promise<Map<string, KeptOfSeat>> {
    const requests = await this.repo.candidatesOfRequests(tx, [...new Set(seats.map((seat) => seat.requestId))]);
    const byId = new Map(requests.map((request) => [request.id, request]));
    const groupLines = await keptLinesOfGroups(this.repo, tx, requests, year);
    const yearStart: BusinessDate = `${year}-01-01`;
    const held = await this.settledNextYear.heldOf(
      tx,
      requests.map((request) => request.id),
      year,
    );
    const preview = await this.settledNextYear.settledOf(
      requests.filter((request) => !held.has(request.id)),
      { year, today: await this.organization.businessToday(new Date(), tx) },
      tx,
    );
    const kept = new Map<string, KeptOfSeat>();
    for (const seat of seats) {
      const request = byId.get(seat.requestId);
      if (request === undefined || request.costCenterId === null) continue;
      const recorded = held.get(request.id);
      if (recorded) {
        const row = recorded.get(seat.employeeId);
        kept.set(seat.assignmentId, {
          costCenterId: request.costCenterId,
          amountMinor: row ? BigInt(row.months) * row.monthlyMinor : 0n,
        });
        continue;
      }
      const savedMinor = keptNumberOf(request, {
        year,
        employeeId: seat.employeeId,
        groupLines: groupLines.get(request.id),
      });
      const projected = preview.of(request.id, seat.employeeId);
      if (savedMinor === null && projected === null) continue;
      const standing: YearStartSeat = {
        expectedEndDate: seat.expectedEndOn,
        validUntil: seat.validUntil,
        departmentId: null,
        termLimited: request.termMonths !== null || seat.expectedEndOn !== null,
        savedMinor,
        approvalPrice: null,
      };
      standing.approvalPrice = seatApprovalPrice(standing, approvalPriceOfRequest(request));
      const amountMinor = nextYearAmountOf(standing, projected, year, yearStart);
      kept.set(seat.assignmentId, { costCenterId: request.costCenterId, amountMinor });
    }

    return kept;
  }
}

function nextYearAmountOf(
  seat: YearStartSeat,
  projected: SettledNextYear | null,
  year: number,
  yearStart: BusinessDate,
): bigint {
  if (!seatCountsOn(seat, yearStart)) return 0n;
  if (projected === null) return keptAmountOf(seat, yearStart) ?? 0n;
  const months = settledSeatMonthsOf({ ...projected, kind: 'K2', year, lastDay: lastDayOfSeat(seat) });
  return BigInt(months.length) * projected.monthlyMinor;
}
