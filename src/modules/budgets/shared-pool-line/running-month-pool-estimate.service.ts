import { Injectable } from '@nestjs/common';
import { addDays, monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import { lineMonthPrice } from './line-month-price.policy';
import { runningMonthEstimateMinor } from './shared-pool-line.policy';

@Injectable()
export class RunningMonthPoolEstimateService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly periods: SubscriptionPeriodApi,
    private readonly ledger: SeatLedgerApi,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly history: OrganizationHistoryApi,
  ) {}

  /** Full-month estimate of seats paid by the pool at today's holdings and prices. */
  async ofYear(year: number, today: BusinessDate, tx: DbTx): Promise<bigint> {
    if (fiscalYearOf(today) !== year) return 0n;
    const subscriptions = (await this.catalog.getSubscriptionsGrantingOn(today, tx)).filter(
      (subscription) => subscription.provisioningType === 'K2',
    );
    const lines = await this.periods.linesServingOn(
      subscriptions.map((row) => row.subscriptionId),
      today,
      tx,
    );
    if (lines.length === 0) return 0n;

    const lineIds = lines.map((line) => line.id);
    const bought = await this.ledger.seatsOnDays(lineIds, today, today, tx);
    const prices = await this.ledger.pricesOfMonth(lineIds, monthBoundsOf(today).start, tx);
    const held = await this.departmentHoldings(today, tx);
    return runningMonthEstimateMinor(
      lines.map((line) => ({
        bought: bought.get(line.id)?.get(today) ?? 0,
        heldByDepartments: held.get(`${line.subscriptionId}:${line.planId}`) ?? 0,
        monthlyMinor: lineMonthPrice(line, prices),
      })),
    );
  }

  private async departmentHoldings(today: BusinessDate, tx: DbTx): Promise<Map<string, number>> {
    const seats = (await this.licensing.getSeatsInForceOn(today, tx)).filter((seat) => !seat.roleRight);
    const people = [...new Set(seats.filter((seat) => seat.kind === 'PERSONAL').map((seat) => seat.employeeId))];
    const placements = await this.history.getPlacementsBetween(people, today, addDays(today, 1), tx);
    const placed = new Set(placements.map((placement) => placement.employeeId));
    const result = new Map<string, number>();
    for (const seat of seats) {
      const heldByDepartment = seat.kind === 'SERVICE' ? seat.owningDepartmentId !== null : placed.has(seat.employeeId);
      if (!heldByDepartment) continue;
      const key = `${seat.subscriptionId}:${seat.planId}`;
      result.set(key, (result.get(key) ?? 0) + 1);
    }
    return result;
  }
}
