import { addDays, type BusinessDate } from '../../../core/business-date';
import type { SubscriptionLineRecord } from '../../catalog/public/seat-ledger.api';
import type { PoolAdjustmentWindows, SubscriptionPurchaseFacts } from '../../catalog/public/subscription-period.types';
import { adjustmentPointOf } from '../../catalog/public/subscription-obligation.policy';
import type { PriorLineLockedTarget, SeatOfMonth } from '../../licensing/public/licensing-seat-month.types';
import { lineMonthPrice } from './line-month-price.policy';
import {
  aggregateIdleClassifications,
  classifyIdleSeatCosts,
  resolveLineMissedSeats,
} from './shared-pool-line-label.policy';
import {
  activeMonthDates,
  countHeldOnDay,
  poolPeriodMonthCost,
  trailingVacantDays,
  unplacedOfSeat,
  type HeldSeatInterval,
  type PoolLineFlag,
  type PoolPeriodSpec,
  type VacancyLine,
} from './shared-pool-line.policy';

export function unplacedForPeriod(input: {
  seats: readonly SeatOfMonth[];
  month: BusinessDate;
  daysInMonth: number;
  allocations: ReadonlyMap<string, { days: number; price: bigint | null }>;
  prices: ReadonlyMap<string, bigint>;
  fallbackPrice: bigint | null;
}) {
  let minor = 0n;
  let mismatch = false;
  for (const seat of input.seats) {
    if (seat.roleRight || seat.kind === 'SERVICE') continue;
    const allocation = input.allocations.get(seat.assignmentId);
    const cost = unplacedOfSeat({
      heldDays: activeMonthDates(input.month, seat.heldFrom, seat.heldUntil).length,
      chargedDays: allocation?.days ?? 0,
      monthlyMinor: allocation?.price ?? input.prices.get(seat.planId) ?? input.fallbackPrice,
      daysInMonth: input.daysInMonth,
    });
    minor += cost.minor;
    mismatch ||= cost.mismatch;
  }

  return { minor, mismatch };
}

function lineEndExclusiveOf(fact: SubscriptionPurchaseFacts, line: SubscriptionLineRecord): BusinessDate | null {
  if (line.closedOn === null) return fact.endExclusive;
  const lineEnd = addDays(line.closedOn, 1);

  return fact.endExclusive === null || lineEnd < fact.endExclusive ? lineEnd : fact.endExclusive;
}

export type PeriodCostInput = {
  fact: SubscriptionPurchaseFacts;
  lines: readonly SubscriptionLineRecord[];
  month: BusinessDate;
  seats: readonly SeatOfMonth[];
  emergencySeatsByLine: ReadonlyMap<string, readonly HeldSeatInterval[]>;
  windows: PoolAdjustmentWindows;
  qNext: number | null;
  seatsMap: ReadonlyMap<string, ReadonlyMap<BusinessDate, number | null>>;
  monthPrices: ReadonlyMap<string, bigint>;
  priorTargets: readonly PriorLineLockedTarget[];
  nextLineQNextMap: ReadonlyMap<string, number>;
};

function resolveLineQNext(input: PeriodCostInput, line: SubscriptionLineRecord, singleLine: boolean): number | null {
  const byLine = input.nextLineQNextMap.get(line.id);
  if (byLine !== undefined) return byLine;
  if (input.qNext === 0) return 0;
  if (singleLine) return input.qNext;
  const hasRenewedSibling = input.lines.some(
    (sibling) => sibling.closedReason !== 'REMOVED' && input.nextLineQNextMap.has(sibling.id),
  );

  return hasRenewedSibling ? 0 : null;
}

function effectiveMinimumOf(input: PeriodCostInput, line: SubscriptionLineRecord, singleLine: boolean): number | null {
  return line.minimumSeats ?? (singleLine ? input.fact.vendorMinimumSeats : null);
}

function heldForLine(input: PeriodCostInput, line: SubscriptionLineRecord): HeldSeatInterval[] {
  return [
    ...input.seats.filter((seat) => seat.planId === line.planId),
    ...(input.emergencySeatsByLine.get(line.id) ?? []),
  ];
}

function vacancyLineOf(
  period: PoolPeriodSpec,
  minimumSeats: number | null,
  held: readonly HeldSeatInterval[],
): VacancyLine {
  return {
    purchasedOn: (day) =>
      (period.startDate !== null && day < period.startDate) ||
      (period.endExclusive !== null && day >= period.endExclusive)
        ? null
        : (period.dailySeats?.get(day) ?? period.purchasedQuantity),
    minimumSeats,
    held,
  };
}

