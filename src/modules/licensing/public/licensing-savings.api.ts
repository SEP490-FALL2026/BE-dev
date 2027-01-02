import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { RenewalPeriodFacts } from '../../catalog/public/subscription-period.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  SavingsFactsRepo,
  type CompletedRevocationByPlanSource,
  type PlanAmount,
  type PlanCount,
  type SubscriptionReducedRow,
} from '../savings-facts/savings-facts.repo';

export type { PlanAmount, PlanCount };

export interface LicensingYearSavings {
  avoided: PlanAmount[];
  reduced: PlanAmount[];
  cancelled: PlanAmount[];
  unpriced: { avoided: PlanCount[]; realised: PlanCount[] };
  reclaimedSeats: PlanCount[];
  cancelledPersonalPlans: PlanCount[];
}

const EXCLUDED_K1_SOURCES = new Set(['TIME_LIMITED_EXPIRY', 'PLAN_SWITCH']);

function effectiveYearOf(closedOn: BusinessDate): number {
  return Number(addDays(closedOn, 1).slice(0, 4));
}

function addCount(map: Map<string, number>, planId: string, delta: number): void {
  if (delta <= 0) return;
  map.set(planId, (map.get(planId) ?? 0) + delta);
}

function addAmount(
  map: Map<string, PlanAmount>,
  planId: string,
  currency: string,
  amountMinor: bigint,
  countDelta = 1,
): void {
  const key = `${planId}::${currency}`;
  const current = map.get(key);
  if (current) {
    current.amountMinor += amountMinor;
    current.count += countDelta;
  } else {
    map.set(key, { planId, currency, amountMinor, count: countDelta });
  }
}

/**
 * Public licensing facade exposing annual savings facts for `optimization` (SPEC R1, PLAN Task 10).
 * Keeps avoided costs, renewal seat reductions, ended full cancellations, reclaimed K2 seats, and cancelled K1 plans separate.
 */
@Injectable()
export class LicensingSavingsApi {
  constructor(
    private readonly repo: SavingsFactsRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly periods: SubscriptionPeriodApi,
    private readonly seatLedger: SeatLedgerApi,
  ) {}

  async yearFigures(year: number, today: BusinessDate, tx?: DbTx): Promise<LicensingYearSavings> {
    const org = await this.organizationReads.getOrganization(tx);
    if (!org) {
      return {
        avoided: [],
        reduced: [],
        cancelled: [],
        unpriced: { avoided: [], realised: [] },
        reclaimedSeats: [],
        cancelledPersonalPlans: [],
      };
    }

    const avoided = await this.repo.avoidedByPlan(org.id, year, tx);
    const reducedRows = await this.repo.reducedBySubscription(org.id, year, org.timeZone, tx);
    const reduced = await this.resolveReducedByPlan(reducedRows, tx);
    const cancelled = await this.cancelledSavings(org.id, org.reportingCurrency, year, today, tx);
    const revocations = await this.repo.completedRevocationsByPlanAndSource(org.id, year, org.timeZone, tx);
    const { reclaimedSeats, cancelledPersonalPlans } = await this.splitRevocationsByKind(revocations, tx);

    const unpricedRealised = new Map<string, number>();
    for (const row of reduced.unpriced) addCount(unpricedRealised, row.planId, row.count);
    for (const row of cancelled.unpriced) addCount(unpricedRealised, row.planId, row.count);

    return {
      avoided,
      reduced: reduced.priced,
      cancelled: cancelled.priced,
      unpriced: {
        avoided: [],
        realised: [...unpricedRealised.entries()].map(([planId, count]) => ({ planId, count })),
      },
      reclaimedSeats,
      cancelledPersonalPlans,
    };
  }

  private async resolveReducedByPlan(
    rows: readonly SubscriptionReducedRow[],
    tx?: DbTx,
  ): Promise<{ priced: PlanAmount[]; unpriced: PlanCount[] }> {
    if (rows.length === 0) return { priced: [], unpriced: [] };
    const subIds = [...new Set(rows.map((row) => row.subscriptionId))];
    const periods = await this.periods.getPeriods(subIds, tx);
    const planBySub = new Map(periods.map((period) => [period.subscriptionId, period.planId]));

    const pricedMap = new Map<string, PlanAmount>();
    const unpricedMap = new Map<string, number>();
    for (const row of rows) {
      const planId = planBySub.get(row.subscriptionId);
      if (!planId) continue;
      if (row.currency === null) {
        addCount(unpricedMap, planId, row.positiveCount);
      } else {
        addAmount(pricedMap, planId, row.currency, row.amountMinor, row.positiveCount);
      }
    }

    return {
      priced: [...pricedMap.values()],
      unpriced: [...unpricedMap.entries()].map(([planId, count]) => ({ planId, count })),
    };
  }

