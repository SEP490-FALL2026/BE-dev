import { Injectable } from '@nestjs/common';
import { addDays, monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { SeatLedgerApi, type SubscriptionLineRecord } from '../../catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { PoolAdjustmentWindows, SubscriptionPurchaseFacts } from '../../catalog/public/subscription-period.types';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { PriorLineLockedTarget, SeatOfMonth } from '../../licensing/public/licensing-seat-month.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { LicenseLotCostService } from './license-lot-cost.service';
import type { IdleCostByLabel } from './shared-pool-line-label.policy';
import { evaluatePeriodCosts, vacancyOf, type PeriodCostInput } from './shared-pool-line-cost.policy';
import {
  isEligiblePoolPeriod,
  unallocatedMinorOf,
  type HeldSeatInterval,
  type PoolLineFlag,
} from './shared-pool-line.policy';
import { SharedPoolLineRepo, type SubscriptionInvoiceVariance } from './shared-pool-line.repo';

const DEFAULT_WINDOWS: PoolAdjustmentWindows = { monthlyDays: 7, annualDays: 30, redAlertDaysAnnual: 30 };
const MAX_YEAR_SUBSCRIPTIONS = 500;

export interface SharedPoolLineDetail {
  subscriptionId: string;
  responsibleItAdminEmployeeId: string | null;
  paidMinor: bigint | null;
  invoicedMinor: bigint;
  allocatedMinor: bigint;
  withoutCostCenterMinor: bigint;
  idleCostMinor: bigint | null;
  roleRightMinor: bigint | null;
  emergencySeatMinor: bigint | null;
  idleCostByLabel: IdleCostByLabel;
  invoiceVarianceMinor: bigint;
  invoiceVarianceInReviewMinor: bigint;
  deviceLotPurchasesMinor: bigint;
  replacementKeysMinor: bigint;
  unallocatedMinor: bigint;
  flags: PoolLineFlag[];
  ratioPercent: string;
  exceedsIdleRatioThreshold: boolean;
}

/** A pool line with what the stock review of a month adds (budget-lite H4). */
export interface SharedPoolReviewLine extends SharedPoolLineDetail {
  planId: string;
  /** Seats bought and not held on the last day of the month, over every line. */
  vacantSeatsAtMonthEnd: number;
  /** Days in a row up to the last day of the month with a seat free beyond the vendor minimum; within the month only. */
  trailingVacantDays: number;
  /** The vendor minimums of the lines together; null when no line has one. */
  vendorMinimumSeats: number | null;
  /** The deadline of the point of adjustment of the period running today. */
  nextAdjustmentOn: BusinessDate | null;
  /** The seats of the subscription that ended within the month, `endedOn` being the first day no longer held. */
  endedSeats: { assignmentId: string; endedOn: BusinessDate }[];
}

export interface YearSharedPoolFigures {
  idleCostMinor: bigint;
  roleRightMinor: bigint;
  emergencySeatMinor: bigint;
  invoiceVarianceMinor: bigint;
  invoiceVarianceInReviewMinor: bigint;
  deviceLotPurchasesMinor: bigint;
  replacementKeysMinor: bigint;
  unallocatedMinor: bigint;
}

function groupSeatsBySubscription(seats: readonly SeatOfMonth[]): Map<string, SeatOfMonth[]> {
  const grouped = new Map<string, SeatOfMonth[]>();
  for (const seat of seats) {
    const list = grouped.get(seat.subscriptionId) ?? [];
    list.push(seat);
    grouped.set(seat.subscriptionId, list);
  }

  return grouped;
}

function collectCandidateIds(
  seatsOfMonth: readonly { subscriptionId: string }[],
  chargeTotals: ReadonlyArray<{ subscriptionId: string }>,
  variances: readonly SubscriptionInvoiceVariance[],
  only?: string,
): string[] {
  const matchesOnly = (subscriptionId: string) => only === undefined || subscriptionId === only;

  return [
    ...new Set([
      ...seatsOfMonth.map((seat) => seat.subscriptionId),
      ...chargeTotals.filter((row) => matchesOnly(row.subscriptionId)).map((row) => row.subscriptionId),
      ...variances.filter((row) => matchesOnly(row.subscriptionId)).map((row) => row.subscriptionId),
    ]),
  ].sort();
}

function buildLineDetail(
  input: PeriodCostInput & {
    figure: { invoicedMinor: bigint; allocatedMinor: bigint; withoutCostCenterMinor: bigint } | undefined;
    variance: SubscriptionInvoiceVariance | undefined;
    today: BusinessDate;
  },
): SharedPoolReviewLine {
  const { fact, figure, variance } = input;
  const evaluated = evaluatePeriodCosts(input);
  const invoicedMinor = figure?.invoicedMinor ?? 0n;
  const allocatedMinor = figure?.allocatedMinor ?? 0n;
  const invoiceVarianceMinor = variance?.varianceMinor ?? 0n;
  const invoiceVarianceInReviewMinor = variance?.varianceInReviewMinor ?? 0n;
  const deviceLotPurchasesMinor = 0n;
  const replacementKeysMinor = 0n;

  return {
    subscriptionId: fact.subscriptionId,
    planId: fact.planId,
    responsibleItAdminEmployeeId: fact.responsibleItAdminEmployeeId,
    paidMinor: evaluated.paidMinor,
    invoicedMinor,
    allocatedMinor,
    withoutCostCenterMinor: figure?.withoutCostCenterMinor ?? 0n,
    idleCostMinor: evaluated.idleCostMinor,
    roleRightMinor: evaluated.roleRightMinor,
    emergencySeatMinor: evaluated.emergencySeatMinor,
    idleCostByLabel: evaluated.label.byLabel,
    invoiceVarianceMinor,
    invoiceVarianceInReviewMinor,
    deviceLotPurchasesMinor,
    replacementKeysMinor,
    unallocatedMinor: unallocatedMinorOf({
      idleCostMinor: evaluated.idleCostMinor,
      roleRightMinor: evaluated.roleRightMinor,
      emergencySeatMinor: evaluated.emergencySeatMinor,
      invoicedMinor,
      allocatedMinor,
      invoiceVarianceMinor,
      invoiceVarianceInReviewMinor,
      deviceLotPurchasesMinor,
      replacementKeysMinor,
    }),
    flags: evaluated.flags,
    ratioPercent: evaluated.label.ratioPercent,
    exceedsIdleRatioThreshold: evaluated.label.exceedsIdleRatioThreshold,
    ...vacancyOf(input),
  };
}

/**
 * Computes monthly per-subscription shared-pool lines and cumulative year-to-month shared-pool figures
 * from line seat ledgers, seat occupancy, catalog purchase periods, adjustment windows, locked prior-line targets, and pool invoice variances.
 */
@Injectable()
export class SharedPoolLineFactsService {
  constructor(
    private readonly poolRepo: SharedPoolLineRepo,
    private readonly periods: SubscriptionPeriodApi,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly seatLedger: SeatLedgerApi,
    private readonly lotCosts: LicenseLotCostService,
    private readonly catalog: CatalogApi,
  ) {}

  /** Shared-pool lines for `month`, sorted by subscription id, up to `limit`. */
  linesOfMonth(month: BusinessDate, only?: string, limit = 100, tx?: DbTx): Promise<SharedPoolLineDetail[]> {
    return this.reviewLinesOfMonth(month, only, limit, tx);
  }

  /** The same lines with the vacancy, the ends and the next point of adjustment the stock review reads. */
  async reviewLinesOfMonth(
    month: BusinessDate,
    only?: string,
    limit = 100,
    tx?: DbTx,
  ): Promise<SharedPoolReviewLine[]> {
    const { start, nextStart } = monthBoundsOf(month);
    const { candidateIds, seatsOfMonth, emergencySeatsByLine, variances } = await this.monthSources(month, only, tx);
    if (candidateIds.length === 0) return [];

    const eligible = await this.eligibleFacts(candidateIds, only, limit, tx);
    if (eligible.length === 0) return [];

    const eligibleIds = eligible.map((fact) => fact.subscriptionId);
    const monthEnd = addDays(nextStart, -1);
    const figures = await this.poolRepo.monthlyFigures(
      { from: start, until: nextStart, invoicedIds: eligibleIds, only },
      tx,
    );
    const windowsMap = await this.periods.adjustmentWindowsOf(eligibleIds, monthEnd, tx);
    const qNextMap = await this.licensing.getNextPeriodQuantities(eligibleIds, tx);
    const linesMap = await this.periods.linesOfSubscriptions(eligibleIds, tx);

    const { seatsMap, monthPrices, priorTargets, nextLineQNextMap } = await this.readLineLedgerAndTargets(
      eligible,
      linesMap,
      start,
      monthEnd,
      tx,
    );
    const seatsBySub = groupSeatsBySubscription(seatsOfMonth);
    const figureBySub = new Map(figures.map((row) => [row.subscriptionId, row]));
    const varianceBySub = new Map(variances.map((row) => [row.subscriptionId, row]));
    const today = await this.organizationReads.businessToday(new Date(), tx);

    return eligible.map((fact) =>
      buildLineDetail({
        fact,
        lines: linesMap.get(fact.subscriptionId) ?? [],
        month,
        seats: seatsBySub.get(fact.subscriptionId) ?? [],
        emergencySeatsByLine,
        figure: figureBySub.get(fact.subscriptionId),
        variance: varianceBySub.get(fact.subscriptionId),
        windows: windowsMap.get(fact.subscriptionId) ?? DEFAULT_WINDOWS,
        qNext: fact.nextPeriodPurchasedQuantity ?? qNextMap.get(fact.subscriptionId) ?? null,
        seatsMap,
        monthPrices,
        priorTargets,
        nextLineQNextMap,
        today,
      }),
    );
  }

  private async monthSources(month: BusinessDate, only: string | undefined, tx?: DbTx) {
    const { start, nextStart } = monthBoundsOf(month);
    const seatsOfMonth = await this.licensing.getSeatsOfMonth(month, tx, only);
    const emergencySeats = await this.catalog.emergencySeatIntervals(
      only === undefined ? 'ALL' : [only],
      start,
      nextStart,
      tx,
    );
    const emergencySeatsByLine = new Map<string, HeldSeatInterval[]>();
    for (const seat of emergencySeats) {
      const held = { heldFrom: seat.validFrom, heldUntil: seat.validUntil, emergencySeat: true as const };
      const line = emergencySeatsByLine.get(seat.subscriptionLineId);
      if (line) line.push(held);
      else emergencySeatsByLine.set(seat.subscriptionLineId, [held]);
    }
    const org = await this.organizationReads.getOrganization(tx);
    const chargeTotals = org
      ? await this.poolRepo.seatMonthTotalsBySubscriptionMonth(
          { organizationId: org.id, from: start, until: nextStart },
          tx,
        )
      : [];
    const variances = org ? await this.poolRepo.invoiceVariancesBySubscriptionMonth(org.id, month, tx) : [];
    const candidateIds = collectCandidateIds([...seatsOfMonth, ...emergencySeats], chargeTotals, variances, only);
    return { candidateIds, seatsOfMonth, emergencySeatsByLine, variances };
  }

  /** The purchase facts of the candidates that belong in the pool lines, by subscription id, up to `limit`. */
  private async eligibleFacts(
    candidateIds: readonly string[],
    only: string | undefined,
    limit: number,
    tx?: DbTx,
  ): Promise<SubscriptionPurchaseFacts[]> {
    const candidates = new Set(candidateIds);

    return (await this.periods.getPurchaseFacts(candidateIds, tx))
      .filter(
        (fact) =>
          candidates.has(fact.subscriptionId) &&
          isEligiblePoolPeriod({ ...fact, hasSeatOrRun: true }) &&
          (only === undefined || fact.subscriptionId === only),
      )
      .sort((a, b) => a.subscriptionId.localeCompare(b.subscriptionId))
      .slice(0, limit);
  }

  private async readLineLedgerAndTargets(
    eligible: readonly SubscriptionPurchaseFacts[],
    linesMap: ReadonlyMap<string, SubscriptionLineRecord[]>,
    monthStart: BusinessDate,
    monthEnd: BusinessDate,
    tx?: DbTx,
  ): Promise<{
    seatsMap: ReadonlyMap<string, ReadonlyMap<BusinessDate, number | null>>;
    monthPrices: ReadonlyMap<string, bigint>;
    priorTargets: PriorLineLockedTarget[];
    nextLineQNextMap: ReadonlyMap<string, number>;
  }> {
    const activeLines = eligible.flatMap((fact) =>
      (linesMap.get(fact.subscriptionId) ?? [])
        .filter((line) => line.closedReason !== 'REMOVED')
        .map((line) => ({ fact, line })),
    );
    if (activeLines.length === 0) {
      return { seatsMap: new Map(), monthPrices: new Map(), priorTargets: [], nextLineQNextMap: new Map() };
    }

    let minFrom = monthStart;
    const priorLineIds: string[] = [];
    for (const { fact, line } of activeLines) {
      if (fact.seatCounting !== 'MEMBERS' && line.renewedFromLineId !== null) {
        priorLineIds.push(line.renewedFromLineId);
        if (fact.startDate !== null && fact.startDate < minFrom && fact.startDate <= monthEnd) {
          minFrom = fact.startDate;
        }
      }
    }

    const lineIds = activeLines.map(({ line }) => line.id);
    const monthPrices = await this.seatLedger.pricesOfMonth(lineIds, monthStart, tx);
    const seatsMap = await this.seatLedger.seatsOnDays(lineIds, minFrom, monthEnd, tx);
    const nextLineQNextMap = await this.seatLedger.nextLineQuantities(lineIds, tx);
    const priorTargets =
      priorLineIds.length > 0 ? await this.licensing.getPriorLineTargets([...new Set(priorLineIds)], tx) : [];

    return { seatsMap, monthPrices, priorTargets, nextLineQNextMap };
  }

  /**
   * Cumulative shared-pool figures for ended months `1 .. throughMonth` of `year`.
   * When `only` is omitted, reads organization-wide invoice variances directly so variances in months with zero K2 seats are included.
   */
  async yearFigures(year: number, throughMonth = 12, only?: string, tx?: DbTx): Promise<YearSharedPoolFigures> {
    const todayStart = monthBoundsOf(await this.organizationReads.businessToday(new Date(), tx)).start;
    const endedMonths = this.endedMonthsInYear(year, throughMonth, todayStart);
    if (endedMonths.length === 0) return emptyYearFigures();

    let idleCostMinor = 0n;
    let roleRightMinor = 0n;
    let emergencySeatMinor = 0n;
    let onlyVarianceMinor = 0n;
    let onlyVarianceInReviewMinor = 0n;
    for (const month of endedMonths) {
      for (const line of await this.linesOfMonth(month, only, MAX_YEAR_SUBSCRIPTIONS, tx)) {
        idleCostMinor += line.idleCostMinor ?? 0n;
        roleRightMinor += line.roleRightMinor ?? 0n;
        emergencySeatMinor += line.emergencySeatMinor ?? 0n;
        onlyVarianceMinor += line.invoiceVarianceMinor;
        onlyVarianceInReviewMinor += line.invoiceVarianceInReviewMinor;
      }
    }
    if (only !== undefined) {
      return {
        ...emptyYearFigures(),
        idleCostMinor,
        roleRightMinor,
        emergencySeatMinor,
        invoiceVarianceMinor: onlyVarianceMinor,
        invoiceVarianceInReviewMinor: onlyVarianceInReviewMinor,
        unallocatedMinor:
          idleCostMinor + roleRightMinor + emergencySeatMinor + onlyVarianceMinor + onlyVarianceInReviewMinor,
      };
    }

    const org = await this.organizationReads.getOrganization(tx);
    const { nextStart } = monthBoundsOf(endedMonths[endedMonths.length - 1]);
    const totals = org
      ? await this.poolRepo.invoiceVariancesTotals(
          { organizationId: org.id, from: `${year}-01-01`, until: nextStart },
          tx,
        )
      : { varianceMinor: 0n, varianceInReviewMinor: 0n };
    const lotPool = org
      ? await this.lotCosts.poolTotalsInRange(org.id, `${year}-01-01`, nextStart, tx)
      : { lotIdleNetMinor: 0n, deviceLotPurchasesMinor: 0n, replacementKeysMinor: 0n };
    const totalIdleMinor = idleCostMinor + lotPool.lotIdleNetMinor;

    return {
      idleCostMinor: totalIdleMinor,
      roleRightMinor,
      emergencySeatMinor,
      invoiceVarianceMinor: totals.varianceMinor,
      invoiceVarianceInReviewMinor: totals.varianceInReviewMinor,
      deviceLotPurchasesMinor: lotPool.deviceLotPurchasesMinor,
      replacementKeysMinor: lotPool.replacementKeysMinor,
      unallocatedMinor:
        totalIdleMinor +
        roleRightMinor +
        emergencySeatMinor +
        totals.varianceMinor +
        totals.varianceInReviewMinor +
        lotPool.deviceLotPurchasesMinor +
        lotPool.replacementKeysMinor,
    };
  }

  private endedMonthsInYear(year: number, throughMonth: number, todayStart: BusinessDate): BusinessDate[] {
    const months: BusinessDate[] = [];
    for (let index = 1; index <= 12; index += 1) {
      const month = `${year}-${String(index).padStart(2, '0')}-01`;
      if (month >= todayStart || index > throughMonth) break;
      months.push(month);
    }

    return months;
  }
}

function emptyYearFigures(): YearSharedPoolFigures {
  return {
    idleCostMinor: 0n,
    roleRightMinor: 0n,
    emergencySeatMinor: 0n,
    invoiceVarianceMinor: 0n,
    invoiceVarianceInReviewMinor: 0n,
    deviceLotPurchasesMinor: 0n,
    replacementKeysMinor: 0n,
    unallocatedMinor: 0n,
  };
}