export function vacancyOf(input: PeriodCostInput & { today: BusinessDate }) {
  const activeLines = input.lines.filter((line) => line.closedReason !== 'REMOVED');
  const lines =
    activeLines.length === 0
      ? [vacancyLineOf(input.fact, input.fact.vendorMinimumSeats, input.seats)]
      : activeLines.map((line) =>
          vacancyLineOf(
            {
              ...input.fact,
              endExclusive: lineEndExclusiveOf(input.fact, line),
              dailySeats: input.seatsMap.get(line.id),
            },
            effectiveMinimumOf(input, line, activeLines.length === 1),
            heldForLine(input, line),
          ),
        );
  const days = activeMonthDates(input.month, null, null);
  const lastDay = days[days.length - 1];
  const minimums = lines.flatMap((line) => (line.minimumSeats === null ? [] : [line.minimumSeats]));

  return {
    vacantSeatsAtMonthEnd: lines.reduce(
      (sum, line) => sum + Math.max(0, (line.purchasedOn(lastDay) ?? 0) - countHeldOnDay(line.held, lastDay)),
      0,
    ),
    trailingVacantDays: trailingVacantDays(days, lines),
    nextAdjustmentOn: adjustmentPointOf(input.fact, input.today, input.windows)?.deadline ?? null,
    vendorMinimumSeats: minimums.length === 0 ? null : minimums.reduce((sum, seats) => sum + seats, 0),
    endedSeats: input.seats.flatMap((seat) =>
      seat.heldUntil !== null && seat.heldUntil <= lastDay
        ? [{ assignmentId: seat.assignmentId, endedOn: seat.heldUntil }]
        : [],
    ),
  };
}

function evaluateSingleLine(input: PeriodCostInput, line: SubscriptionLineRecord, singleLine: boolean) {
  const dailySeats = input.seatsMap.get(line.id);
  const linePeriod: PoolPeriodSpec = {
    subscriptionId: input.fact.subscriptionId,
    purchasedQuantity: input.fact.purchasedQuantity,
    monthlyPriceMinor: lineMonthPrice(line, input.monthPrices),
    startDate: input.fact.startDate,
    endExclusive: lineEndExclusiveOf(input.fact, line),
    dailySeats,
  };
  const lineSeats = heldForLine(input, line);
  const cost = poolPeriodMonthCost(linePeriod, lineSeats, input.month);
  const seatsAtStart =
    input.fact.startDate !== null ? (dailySeats?.get(input.fact.startDate) ?? input.fact.purchasedQuantity) : null;
  const missedSeats = resolveLineMissedSeats({
    seatCounting: input.fact.seatCounting ?? 'FIXED',
    seatsAtPeriodStart: seatsAtStart,
    priorLineId: line.renewedFromLineId,
    periodStartDate: input.fact.startDate,
    priorTargets: input.priorTargets,
  });
  const label = classifyIdleSeatCosts(
    {
      ...input.fact,
      ...linePeriod,
      vendorMinimumSeats: effectiveMinimumOf(input, line, singleLine),
      qNext: resolveLineQNext(input, line, singleLine),
      windows: input.windows,
      missedSeats,
    },
    lineSeats,
    input.month,
  );

  return { cost, label };
}

export function evaluatePeriodCosts(input: PeriodCostInput) {
  const activeLines = input.lines.filter((line) => line.closedReason !== 'REMOVED');
  if (activeLines.length === 0) {
    const cost = poolPeriodMonthCost(input.fact, input.seats, input.month);
    const label = classifyIdleSeatCosts(
      { ...input.fact, qNext: input.qNext, windows: input.windows },
      input.seats,
      input.month,
    );

    return {
      paidMinor: cost.paidMinor,
      idleCostMinor: cost.idleCostMinor,
      roleRightMinor: cost.roleRightMinor,
      emergencySeatMinor: cost.emergencySeatMinor,
      flags: cost.flags,
      label,
    };
  }

  const results = activeLines.map((line) => evaluateSingleLine(input, line, activeLines.length === 1));
  const flagSet = new Set<PoolLineFlag>(results.flatMap((r) => r.cost.flags));
  const paidValues = results.map((r) => r.cost.paidMinor);
  const idleValues = results.map((r) => r.cost.idleCostMinor);
  const roleRightValues = results.map((r) => r.cost.roleRightMinor);
  const emergencyValues = results.map((r) => r.cost.emergencySeatMinor);

  return {
    paidMinor: paidValues.some((v) => v === null) ? null : paidValues.reduce<bigint>((s, v) => s + (v ?? 0n), 0n),
    idleCostMinor: idleValues.some((v) => v === null) ? null : idleValues.reduce<bigint>((s, v) => s + (v ?? 0n), 0n),
    roleRightMinor: roleRightValues.some((v) => v === null)
      ? null
      : roleRightValues.reduce<bigint>((s, v) => s + (v ?? 0n), 0n),
    emergencySeatMinor: emergencyValues.some((v) => v === null)
      ? null
      : emergencyValues.reduce<bigint>((s, v) => s + (v ?? 0n), 0n),
    flags: [...flagSet],
    label: aggregateIdleClassifications(results.map((r) => r.label)),
  };
}