  private async splitRevocationsByKind(
    rows: readonly CompletedRevocationByPlanSource[],
    tx?: DbTx,
  ): Promise<{ reclaimedSeats: PlanCount[]; cancelledPersonalPlans: PlanCount[] }> {
    if (rows.length === 0) return { reclaimedSeats: [], cancelledPersonalPlans: [] };
    const planIds = [...new Set(rows.map((row) => row.planId))];
    const plans = await this.catalog.getPlanRevocationInfo(planIds, tx);
    const kindByPlan = new Map(plans.map((plan) => [plan.planId, plan.provisioningType]));

    const reclaimedMap = new Map<string, number>();
    const cancelledK1Map = new Map<string, number>();
    for (const row of rows) {
      const kind = kindByPlan.get(row.planId);
      if (kind === 'K2') {
        addCount(reclaimedMap, row.planId, row.count);
      } else if (kind === 'K1' && (row.revocationSource === null || !EXCLUDED_K1_SOURCES.has(row.revocationSource))) {
        addCount(cancelledK1Map, row.planId, row.count);
      }
    }

    return {
      reclaimedSeats: [...reclaimedMap.entries()].map(([planId, count]) => ({ planId, count })),
      cancelledPersonalPlans: [...cancelledK1Map.entries()].map(([planId, count]) => ({ planId, count })),
    };
  }

  private async cancelledSavings(
    organizationId: string,
    reportingCurrency: string,
    year: number,
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<{ priced: PlanAmount[]; unpriced: PlanCount[] }> {
    const renewals = await this.repo.cancelledRenewals(organizationId, tx);
    if (renewals.length === 0) return { priced: [], unpriced: [] };

    const subIds = renewals.map((r) => r.subscriptionId);
    const periodList = await this.periods.getPeriods(subIds, tx);
    const linesBySub = await this.periods.linesOfSubscriptions(subIds, tx);
    const pricedMap = new Map<string, PlanAmount>();
    const unpricedMap = new Map<string, number>();
    const linesByDay = this.collectEndedLines(
      periodList,
      linesBySub,
      reportingCurrency,
      year,
      today,
      pricedMap,
      unpricedMap,
    );
    await this.priceEndedLines(linesByDay, reportingCurrency, pricedMap, unpricedMap, tx);

    return {
      priced: [...pricedMap.values()],
      unpriced: [...unpricedMap.entries()].map(([planId, count]) => ({ planId, count })),
    };
  }

  private collectEndedLines(
    periodList: readonly RenewalPeriodFacts[],
    linesBySub: ReadonlyMap<
      string,
      readonly {
        id: string;
        planId: string;
        monthlyUnitPriceMinor: bigint;
        closedOn: BusinessDate | null;
        closedReason: string | null;
      }[]
    >,
    reportingCurrency: string,
    year: number,
    today: BusinessDate,
    pricedMap: Map<string, PlanAmount>,
    unpricedMap: Map<string, number>,
  ): Map<BusinessDate, Array<{ lineId: string; planId: string; monthlyMinor: bigint; period: RenewalPeriodFacts }>> {
    const linesByDay = new Map<
      BusinessDate,
      Array<{ lineId: string; planId: string; monthlyMinor: bigint; period: RenewalPeriodFacts }>
    >();
    for (const period of periodList) {
      const lines = linesBySub.get(period.subscriptionId) ?? [];
      if (lines.length === 0) {
        this.accumulateLegacyCancelled(period, reportingCurrency, year, today, pricedMap, unpricedMap);
        continue;
      }
      for (const line of lines) {
        if (line.closedReason !== 'ENDED' || line.closedOn === null) continue;
        if (line.closedOn >= today || effectiveYearOf(line.closedOn) !== year) continue;
        const list = linesByDay.get(line.closedOn) ?? [];
        list.push({ lineId: line.id, planId: line.planId, monthlyMinor: line.monthlyUnitPriceMinor, period });
        linesByDay.set(line.closedOn, list);
      }
    }
    return linesByDay;
  }

  private async priceEndedLines(
    linesByDay: ReadonlyMap<
      BusinessDate,
      readonly { lineId: string; planId: string; monthlyMinor: bigint; period: RenewalPeriodFacts }[]
    >,
    reportingCurrency: string,
    pricedMap: Map<string, PlanAmount>,
    unpricedMap: Map<string, number>,
    tx?: DbTx,
  ): Promise<void> {
    for (const [closedOn, entries] of linesByDay) {
      const seatsMap = await this.seatLedger.seatsOnDays(
        entries.map((entry) => entry.lineId),
        closedOn,
        closedOn,
        tx,
      );
      for (const entry of entries) {
        const seats = seatsMap.get(entry.lineId)?.get(closedOn) ?? null;
        const months = entry.period.commitmentTermMonths;
        const currency = entry.period.unitPrice?.currency ?? reportingCurrency;
        if (seats === null || months === null || entry.monthlyMinor <= 0n) {
          addCount(unpricedMap, entry.planId, 1);
          continue;
        }
        addAmount(pricedMap, entry.planId, currency, BigInt(seats) * entry.monthlyMinor * BigInt(months));
      }
    }
  }

  private accumulateLegacyCancelled(
    period: RenewalPeriodFacts,
    reportingCurrency: string,
    year: number,
    today: BusinessDate,
    pricedMap: Map<string, PlanAmount>,
    unpricedMap: Map<string, number>,
  ): void {
    if (period.endDate === null || period.endDate >= today || effectiveYearOf(period.endDate) !== year) return;
    const seats = period.purchasedQuantity;
    const monthly = period.monthlyUnitPriceMinor ?? null;
    const months = period.commitmentTermMonths;
    const currency = period.unitPrice?.currency ?? reportingCurrency;
    if (seats === null || monthly === null || monthly <= 0n || months === null) {
      addCount(unpricedMap, period.planId, 1);
      return;
    }
    addAmount(pricedMap, period.planId, currency, BigInt(seats) * monthly * BigInt(months));
  }
}
