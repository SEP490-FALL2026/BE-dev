import { addDays, monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { roundHalfAway } from '../../../core/seat-month-cost';
import { calendarMonthsIn } from '../../../core/term-limit';

export type PoolLineFlag = 'NO_PRICE' | 'NO_QUANTITY';

export interface PoolPeriodSpec {
  subscriptionId: string;
  purchasedQuantity: number | null;
  monthlyPriceMinor: bigint | null;
  startDate: BusinessDate | null;
  endExclusive: BusinessDate | null;
  /** Optional per-day seat counts from the line ledger; falls back to `purchasedQuantity` when absent. */
  dailySeats?: ReadonlyMap<BusinessDate, number | null>;
}

export interface HeldSeatInterval {
  heldFrom: BusinessDate;
  heldUntil: BusinessDate | null;
  roleRight?: true;
  emergencySeat?: true;
}

export interface PoolPeriodMonthCost {
  paidMinor: bigint | null;
  idleCostMinor: bigint | null;
  roleRightMinor: bigint | null;
  emergencySeatMinor: bigint | null;
  paidSeatDays: bigint;
  heldSeatDays: bigint;
  roleRightSeatDays: bigint;
  emergencySeatSeatDays: bigint;
  idleSeatDays: bigint;
  daysInMonth: number;
  daysPaid: number;
  flags: PoolLineFlag[];
}

const DAY_MS = 86_400_000;

/** Whole calendar days between `from` (inclusive) and `to` (exclusive), clamped at 0. */
export function calendarDays(from: BusinessDate, to: BusinessDate): number {
  if (to <= from) return 0;

  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * Days in `month` during which the purchase period `[startDate, endExclusive)` was paid.
 * Unbounded ends fall to the month boundaries. Pure.
 */
export function daysPaidOf(
  startDate: BusinessDate | null,
  endExclusive: BusinessDate | null,
  month: BusinessDate,
): number {
  const { start, nextStart } = monthBoundsOf(month);
  const from = startDate !== null && startDate > start ? startDate : start;
  const until = endExclusive !== null && endExclusive < nextStart ? endExclusive : nextStart;

  return calendarDays(from, until);
}

/**
 * Total seat-days held on a period within `month`, counting all active days regardless of whether the holder had a
 * department placement (: a held seat without a placement is still held, not idle). When a period window is
 * provided, clamps each seat interval to the paid period bounds so days outside the period never offset days inside it. Pure.
 */
export function heldSeatDaysOf(
  seats: readonly HeldSeatInterval[],
  month: BusinessDate,
  periodWindow?: { startDate: BusinessDate | null; endExclusive: BusinessDate | null },
): bigint {
  const { start, nextStart } = monthBoundsOf(month);
  const windowStart =
    periodWindow?.startDate != null && periodWindow.startDate > start ? periodWindow.startDate : start;
  const windowEnd =
    periodWindow?.endExclusive != null && periodWindow.endExclusive < nextStart ? periodWindow.endExclusive : nextStart;
  if (windowEnd <= windowStart) return 0n;

  let total = 0;
  for (const seat of seats) {
    const from = seat.heldFrom > windowStart ? seat.heldFrom : windowStart;
    const until = seat.heldUntil !== null && seat.heldUntil < windowEnd ? seat.heldUntil : windowEnd;
    total += calendarDays(from, until);
  }

  return BigInt(total);
}

/** Seats held on `day`: from `heldFrom` and before `heldUntil`. Pure. */
export function countHeldOnDay(seats: readonly HeldSeatInterval[], day: BusinessDate): number {
  let count = 0;
  for (const seat of seats) {
    if (seat.heldFrom <= day && (seat.heldUntil === null || day < seat.heldUntil)) {
      count += 1;
    }
  }

  return count;
}

/** One line of a subscription on the days of a month: what it bought each day, its vendor minimum, and the seats held on its plan. */
export interface VacancyLine {
  purchasedOn: (day: BusinessDate) => number | null;
  minimumSeats: number | null;
  held: readonly HeldSeatInterval[];
}

/** Days in a row up to the last day of the month with at least one seat free beyond the vendor minimum, over every line. `days` ascending. Pure. */
export function trailingVacantDays(days: readonly BusinessDate[], lines: readonly VacancyLine[]): number {
  let count = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i];
    let free = 0;
    for (const line of lines) {
      const bought = line.purchasedOn(day);
      if (bought === null) continue;
      free += Math.max(0, bought - Math.max(countHeldOnDay(line.held, day), line.minimumSeats ?? 0));
    }
    if (free < 1) break;
    count += 1;
  }

  return count;
}

