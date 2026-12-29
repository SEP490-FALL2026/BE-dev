import type { BusinessDate } from '../../../core/business-date';
import { seatLastDay } from '../../../core/seat-month-cost';

/** A seat of a K2 pool subscription in force on `today`, mapped to its current Cost Center. */
export interface RunningUncommittedSeat {
  assignmentId: string;
  subscriptionId: string;
  /** The plan of the seat: the line of the period that serves this plan prices it. */
  planId: string;
  requestId: string | null;
  previousRequestId?: string | null;
  renewedEnd?: BusinessDate | null;
  source: 'BASELINE' | 'HANDOVER' | 'REQUEST' | 'RENEWAL_CARRY' | 'MACHINE_ACCOUNT_CONVERSION' | 'ROLE_RIGHT';
  costCenterId: string | null;
  heldFrom: BusinessDate;
  heldUntil: BusinessDate | null;
  /** The last day the right is expected to run (`expected_end_date`); null when it has none. A seat costs no month after it, in any year. */
  expectedEndOn?: BusinessDate | null;
}

/** The key of the period a seat is priced on: the subscription and the plan of the seat (a period with lines has a price for each plan). */
export const periodKeyOf = (subscriptionId: string, planId: string): string => `${subscriptionId}:${planId}`;

/** Active K2 subscription period start date and the monthly price of a seat of one plan on it. */
export interface RunningUncommittedPeriod {
  monthlyPriceMinor: bigint | null;
  startDate: BusinessDate | null;
}

/** Year commitment state and Cost Center of a request. */
export interface RunningUncommittedCommitment {
  state: 'HELD' | 'RELEASED' | 'EXPENSED';
  costCenterId: string;
}

/** What the approval of a request kept of the year after, in dong, and the Cost Center it counts in. */
export interface RunningUncommittedKept {
  costCenterId: string;
  amountMinor: bigint;
}

/** An active K1 seat without a Request (`K-A2`). */
export interface RunningUncommittedK1Seat {
  assignmentId: string;
  planId: string;
  costCenterId: string | null;
  heldFrom: BusinessDate;
  heldUntil: BusinessDate | null;
  /** The last day the right was given for (`expected_end_date`); null when it has none. */
  expectedEndOn?: BusinessDate | null;
  billingAnchorOn?: BusinessDate | null;
}

export interface RunningUncommittedFlag {
  code: 'NO_PRICE';
  planId: string;
  assignmentId: string;
}

export interface RunningUncommittedResult {
  totals: Map<string, bigint>;
  flagsByCostCenter: Map<string, RunningUncommittedFlag[]>;
}

export interface RunningUncommittedInput {
  year: number;
  today: BusinessDate;
  seats: readonly RunningUncommittedSeat[];
  /** The period each seat is priced on, by `periodKeyOf(subscriptionId, planId)`. */
  periodBySubscriptionPlan: ReadonlyMap<string, RunningUncommittedPeriod>;
  commitmentByRequest: ReadonlyMap<string, RunningUncommittedCommitment>;
  runMonthsBySubscription: ReadonlyMap<string, ReadonlySet<number>>;
  k1UnrequestedSeats?: readonly RunningUncommittedK1Seat[];
  k1ReferencePriceByPlan?: ReadonlyMap<string, bigint | null>;
  exceptRequestIds?: ReadonlySet<string>;
  /** What the approval of each seat's request kept of the year after for that seat, by assignment id, and the Cost Center it is kept in. Read only for the year after. */
  keptNextYearBySeat?: ReadonlyMap<string, RunningUncommittedKept>;
}

const EMPTY_MONTHS: ReadonlySet<number> = new Set();

const maxDate = (a: BusinessDate, b: BusinessDate): BusinessDate => (a >= b ? a : b);

/** True when a seat has no HELD commitment on the holder's current Cost Center for the year. */
function isUncommittedSeat(
  seat: RunningUncommittedSeat,
  commitmentByRequest: ReadonlyMap<string, RunningUncommittedCommitment>,
): boolean {
  if (seat.requestId === null) return true;
  const commitment =
    commitmentByRequest.get(seat.requestId) ??
    (seat.previousRequestId ? commitmentByRequest.get(seat.previousRequestId) : undefined);
  if (!commitment) return true;

  return commitment.state !== 'HELD' || commitment.costCenterId !== seat.costCenterId;
}

/**
 * Counts calendar months in `year` from when the seat starts being held in `year` (on its period)
 * up to the month of its last held day (`lastHeldDay`, or month 12 when open) that lack a `seat_month_runs` row.
 */
