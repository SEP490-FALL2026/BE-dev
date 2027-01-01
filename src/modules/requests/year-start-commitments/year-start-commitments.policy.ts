import { addDays, monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import { addMonths } from '../../../core/fiscal-year';
import { DONG, MAX_AMOUNT_MINOR, type Money } from '../../../core/money/money';
import { roundHalfAway, seatLastDay } from '../../../core/seat-month-cost';
import type { BillingCycleCode } from '../access-request/access-request.types';
import { monthlyPriceOf, requestAmountOf } from '../access-request/pricing.policy';
import { settledSeatMonthsOf } from '../late-grant/settled-next-year.policy';
import type { NewSeatHold, SettledYearStartSeat } from '../late-grant/settled-next-year.types';

/**
 * What the commitment made on 01/01 holds (`FR-5.8`(6), `BR-MF1-09`, `QĐ-109a`, `QĐ-111ak`), as pure decisions. A request whose right goes on
 * into the new year, or that was approved as spend and not yet granted, holds one commitment for that year: for each seat it stands for that
 * still stands after 31/12, what its approval kept of the year after (a request for months of use), or twelve months of the approval price
 * (a right with no end; only a seat with no saved amount falls back to the price of a month on 01/01). Nothing is judged against the budget; the commitment is made, and waits for a budget when the year has none yet. A right that is not a request's (a seat of the
 * baseline, a seat of a role) has no commitment (`QĐ-109a`).
 */

/** The states of a request that can still be running or waiting to be granted on 01/01: the grant was approved as spend and not ended. */
export const YEAR_START_REQUEST_STATES = ['AWAITING_EXECUTION', 'EXECUTING', 'COMPLETED'] as const;

export function hasSeatTerm(termMonths: number | null | undefined, expectedEndDate: BusinessDate | null): boolean {
  return termMonths != null || expectedEndDate !== null;
}

/** The kinds of provisioning that cost the company every month a seat is held; a one-time key (`K4`) or free software never does. */
export const YEAR_START_PLAN_KINDS: readonly string[] = ['K1', 'K2'];

/**
 * When a seat is expected to end: the day the request names, and the day the period of the seat closes (exclusive, `valid_until`); and the
 * department that bears its cost now (the owning department of the record of the seat that runs, null when the record names none or the seat
 * is not granted yet: the department of the request then).
 */
export interface YearStartSeat {
  beneficiaryEmployeeId?: string | null;
  settled?: SettledYearStartSeat;
  expectedEndDate: BusinessDate | null;
  validUntil: BusinessDate | null;
  departmentId: string | null;
  /** The request asked for months of use (`QĐ-111i`): the seat is not a right with no end, even while it has no end day yet. */
  termLimited: boolean;
  countsFrom?: BusinessDate | null;
  /** Start of the K1 seat's rolling billing months, for seats with no saved amount. */
  rollingMonthAnchor?: BusinessDate;
  /** What the approval kept of this seat for the year that begins (`QĐ-111k`, M-13): null when it kept nothing (a request of an older release). */
  savedMinor: bigint | null;
  /**
   * The price of a seat the approval worked the kept number out at, in dong (the unit price, monthly price, and billing cycle the request carries): a seat that
   * closes before its term is counted at this price, never at the price of 01/01 (`QĐ-111ak`). Null when the request does not carry one.
   */
  approvalPrice: Pick<YearStartPrice, 'unitPrice' | 'monthlyPriceMinor' | 'billingCycle'> | null;
}

/** What a plan is bought at, as the catalog says it. */
export interface YearStartPrice {
  kind: 'RECURRING' | 'ONE_TIME';
  unitPrice: Money;
  monthlyPriceMinor?: bigint | null;
  billingCycle: BillingCycleCode | null;
}

export type YearStartSkipReason =
  /** The plan has no usable recurring price, or its price is left in another currency than dong: nothing is guessed or converted (`QĐ-84e`, `QĐ-111an`). */
  | 'NO_PRICE'
  /** Nothing of the request is left to commit on 01/01: every seat is over, or none was ever made. */
  | 'NO_SEAT'
  /** The department that bears the cost has no Cost Center in use. */
  | 'NO_COST_CENTER'
  /** The amount is more than a money value may hold. */
  | 'AMOUNT_TOO_LARGE';

export type YearStartAmount =
  | { status: 'PRICED'; amountMinor: bigint; seatMonthlyMinor: bigint; currency: string }
  | { status: 'SKIPPED'; reason: Extract<YearStartSkipReason, 'NO_PRICE' | 'NO_SEAT' | 'AMOUNT_TOO_LARGE'> };

/**
 * Whether a plan has a price to commit: a recurring one in dong. Every price is in dong (`QĐ-111an`) and nothing is converted, so a price an
 * older release left in another currency holds nothing.
 */
function isRecurringPriceInDong(price: YearStartPrice | null): price is YearStartPrice {
  return price !== null && price.kind === 'RECURRING' && price.unitPrice.currency === DONG;
}

/** The last day a seat is counted: the earlier of the expected end and the day before its period closes; null when it has no end (`seatLastDay`, the one definition). */
export function lastDayOfSeat(seat: YearStartSeat): BusinessDate | null {
  return seatLastDay({ heldUntil: seat.validUntil, expectedEndOn: seat.expectedEndDate });
}

/** Whether the seat still costs something on 01/01 of the year: one that ended on or before 31/12 does not (`BR-MF1-09e`). */
export function seatCountsOn(seat: YearStartSeat, yearStart: BusinessDate): boolean {
  const last = lastDayOfSeat(seat);
  const from = seat.countsFrom && seat.countsFrom > yearStart ? seat.countsFrom : yearStart;

  return from.slice(0, 4) === yearStart.slice(0, 4) && (last === null || last >= from);
}

/** Reconstructs a finite K2 renewal's first charged day from its persisted pricing. */
export function firstChargedDayOf(
  candidate: {
    expectedEndDate: BusinessDate | null;
    amountMonths?: number | null;
    nextYearAmountMinor: bigint | null;
    monthlyPriceMinor?: bigint | null;
  },
  previousEnd: BusinessDate,
): BusinessDate | null {
  const { expectedEndDate, amountMonths, nextYearAmountMinor, monthlyPriceMinor } = candidate;
  if (expectedEndDate === null || amountMonths == null || monthlyPriceMinor == null || monthlyPriceMinor <= 0n) {
    return null;
  }
  const totalMonths = amountMonths + Number((nextYearAmountMinor ?? 0n) / monthlyPriceMinor);
  if (totalMonths === 0) return addDays(expectedEndDate, 1);

  const first = addMonths(monthBoundsOf(expectedEndDate).start, 1 - totalMonths);
  const start = addDays(previousEnd, 1);
  return first > start ? first : start;
}

/** The price of a month a right with no end was approved at, from what the approval kept of the year (twelve months, rounded half away from zero). */
export const approvalMonthlyFromSaved = (savedMinor: bigint): bigint => roundHalfAway(savedMinor, 12n);

/** The facts of a request the number it kept of a year is read from (`QĐ-111k`). */
export interface YearStartKeptFacts {
  type: 'GRANT' | 'SERVICE_ACCOUNT' | 'GROUP_GRANT' | 'RENEWAL';
  termMonths: number | null;
  expectedEndDate: BusinessDate | null;
  budgetYear: number | null;
  nextYearAmountMinor: bigint | null;
  amountCurrency: string | null;
  unitPriceMinor: bigint | null;
  monthlyPriceMinor?: bigint | null;
  billingCycle: BillingCycleCode | null;
}

/** A request for a right with no end: neither months of use nor an end day. Its kept number holds for every year after the approval. */
export const isPerpetualRequest = (request: Pick<YearStartKeptFacts, 'termMonths' | 'expectedEndDate'>): boolean =>
  request.termMonths === null && request.expectedEndDate === null;

/** A request for a group, with no end, that was approved before the year before: what it kept is read from its lines of every earlier year. */
export const isStalePerpetualGroup = (
  request: Pick<YearStartKeptFacts, 'type' | 'termMonths' | 'expectedEndDate' | 'budgetYear'>,
  year: number,
): boolean =>
  request.type === 'GROUP_GRANT' &&
  isPerpetualRequest(request) &&
  request.budgetYear !== null &&
  request.budgetYear < year - 1;

/**
 * What the approval of a request kept of `year` for one seat, in dong only (`QĐ-111an`): the row of the person for a group (`groupLines` is the rows
 * of its people, by person), the number of the request for a single one when it applies to the year (a right with no end, or the year after its
 * approval). Null when it kept nothing. The one rule of the pass of 01/01 and of the running cost of the year after.
 */
export function keptNumberOf(
  request: YearStartKeptFacts,
  input: { year: number; employeeId: string | null; groupLines: ReadonlyMap<string, bigint> | undefined },
): bigint | null {
  if (request.type === 'GROUP_GRANT') return input.groupLines?.get(input.employeeId ?? '') ?? null;
  const applicableYear = isPerpetualRequest(request) || request.budgetYear === input.year - 1;

  return applicableYear && request.amountCurrency === DONG ? request.nextYearAmountMinor : null;
}

/**
 * The price of a seat a request counted with at its approval, in dong: the unit price and billing cycle of the request. Null for one that carries
 * none or carries it in another currency (`QĐ-111an`).
 */
export function approvalPriceOfRequest(request: YearStartKeptFacts): YearStartSeat['approvalPrice'] {
  if (
    request.amountCurrency !== DONG ||
    request.monthlyPriceMinor === null ||
    request.monthlyPriceMinor === undefined
  ) {
    return null;
  }
  const unitPrice = { amountMinor: request.unitPriceMinor ?? request.monthlyPriceMinor, currency: DONG };

  return { unitPrice, monthlyPriceMinor: request.monthlyPriceMinor, billingCycle: request.billingCycle };
}

/** The price a seat is counted with when it closes before its term: for a right with no end the month of what it kept, else the price of the request. */
export function seatApprovalPrice(
  seat: Pick<YearStartSeat, 'termLimited' | 'savedMinor'>,
  requestPrice: YearStartSeat['approvalPrice'],
): YearStartSeat['approvalPrice'] {
  if (seat.termLimited || seat.savedMinor === null) return requestPrice;
  const monthly = approvalMonthlyFromSaved(seat.savedMinor);

  return { unitPrice: { amountMinor: monthly, currency: DONG }, monthlyPriceMinor: monthly, billingCycle: 'MONTHLY' };
}

function approvalPriceOfSeat(
  seat: YearStartSeat,
): Pick<YearStartPrice, 'unitPrice' | 'monthlyPriceMinor' | 'billingCycle'> | null {
  if (seat.approvalPrice !== null) return seat.approvalPrice;
  if (!seat.termLimited && seat.savedMinor !== null) {
    const monthly = approvalMonthlyFromSaved(seat.savedMinor);
    return {
      unitPrice: { amountMinor: monthly, currency: DONG },
      monthlyPriceMinor: monthly,
      billingCycle: 'MONTHLY',
    };
  }

  return null;
}

function approvalMonthlyOfNonTermSeat(seat: YearStartSeat): bigint | null {
  if (seat.termLimited || seat.savedMinor === null) return null;
  const monthly = seat.approvalPrice !== null ? monthlyPriceOf(seat.approvalPrice) : null;

  return monthly ? monthly.amountMinor : approvalMonthlyFromSaved(seat.savedMinor);
}

/**
 * What the approval kept of the seat (`savedMinor`): for a request for months of use, only from the year after approval; for a right
 * with no end, across every year after approval. Returns null when nothing was kept. A seat that closes in the new year before its end
 * holds the months it has left at the price the approval counted with, capped at `savedMinor`.
 */
export function keptAmountOf(seat: YearStartSeat, yearStart: BusinessDate): bigint | null {
  if (seat.savedMinor === null) return null;
  const closes = seat.validUntil === null ? null : addDays(seat.validUntil, -1);
  const closesBeforeEnd = closes !== null && (seat.expectedEndDate === null || closes < seat.expectedEndDate);
  const price = closesBeforeEnd ? approvalPriceOfSeat(seat) : null;
  if (!closesBeforeEnd || price === null) return seat.savedMinor;

  const monthsToClose = requestAmountOf({
    kind: 'RECURRING',
    unitPrice: price.unitPrice,
    monthlyPriceMinor: price.monthlyPriceMinor ?? null,
    billingCycle: price.billingCycle,
    beneficiaries: 1,
    checkDate: yearStart,
    endDate: closes,
    ...(seat.countsFrom ? { from: seat.countsFrom, provisioningType: 'K2' as const } : {}),
  });
  if (monthsToClose.status === 'MISSING') return seat.savedMinor;

  return monthsToClose.amount.amountMinor < seat.savedMinor ? monthsToClose.amount.amountMinor : seat.savedMinor;
}

type PricedByEnd = { ok: true; total: bigint } | { ok: false; reason: 'AMOUNT_TOO_LARGE' | 'NO_PRICE' };
type SeatsByTerm = {
  from: BusinessDate | null;
  endDate: BusinessDate | null;
  rollingMonthAnchor?: BusinessDate;
  beneficiaries: number;
};

function groupSeatByTerm(seats: Map<string, SeatsByTerm>, seat: YearStartSeat): void {
  const endDate = lastDayOfSeat(seat);
  const from = seat.countsFrom ?? null;
  const { rollingMonthAnchor } = seat;
  const key = `${from ?? ''}:${endDate ?? ''}:${rollingMonthAnchor ?? ''}`;
  const term = seats.get(key);
  if (term) term.beneficiaries += 1;
  else seats.set(key, { endDate, from, rollingMonthAnchor, beneficiaries: 1 });
}

function priceSeatsByEnd(
  seatsByEnd: Iterable<SeatsByTerm>,
  price: YearStartPrice,
  yearStart: BusinessDate,
): PricedByEnd {
  let total = 0n;
  for (const { endDate, from, rollingMonthAnchor, beneficiaries } of seatsByEnd) {
    const priced = requestAmountOf({
      kind: 'RECURRING',
      unitPrice: price.unitPrice,
      monthlyPriceMinor: price.monthlyPriceMinor,
      billingCycle: price.billingCycle,
      beneficiaries,
      checkDate: yearStart,
      endDate,
      rollingMonthAnchor,
      ...(from ? { from, provisioningType: 'K2' as const } : {}),
    });
    if (priced.status === 'MISSING') {
      return { ok: false, reason: priced.reason === 'AMOUNT_TOO_LARGE' ? 'AMOUNT_TOO_LARGE' : 'NO_PRICE' };
    }
    total += priced.amount.amountMinor;
  }

  return { ok: true, total };
}

/** What the seats with no number kept cost at the price of 01/01, with the price of one month of it: asked only when something of the request needs that price. */
function priceAtToday(
  price: YearStartPrice | null,
  seatsByEnd: Iterable<SeatsByTerm>,
  yearStart: BusinessDate,
): { ok: true; total: bigint; monthlyMinor: bigint } | { ok: false; reason: 'AMOUNT_TOO_LARGE' | 'NO_PRICE' } {
  if (!isRecurringPriceInDong(price)) return { ok: false, reason: 'NO_PRICE' };
  const monthly = monthlyPriceOf({
    unitPrice: price.unitPrice,
    monthlyPriceMinor: price.monthlyPriceMinor,
    billingCycle: price.billingCycle,
  });
  if (monthly === null || monthly.amountMinor <= 0n) return { ok: false, reason: 'NO_PRICE' };
  const remainder = priceSeatsByEnd(seatsByEnd, price, yearStart);

  return remainder.ok ? { ok: true, total: remainder.total, monthlyMinor: monthly.amountMinor } : remainder;
}

/**
 * The amount of the commitment of one request on 01/01, the one rule of the pass and of the amount carried over into the next year: each
 * standing seat holds what its approval kept (or prorated months on early close at the approval rate); seats without a saved number use the
 * price on 01/01 via `requestAmountOf`.
 */
export function yearStartAmountOf(input: {
  year: number;
  seats: readonly YearStartSeat[];
  price: YearStartPrice | null;
}): YearStartAmount {
  const yearStart: BusinessDate = `${input.year}-01-01`;
  const counted = input.seats.filter((seat) => seatCountsOn(seat, yearStart));
  if (counted.length === 0) return { status: 'SKIPPED', reason: 'NO_SEAT' };

  const seatsByTerm = new Map<string, SeatsByTerm>();
  let total = 0n;
  let savedMonthlyMinor: bigint | null = null;
  for (const seat of counted) {
    const kept = approvedSeatAmountOf(seat, input.year, yearStart);
    if (kept !== null) {
      savedMonthlyMinor ??= kept.monthlyMinor;
      total += kept.amountMinor;
      continue;
    }
    groupSeatByTerm(seatsByTerm, seat);
  }
  // A seat the approval kept a number for is committed at that number, whatever the plan costs today (twelve months at the price of the approval): the price of
  // 01/01 is asked only for a seat with no number kept, and for the price of a month of a seat that has no monthly price of its own.
  let seatMonthlyMinor = savedMonthlyMinor;
  if (seatsByTerm.size > 0 || seatMonthlyMinor === null) {
    const today = priceAtToday(input.price, seatsByTerm.values(), yearStart);
    if (!today.ok) return { status: 'SKIPPED', reason: today.reason };
    total += today.total;
    seatMonthlyMinor ??= today.monthlyMinor;
  }
  // Each end date is within the range, the seats of all of them together may not be.
  if (total > MAX_AMOUNT_MINOR) return { status: 'SKIPPED', reason: 'AMOUNT_TOO_LARGE' };
  if (total === 0n) return { status: 'SKIPPED', reason: 'NO_SEAT' };
  if (seatMonthlyMinor === null) return { status: 'SKIPPED', reason: 'NO_PRICE' };

  return { status: 'PRICED', amountMinor: total, seatMonthlyMinor, currency: DONG };
}

function approvedSeatAmountOf(seat: YearStartSeat, year: number, yearStart: BusinessDate) {
  if (seat.settled !== undefined) {
    const { monthlyMinor } = seat.settled;
    const months = settledSeatMonthsOf({ ...seat.settled, year, lastDay: lastDayOfSeat(seat) });
    return { amountMinor: BigInt(months.length) * monthlyMinor, monthlyMinor };
  }
  const amountMinor = keptAmountOf(seat, yearStart);
  return amountMinor === null ? null : { amountMinor, monthlyMinor: approvalMonthlyOfNonTermSeat(seat) };
}

export type YearStartJudgement =
  | { status: 'COMMIT'; amountMinor: bigint; seatMonthlyMinor: bigint; currency: string; costCenterId: string }
  /** Nothing is committed and the system says why in the Audit Trail: the price or the Cost Center is missing, or the amount is too large. */
  | { status: 'LEFT_OUT'; reason: Extract<YearStartSkipReason, 'NO_PRICE' | 'NO_COST_CENTER' | 'AMOUNT_TOO_LARGE'> }
  /** Nothing is left to commit: every seat is over. No event. */
  | { status: 'NOTHING' };

/**
 * The department that bears the cost of a request on 01/01: the one its seats that count are borne by now (a service account handed over to
 * another department is charged to that one), else the department of the request — also when its seats are borne by more than one, since
 * a request holds one commitment for a year.
 */
export function bearingDepartmentOf(input: {
  year: number;
  seats: readonly YearStartSeat[];
  requestDepartmentId: string;
}): string {
  const yearStart: BusinessDate = `${input.year}-01-01`;
  const departments = new Set(
    input.seats
      .filter((seat) => seatCountsOn(seat, yearStart))
      .map((seat) => seat.departmentId ?? input.requestDepartmentId),
  );
  const [only] = departments;

  return departments.size === 1 && only !== undefined ? only : input.requestDepartmentId;
}

/** What the pass does with one request: commits its amount in the Cost Center of its department, leaves it out for want of a price or a Cost Center, or has nothing to commit. */
export function judgeYearStart(input: {
  year: number;
  seats: readonly YearStartSeat[];
  price: YearStartPrice | null;
  /** The Cost Center in use of the department that bears the cost; null when it has none. */
  costCenterId: string | null;
}): YearStartJudgement {
  const priced = yearStartAmountOf(input);
  if (priced.status === 'SKIPPED') {
    return priced.reason === 'NO_SEAT' ? { status: 'NOTHING' } : { status: 'LEFT_OUT', reason: priced.reason };
  }
  if (input.costCenterId === null) return { status: 'LEFT_OUT', reason: 'NO_COST_CENTER' };

  return {
    status: 'COMMIT',
    amountMinor: priced.amountMinor,
    seatMonthlyMinor: priced.seatMonthlyMinor,
    currency: priced.currency,
    costCenterId: input.costCenterId,
  };
}

/**
 * What each of the Cost Centers asked about carries into the year (`QĐ-111ac`): the amounts of the commitments the pass of 01/01 would make,
 * added by Cost Center. A Cost Center nothing would be committed in is left out of the answer. The amounts are in dong, like every
 * commitment of the pass (`QĐ-111an`).
 */
export function carriedOverByCostCenter(
  commitments: readonly { costCenterId: string; amountMinor: bigint }[],
  costCenterIds: readonly string[],
): Map<string, bigint> {
  const wanted = new Set(costCenterIds);
  const totals = new Map<string, bigint>();
  for (const commitment of commitments) {
    if (!wanted.has(commitment.costCenterId)) continue;
    totals.set(commitment.costCenterId, (totals.get(commitment.costCenterId) ?? 0n) + commitment.amountMinor);
  }

  return totals;
}

/** Monthly seat counts in `year` from 01/01 through each counted seat's end month (for K2). */
export function yearStartMonthsOf(input: {
  year: number;
  seats: readonly YearStartSeat[];
}): { month: BusinessDate; seatCount: number }[] {
  const yearStart: BusinessDate = `${input.year}-01-01`;
  const counts = new Map<number, number>();
  for (const seat of input.seats) {
    if (!seatCountsOn(seat, yearStart)) continue;
    for (const month of coveredMonthsOf(seat, input.year, yearStart)) counts.set(month, (counts.get(month) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([m, seatCount]) => ({
      month: `${input.year}-${String(m).padStart(2, '0')}-01`,
      seatCount,
    }));
}

function coveredMonthsOf(seat: YearStartSeat, year: number, yearStart: BusinessDate): number[] {
  const last = lastDayOfSeat(seat);
  if (seat.settled !== undefined) return settledSeatMonthsOf({ ...seat.settled, year, lastDay: last });
  const lastMonth = last === null || Number(last.slice(0, 4)) > year ? 12 : Number(last.slice(5, 7));
  const firstDay = seat.countsFrom && seat.countsFrom > yearStart ? seat.countsFrom : yearStart;
  const first = Number(firstDay.slice(5, 7));
  return Array.from({ length: lastMonth - first + 1 }, (_, index) => first + index);
}

/** Rows to save only when creating the request's year-start commitment. */
export function yearStartSeatHoldsOf(requestId: string, year: number, seats: readonly YearStartSeat[]): NewSeatHold[] {
  return seats.flatMap((seat) => {
    const settled = seat.settled;
    if (settled === undefined) return [];
    const months = seatCountsOn(seat, `${year}-01-01`)
      ? settledSeatMonthsOf({ ...settled, year, lastDay: lastDayOfSeat(seat) }).length
      : 0;
    return [
      {
        requestId,
        budgetYear: year,
        employeeId: settled.employeeId,
        months,
        monthlyMinor: settled.monthlyMinor,
        grantedOn: settled.grantedOn,
        extraMonths: Math.max(0, months - (settled.months - settled.extraMonths)),
      },
    ];
  });
}

/** Extracts `planId`s for K1 annual (`12`-month commitment) plans from seat targets. */
export function k1AnnualPlanIdsOf(
  targets: readonly { planId: string; provisioningType: string; referenceCommitmentMonths?: number | null }[],
): Set<string> {
  return new Set(
    targets.filter((t) => t.provisioningType === 'K1' && t.referenceCommitmentMonths === 12).map((t) => t.planId),
  );
}

/** Builds Tier 0 lock subject keys and per-candidate chain request IDs for K1 annual `01/01` pairing (`F-7`). */
export function buildK1ChainMapping(
  k1Candidates: readonly { id: string }[],
  details: ReadonlyMap<string, { rootAssignmentId: string; chainAssignmentIds: string[]; chainRequestIds: string[] }>,
  renewals: readonly { requestId: string; assignmentId: string }[],
): { subjectKeys: string[]; chainMap: Map<string, string[]> } {
  const chainMap = new Map<string, string[]>();
  const renByAsg = new Map<string, string[]>();
  for (const r of renewals) renByAsg.set(r.assignmentId, [...(renByAsg.get(r.assignmentId) ?? []), r.requestId]);
  const subjectKeys = k1Candidates.map((c) => {
    const detail = details.get(c.id);
    const reqIds = detail
      ? [c.id, ...detail.chainRequestIds, ...detail.chainAssignmentIds.flatMap((id) => renByAsg.get(id) ?? [])]
      : [c.id];
    chainMap.set(c.id, [...new Set(reqIds)]);

    return detail?.rootAssignmentId ?? `req:${c.id}`;
  });

  return { subjectKeys, chainMap };
}