/** Number of days in the calendar month containing `month`. */
export function daysInCalendarMonth(month: BusinessDate): number {
  const { start, nextStart } = monthBoundsOf(month);

  return calendarDays(start, nextStart);
}

/**
 * Days of `month` enumerated in ascending `YYYY-MM-DD` order within `[from, until)`.
 */
export function activeMonthDates(
  month: BusinessDate,
  startDate: BusinessDate | null,
  endExclusive: BusinessDate | null,
): BusinessDate[] {
  const { start, nextStart } = monthBoundsOf(month);
  const from = startDate !== null && startDate > start ? startDate : start;
  const until = endExclusive !== null && endExclusive < nextStart ? endExclusive : nextStart;
  const count = calendarDays(from, until);
  const dates: BusinessDate[] = [];

  for (let offset = 0; offset < count; offset += 1) {
    dates.push(addDays(from, offset));
  }

  return dates;
}

function resolvePaidSeatDays(
  period: PoolPeriodSpec,
  activeDates: readonly BusinessDate[],
): { paidSeatDays: bigint; missingQuantity: boolean } {
  if (activeDates.length === 0) {
    return { paidSeatDays: 0n, missingQuantity: period.purchasedQuantity === null && period.dailySeats === undefined };
  }
  let paidSeatDays = 0n;
  for (const day of activeDates) {
    const qty = period.dailySeats ? (period.dailySeats.get(day) ?? period.purchasedQuantity) : period.purchasedQuantity;
    if (qty === null) return { paidSeatDays: 0n, missingQuantity: true };
    paidSeatDays += BigInt(qty);
  }

  return { paidSeatDays, missingQuantity: false };
}

/**
 * Paid seat cost, held seat-days, idle seat cost and data-quality flags for one pool period or line in one month.
 * Uses round-half-away-from-zero (`roundHalfAway`) and clamps negative idle seat-days at `0n`. Pure.
 */
export function poolPeriodMonthCost(
  period: PoolPeriodSpec,
  seats: readonly HeldSeatInterval[],
  month: BusinessDate,
): PoolPeriodMonthCost {
  const daysInMonth = daysInCalendarMonth(month);
  const activeDates = activeMonthDates(month, period.startDate, period.endExclusive);
  const daysPaid = activeDates.length;
  const heldSeatDays = heldSeatDaysOf(seats, month, period);
  const roleRightSeatDays = heldSeatDaysOf(
    seats.filter((seat) => seat.roleRight),
    month,
    period,
  );
  const { paidSeatDays, missingQuantity } = resolvePaidSeatDays(period, activeDates);
  const idleSeatDays = paidSeatDays > heldSeatDays ? paidSeatDays - heldSeatDays : 0n;
  const ordinaryHeld = heldSeatDaysOf(
    seats.filter((seat) => !seat.emergencySeat),
    month,
    period,
  );
  const idleBase = paidSeatDays > ordinaryHeld ? paidSeatDays - ordinaryHeld : 0n;
  const emergencySeatSeatDays = idleBase - idleSeatDays;
  const flags: PoolLineFlag[] = [];
  if (period.monthlyPriceMinor === null) flags.push('NO_PRICE');
  if (missingQuantity) flags.push('NO_QUANTITY');

  if (flags.length > 0) {
    return {
      paidMinor: null,
      idleCostMinor: null,
      roleRightMinor: null,
      emergencySeatMinor: null,
      paidSeatDays: 0n,
      heldSeatDays,
      roleRightSeatDays,
      emergencySeatSeatDays,
      idleSeatDays: 0n,
      daysInMonth,
      daysPaid,
      flags,
    };
  }

  const monthly = period.monthlyPriceMinor as bigint;
  const idleCostMinor = roundHalfAway(idleSeatDays * monthly, BigInt(daysInMonth));

  return {
    paidMinor: roundHalfAway(paidSeatDays * monthly, BigInt(daysInMonth)),
    idleCostMinor,
    roleRightMinor: roundHalfAway(roleRightSeatDays * monthly, BigInt(daysInMonth)),
    emergencySeatMinor: roundHalfAway(idleBase * monthly, BigInt(daysInMonth)) - idleCostMinor,
    paidSeatDays,
    heldSeatDays,
    roleRightSeatDays,
    emergencySeatSeatDays,
    idleSeatDays,
    daysInMonth,
    daysPaid,
    flags,
  };
}