function seatMonthsLeft(
  year: number,
  seat: RunningUncommittedSeat,
  lastHeldDay: BusinessDate | null,
  periodStartDate: BusinessDate | null,
  runMonths: ReadonlySet<number>,
): number {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const effectiveStart = maxDate(seat.heldFrom, maxDate(periodStartDate ?? seat.heldFrom, yearStart));
  if (effectiveStart > yearEnd) return 0;

  const lastDay = lastHeldDay ?? yearEnd;
  if (lastDay < effectiveStart) return 0;

  const clampedEnd = lastDay > yearEnd ? yearEnd : lastDay;
  const fromMonth = Number(effectiveStart.slice(5, 7));
  const toMonth = Number(clampedEnd.slice(5, 7));

  let monthsLeft = 0;
  for (let month = fromMonth; month <= toMonth; month += 1) {
    if (!runMonths.has(month)) monthsLeft += 1;
  }

  return monthsLeft;
}

const isInForceOn = (seat: { heldFrom: BusinessDate; heldUntil: BusinessDate | null }, today: BusinessDate): boolean =>
  seat.heldFrom <= today && (seat.heldUntil === null || today < seat.heldUntil);

const isNextYear = (input: RunningUncommittedInput): boolean => input.year === Number(input.today.slice(0, 4)) + 1;

/**
 * The last day a seat holds, in any year (Owner D-10/F7 "tới ngày cuối của seat"): the earlier of the day before its period closes (`heldUntil - 1`) and
 * the last day its right was given (`expected_end_date`), so a seat past its expected end whose commitment is spent costs no month after it, this year or the
 * next. Null when the seat has no end.
 */
function lastHeldDayOf(seat: RunningUncommittedSeat): BusinessDate | null {
  return seatLastDay({ heldUntil: seat.heldUntil, expectedEndOn: seat.expectedEndOn ?? null });
}

/** A seat that is in force today, has a Cost Center, and is not priced separately by the caller. */
function isEligibleSeat(
  seat: RunningUncommittedSeat,
  input: RunningUncommittedInput,
): seat is RunningUncommittedSeat & { costCenterId: string } {
  return (
    seat.costCenterId !== null &&
    isInForceOn(seat, input.today) &&
    (seat.requestId === null || !input.exceptRequestIds?.has(seat.requestId))
  );
}

function seatUncommittedCost(seat: RunningUncommittedSeat, input: RunningUncommittedInput, covered: boolean): bigint {
  const period = input.periodBySubscriptionPlan.get(periodKeyOf(seat.subscriptionId, seat.planId));
  if (!period || period.monthlyPriceMinor === null || period.monthlyPriceMinor <= 0n) return 0n;

  const runMonths = input.runMonthsBySubscription.get(seat.subscriptionId) ?? EMPTY_MONTHS;
  const monthsLeft = covered
    ? remainingBaselineBoundaryMonth(seat, input.year, period.startDate, runMonths)
    : seatMonthsLeft(input.year, seat, lastHeldDayOf(seat), period.startDate, runMonths);
  return monthsLeft > 0 ? period.monthlyPriceMinor * BigInt(monthsLeft) : 0n;
}

/** A baseline seat covered by a renewal still has one unpaid boundary month until the seat-month run charges it. */
function remainingBaselineBoundaryMonth(
  seat: RunningUncommittedSeat,
  year: number,
  periodStart: BusinessDate | null,
  runMonths: ReadonlySet<number>,
): number {
  const { requestId, previousRequestId, renewedEnd } = seat;
  if (requestId === null || previousRequestId || !renewedEnd || renewedEnd.endsWith('-01')) return 0;
  if (Number(renewedEnd.slice(0, 4)) !== year || (periodStart !== null && periodStart > renewedEnd)) return 0;

  return runMonths.has(Number(renewedEnd.slice(5, 7))) ? 0 : 1;
}

/**
 * True when the request of the seat holds a HELD commitment for the year, in whatever Cost Center. What the approval kept of the year after is added to the Cost
 * Center of the request, so the commitment that stands for it is that of the request and not of the Cost Center the holder is in now.
 */
function isHeldForRequest(seat: RunningUncommittedSeat, input: RunningUncommittedInput): boolean {
  return seat.requestId !== null && input.commitmentByRequest.get(seat.requestId)?.state === 'HELD';
}

/** What the approval of the request of a seat kept of the year after for that seat, when the seat is on a period that counts; only asked for the year after. */
function keptOfSeat(seat: RunningUncommittedSeat, input: RunningUncommittedInput): RunningUncommittedKept | undefined {
  if (!isNextYear(input) || seat.requestId === null) return undefined;
  if (!input.periodBySubscriptionPlan.has(periodKeyOf(seat.subscriptionId, seat.planId))) return undefined;

  return input.keptNextYearBySeat?.get(seat.assignmentId);
}

/**
 * Adds the cost of the seats in force. The year after, a seat a request asked for holds what the approval kept of it, the number the pass of 01/01 commits
 * for that seat (`QĐ-104a`: a person of a group has their own share, a seat that ends before 01/01 holds nothing); a seat with no such number, and every
 * seat of this year, is priced by its months up to its last day.
 */
function accumulateSeats(input: RunningUncommittedInput, totals: Map<string, bigint>): void {
  for (const seat of input.seats) {
    if (!isEligibleSeat(seat, input)) continue;
    const covered = !isUncommittedSeat(seat, input.commitmentByRequest);
    const kept = covered ? undefined : keptOfSeat(seat, input);
    if (kept !== undefined) {
      if (isHeldForRequest(seat, input)) continue;
      if (kept.amountMinor > 0n)
        totals.set(kept.costCenterId, (totals.get(kept.costCenterId) ?? 0n) + kept.amountMinor);
      continue;
    }
    const cost = seatUncommittedCost(seat, input, covered);
    if (cost > 0n) totals.set(seat.costCenterId, (totals.get(seat.costCenterId) ?? 0n) + cost);
  }
}

/**
 * Computes running uncommitted K2 pool and unrequested K1 cost per Cost Center for `year` on `today` with `NO_PRICE` flags.
 * Applies to the current fiscal year and next year (`Y+1`); past years and further future years return empty totals.
 */
export function runningUncommittedWithFlagsByCostCenter(input: RunningUncommittedInput): RunningUncommittedResult {
  const totals = new Map<string, bigint>();
  const flagsByCostCenter = new Map<string, RunningUncommittedFlag[]>();
  const todayYear = Number(input.today.slice(0, 4));
  if (input.year !== todayYear && input.year !== todayYear + 1) return { totals, flagsByCostCenter };

  accumulateSeats(input, totals);
  accumulateK1Unrequested(input, totals, flagsByCostCenter);

  return { totals, flagsByCostCenter };
}

/**
 * Computes running uncommitted cost per Cost Center for `year` on `today`.
 */
export function runningUncommittedByCostCenter(input: RunningUncommittedInput): Map<string, bigint> {
  return runningUncommittedWithFlagsByCostCenter(input).totals;
}

function k1MonthsLeftInYear(
  seat: RunningUncommittedK1Seat,
  today: BusinessDate,
  minMonthDay: BusinessDate,
  yearEnd: BusinessDate,
): number {
  if (seat.heldFrom > today || (seat.heldUntil !== null && today >= seat.heldUntil)) return 0;
  const effectiveStart = maxDate(seat.heldFrom, minMonthDay);
  if (effectiveStart > yearEnd) return 0;
  const lastHeldDay = seatLastDay({ heldUntil: seat.heldUntil, expectedEndOn: seat.expectedEndOn ?? null }) ?? yearEnd;
  if (lastHeldDay < effectiveStart) return 0;
  const clampedEnd = lastHeldDay > yearEnd ? yearEnd : lastHeldDay;
  const months = Number(clampedEnd.slice(5, 7)) - Number(effectiveStart.slice(5, 7)) + 1;

  return months > 0 ? months : 0;
}

function accumulateK1Unrequested(
  input: RunningUncommittedInput,
  totals: Map<string, bigint>,
  flagsByCostCenter: Map<string, RunningUncommittedFlag[]>,
): void {
  const priceMap = input.k1ReferencePriceByPlan ?? new Map<string, bigint | null>();
  const todayYear = Number(input.today.slice(0, 4));
  const yearStart: BusinessDate = `${input.year}-01-01`;
  const yearEnd: BusinessDate = `${input.year}-12-31`;
  const minMonthDay = input.year === todayYear ? maxDate(yearStart, `${input.today.slice(0, 7)}-01`) : yearStart;

  for (const seat of input.k1UnrequestedSeats ?? []) {
    if (seat.costCenterId === null) continue;
    const months = k1MonthsLeftInYear(seat, input.today, minMonthDay, yearEnd);
    if (months === 0) continue;

    const refPrice = priceMap.get(seat.planId) ?? null;
    if (refPrice === null || refPrice <= 0n) {
      const list = flagsByCostCenter.get(seat.costCenterId) ?? [];
      list.push({ code: 'NO_PRICE', planId: seat.planId, assignmentId: seat.assignmentId });
      flagsByCostCenter.set(seat.costCenterId, list);
      continue;
    }

    totals.set(seat.costCenterId, (totals.get(seat.costCenterId) ?? 0n) + refPrice * BigInt(months));
  }
}