/** Whether a subscription record belongs in the shared-pool lines of a month (`K2` `TERM` active with seats or runs). */
export function isEligiblePoolPeriod(record: {
  status: 'DRAFT' | 'ACTIVE';
  kind: 'TERM' | 'PERPETUAL';
  provisioningType: 'K1' | 'K2' | 'K3' | 'K4' | 'K5';
  hasSeatOrRun: boolean;
}): boolean {
  return (
    record.status === 'ACTIVE' && record.kind === 'TERM' && record.provisioningType === 'K2' && record.hasSeatOrRun
  );
}

export function unplacedOfSeat(input: {
  heldDays: number;
  chargedDays: number;
  monthlyMinor: bigint | null;
  daysInMonth: number;
}): { minor: bigint; mismatch: boolean } {
  const remaining = input.heldDays - input.chargedDays;
  const mismatch = remaining < 0;
  if (remaining <= 0 || input.monthlyMinor === null) return { minor: 0n, mismatch };

  return { minor: roundHalfAway(BigInt(remaining) * input.monthlyMinor, BigInt(input.daysInMonth)), mismatch };
}

/**
 * Net shared-pool `unallocated` line of one subscription-month: idle seat cost (0n when price or quantity is missing)
 * plus invoice variances, device-lot purchases and replacement keys. Pure.
 */
export function unallocatedMinorOf(input: {
  idleCostMinor: bigint | null;
  roleRightMinor: bigint | null;
  emergencySeatMinor?: bigint | null;
  unplacedMinor?: bigint;
  invoicedMinor?: bigint;
  allocatedMinor?: bigint;
  invoiceVarianceMinor?: bigint;
  invoiceVarianceInReviewMinor?: bigint;
  deviceLotPurchasesMinor?: bigint;
  replacementKeysMinor?: bigint;
}): bigint {
  return (
    (input.idleCostMinor ?? 0n) +
    (input.roleRightMinor ?? 0n) +
    (input.emergencySeatMinor ?? 0n) +
    (input.unplacedMinor ?? 0n) +
    (input.invoiceVarianceMinor ?? 0n) +
    (input.invoiceVarianceInReviewMinor ?? 0n) +
    (input.deviceLotPurchasesMinor ?? 0n) +
    (input.replacementKeysMinor ?? 0n)
  );
}

/** Whether cumulative shared-pool spend exceeds the configured reserve strictly (`>`). Null when no reserve is set. */
export function isPoolOverReserve(totalMinor: bigint, reserveMinor: bigint | null): boolean | null {
  return reserveMinor === null ? null : totalMinor > reserveMinor;
}

export function roleRightForecastMinor(input: {
  monthlyMinor: bigint | null;
  lastDay: BusinessDate | null;
  today: BusinessDate;
  year: number;
}): bigint {
  if (input.monthlyMinor === null || fiscalYearOf(input.today) !== input.year) return 0n;
  const start = monthBoundsOf(input.today).start;
  return input.monthlyMinor * BigInt(calendarMonthsIn({ start, lastHeldOn: input.lastDay, year: input.year }));
}
export function runningMonthEstimateMinor(
  lines: readonly { bought: number; heldByDepartments: number; monthlyMinor: bigint | null }[],
): bigint {
  return lines.reduce(
    (total, line) => total + BigInt(Math.max(0, line.bought - line.heldByDepartments)) * (line.monthlyMinor ?? 0n),
    0n,
  );
}
