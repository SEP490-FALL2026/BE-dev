import { isOverReserveDrawCap, reserveDrawOf } from '../../../core/reserve-draw';
import { monthCostBefore } from '../../../core/seat-month-cost';
import { addMonths, dayOffset, daysBetween } from '../demo-dates';
import type { DemoFixture, DemoRequestScenario, DemoSubscription } from '../fixture/demo-fixture.types';
import {
  grantedOnOf,
  subscriptionHasPlan,
  subscriptionMonthlyPriceOf,
  subscriptionPrimaryPlan,
  subscriptionStartDate,
} from './subscription-facts.policy';

/**
 * The base of the budget of a department, counted from the day of the seed (SPEC S24 item 1, Q-C): the light a head or Finance sees at the close
 * of the latest month depends on the day the dataset runs (the pace is spent over the month, `UNDER` exists from June), so a base written once
 * would show other lights on another day. Pure functions of the fixture and the day: what a department is expected to have spent, held and have
 * waiting at the close of the month (`expectedOf`), and the base that gives it the light the fixture names (`baseFor`). The rules of the light are
 * a copy of `budget-review.policy.ts` (the seed cannot import a module) that a test reads back from the source.
 */

type Day = string;
type Basis = Pick<DemoFixture, 'applications' | 'subscriptions' | 'seats' | 'people' | 'requests' | 'budgets'> & {
  budgetAdjustments?: DemoFixture['budgetAdjustments'];
  returns?: DemoFixture['returns'];
  personnel?: DemoFixture['personnel'];
};
export type ReviewLight = 'RED' | 'YELLOW' | 'UNDER' | 'GREEN';

/** The share of the base the seed types as the reserve of a department when the fixture names none (the system has no default share, budget-lite H1). */
export const DEFAULT_RESERVE_PERCENT = 10;
/** The smallest base worth asking for (a year-end day leaves a request only a month of cost). */
const MIN_BASE = 10_000;
const STEPS = [1_000_000, 100_000, 10_000, 1_000, 1];

/** The month the latest review closes on `today`: the month before it; 0 in January (no month of the year has ended). */
export function lastClosedMonth(today: Day): number {
  return Number(today.slice(5, 7)) - 1;
}

export interface Expected {
  /** The month the figures are of (0: none has ended). */
  month: number;
  /** What the seats of the pool cost the department through that month, by the days each was held. */
  spentThrough: number;
  /** Calendar months still open in the year after the last closed `seat_month_runs` month for baseline seats held on `today` (`running-uncommitted.policy.ts`). */
  runningUncommitted: number;
  /** What the decided requests of the department hold for the year. */
  committed: number;
  /** What its requests wait for a decision with. */
  pending: number;
}

const planOf = (fixture: Basis, key: string) =>
  fixture.applications.flatMap((application) => application.plans).find((plan) => plan.key === key);

/** The price of a seat for a month on `planKey`, reading `lines[]` first and falling back to `unitPrice`. */
function monthlyPriceOf(subscription: DemoSubscription, planKey?: string): number {
  return subscriptionMonthlyPriceOf(subscription, planKey);
}

const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The cost of one seat in one month: the price of a month times the days held over the days of the month. */
function seatMonthCost(price: number, held: { from: Day; until: Day | null }, year: number, month: number): number {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const nextStart = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const from = held.from > start ? held.from : start;
  const until = held.until !== null && held.until < nextStart ? held.until : nextStart;
  const days = Math.max(0, daysBetween(from, until));

  return Math.round((price * days) / daysInMonth(year, month));
}

/** What the seats of the shared pool (K2) cost the department through `month` (the days each seat is held, the department of its holder). */
function spentThrough(fixture: Basis, today: Day, department: string, month: number): number {
  const year = Number(today.slice(0, 4));
  let total = 0;
  for (const seat of fixture.seats) {
    const holder = fixture.people.find((person) => person.code === seat.holder);
    const subscription = fixture.subscriptions.find((candidate) => candidate.key === seat.subscription);
    const planKey = subscription ? subscriptionPrimaryPlan(subscription) : undefined;
    const plan = planKey ? planOf(fixture, planKey) : undefined;
    if (holder?.department !== department || !subscription || plan?.provisioningType !== 'K2') continue;
    const granted = grantedOnOf({ fixture: fixture as DemoFixture, today }, seat);
    const held = {
      from: granted,
      until: seat.endInDays === undefined ? null : dayOffset(today, seat.endInDays),
    };
    for (let current = 1; current <= month; current++)
      total += seatMonthCost(monthlyPriceOf(subscription, plan.key), held, year, current);
  }

  return total;
}

function k2SeatInfo(
  fixture: Basis,
  department: string,
  seat: Basis['seats'][number],
): { subscription: DemoSubscription; planKey: string } | null {
  const holder = fixture.people.find((person) => person.code === seat.holder);
  if (holder?.department !== department) return null;
  const subscription = fixture.subscriptions.find((candidate) => candidate.key === seat.subscription);
  if (!subscription) return null;
  const planKey = subscriptionPrimaryPlan(subscription);
  const plan = planOf(fixture, planKey);

  return plan?.provisioningType === 'K2' ? { subscription, planKey } : null;
}

function seatRunningUncommitted(
  fixture: Basis,
  today: Day,
  closedMonth: number,
  yearStart: Day,
  yearEnd: Day,
  department: string,
  seat: Basis['seats'][number],
): number {
  const info = k2SeatInfo(fixture, department, seat);
  if (!info) return 0;
  const heldFrom = grantedOnOf({ fixture: fixture as DemoFixture, today }, seat);
  const lastHeld = seat.endInDays === undefined ? yearEnd : dayOffset(today, seat.endInDays - 1);
  if (heldFrom > today || lastHeld < today) return 0;
  const periodStart = info.subscription.withoutDates ? heldFrom : subscriptionStartDate({ today }, info.subscription);
  const effectiveStart = [heldFrom, periodStart, yearStart].reduce((latest, day) => (day > latest ? day : latest));
  if (effectiveStart > yearEnd || lastHeld < effectiveStart) return 0;
  const capped = lastHeld < yearEnd ? lastHeld : yearEnd;
  const fromMonth = Math.max(Number(effectiveStart.slice(5, 7)), closedMonth + 1);
  const toMonth = Number(capped.slice(5, 7));
  const months = toMonth - fromMonth + 1;

  return months > 0 ? monthlyPriceOf(info.subscription, info.planKey) * months : 0;
}

/** Remaining un-run calendar months in `year` (excluding months `<= lastClosedMonth(today)` already closed in `seat_month_runs`) of each open baseline K2 seat (`W3-08`). */
function runningUncommittedOf(fixture: Basis, today: Day, department: string): number {
  const year = Number(today.slice(0, 4));
  const closedMonth = lastClosedMonth(today);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  return fixture.seats.reduce(
    (total, seat) => total + seatRunningUncommitted(fixture, today, closedMonth, yearStart, yearEnd, department, seat),
    0,
  );
}

function paidPlanMonthlyOf(fixture: Basis, planKey: string): number {
  const plan = planOf(fixture, planKey);
  if (plan?.provisioningType !== 'K1' && plan?.provisioningType !== 'K2') return 0;
  if (plan.provisioningType === 'K2') {
    const sub = fixture.subscriptions.find((candidate) => subscriptionHasPlan(candidate, plan.key));
    if (sub) return monthlyPriceOf(sub, plan.key);
  }
  return Number(plan.referencePrice ?? 0);
}

function requestActiveMonthlyFor(fixture: Basis, department: string, request: DemoRequestScenario): number {
  const allocates = request.target === 'COMPLETED' || (request.target === 'EXECUTING' && request.grant === 'POOL');
  if (!allocates || !request.plan) return 0;
  const unitMonthly = paidPlanMonthlyOf(fixture, request.plan);
  if (unitMonthly <= 0) return 0;
  const rejected = new Set(request.rejectedLines ?? []);
  const beneficiaries = (request.beneficiaries ?? [request.requester]).filter((code) => !rejected.has(code));
  const matches = beneficiaries.filter(
    (code) => fixture.people.find((person) => person.code === code)?.department === department,
  ).length;

  return unitMonthly * matches;
}

/**
 * Annual cost of all active paid K1/K2 seats a department owns at D0 (FIX-1 A, VD-2):
 * baseline K2 seats (excluding completed returns) plus active K1/K2 seats granted via seed Requests
 * (COMPLETED, and EXECUTING pool grants whose seat is already allocated), including unrevoked leavers (ENG4, ENG6).
 */
export function nextYearBaselineAmount(fixture: Basis, department: string): number {
  const completedReturns = new Set(
    (fixture.returns ?? []).filter((ret) => ret.complete).map((ret) => `${ret.holder}:${ret.subscription}`),
  );
  const closedTransferMovers = new Set(
    (fixture.personnel ?? [])
      .filter((event) => event.kind === 'TRANSFER' && event.closeAfterRevoke)
      .map((event) => event.employee),
  );
  let monthly = 0;
  for (const seat of fixture.seats) {
    if (completedReturns.has(`${seat.holder}:${seat.subscription}`)) continue;
    if (closedTransferMovers.has(seat.holder)) continue;
    const info = k2SeatInfo(fixture, department, seat);
    if (info) monthly += monthlyPriceOf(info.subscription, info.planKey);
  }
  for (const request of fixture.requests) {
    monthly += requestActiveMonthlyFor(fixture, department, request);
  }

  return monthly * 12;
}

/** Realistic current-year annual ceiling: ceil_million((sum(dept base + reserve) + sharedPoolReserve) * 1.15) (FIX-1 B, VD-12). */
export function currentYearCeilingFor(
  fixture: Basis & Pick<DemoFixture, 'cycle'>,
  today: Day,
  poolReserve: number,
): number {
  const allocated = fixture.budgets.reduce((sum, entry) => {
    const tight = tightPlanFor(fixture, entry.department, today);
    const base =
      tight?.base ??
      baseFor(fixture, entry.department, today)?.base ??
      tightBaseFor(fixture, entry.department, today) ??
      baseForFixedBudget(fixture, entry, today);
    const pct = tight?.reservePercent ?? entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
    return sum + base + Math.round((base * pct) / 100);
  }, 0);
  return roundUpTo(Math.ceil((allocated + poolReserve) * 1.15), 1_000_000);
}
/** Baseline seats annual cost plus a reserve buffer (default 10%), rounded up to whole thousands of dong (VD-2). */
export function nextYearProposedAmount(fixture: Basis, department: string, bufferPercent = 10): number {
  const base = nextYearBaselineAmount(fixture, department);

  return roundUpTo(Math.round((base * (100 + bufferPercent)) / 100), 1_000);
}

/** The states of a request that hold its cost for the year, and those that wait for the decision on it. */
const HELD_TARGETS: ReadonlySet<string> = new Set(['COMPLETED', 'AWAITING_EXECUTION', 'EXECUTING']);
const WAITING_TARGETS: ReadonlySet<string> = new Set([
  'AWAITING_SPEND_DECISION',
  'AWAITING_SPEND_SUBMISSION',
  'RESERVE_UNCONFIRMED',
]);

function planPricingOf(fixture: Basis, planKey: string, referencePrice?: string) {
  const subscription = fixture.subscriptions.find((candidate) => subscriptionHasPlan(candidate, planKey));
  if (subscription) {
    const monthly = monthlyPriceOf(subscription, planKey);
    const purchase = subscription.unitPrice
      ? Number(subscription.unitPrice.amount)
      : monthly * (subscription.billingCycle === 'ANNUAL' ? 12 : 1);

    return { monthly, purchase };
  }

  return referencePrice ? { monthly: Number(referencePrice), purchase: Number(referencePrice) } : null;
}

function termEndFor(fixture: Basis, today: Day, request: DemoRequestScenario): Day | null {
  if (request.termMonths === null || request.termMonths === undefined) return null;
  const raw = dayOffset(addMonths(today, request.termMonths), -1);
  const requester = fixture.people.find((person) => person.code === request.requester);
  if (requester?.contractEndInDays === undefined) return raw;
  const contractEnd = dayOffset(today, requester.contractEndInDays);
  if (contractEnd >= raw) return raw;

  return contractEnd < today ? today : contractEnd;
}

function calendarMonthsInYear(start: Day, lastHeldOn: Day | null, year: number): number {
  const from = start > `${year}-01-01` ? start : `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const to = lastHeldOn !== null && lastHeldOn < yearEnd ? lastHeldOn : yearEnd;
  if (from > to) return 0;

  return Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
}

function monthsBeginningInYear(start: Day, end: Day | null, year: number): number {
  let count = 0;
  for (let i = 0; ; i++) {
    const anchor = addMonths(start, i);
    if (end !== null && anchor > end) break;
    const anchorYear = Number(anchor.slice(0, 4));
    if (anchorYear > year) break;
    if (anchorYear === year) count++;
  }

  return count;
}

/** The people of a request that are given a seat: the ones the spending approver refuses hold nothing, they are never granted (R49). */
const granteesOf = (request: DemoRequestScenario): number =>
  (request.beneficiaries ?? [request.requester]).filter((code) => !request.rejectedLines?.includes(code)).length;

/** What a request costs for the year (`W3-02` calendar months for K2, billing-anchor months for K1, purchase for K4). */
function requestCost(fixture: Basis, today: Day, request: DemoRequestScenario): number {
  const plan = request.plan ? planOf(fixture, request.plan) : undefined;
  if (!plan) return 0;
  // A plan with no subscription is priced by its reference price: a K1/K2 plan one seat a month, a K4 plan one purchase.
  const price = planPricingOf(fixture, plan.key, plan.referencePrice);
  if (!price) return 0;
  const people = granteesOf(request);
  if (plan.provisioningType === 'K4') return request.grant === 'KEY' ? 0 : price.purchase * people;
  if (plan.provisioningType === 'K5') return 0;
  const year = Number(today.slice(0, 4));
  const end = termEndFor(fixture, today, request);
  const months =
    plan.provisioningType === 'K1' ? monthsBeginningInYear(today, end, year) : calendarMonthsInYear(today, end, year);

  return price.monthly * people * months;
}

/**
 * What the grant of the seats of a request gives back of its commitment on the day of the seed (`M-10`, `seat-release.policy.ts`: `lateGrantBreakdown`
 * and `releasesBeforeGrant`): a K2 seat is bought for the months, and the days of the month of the grant before it were not in force, so they go back,
 * `monthCostBefore` (the price of a month times the days before the grant over the days of the month, rounded half up) for each seat. The seed grants a
 * seat the day it runs, so the first day of a month gives back nothing and every other day gives back the share of the days that passed; a request
 * that is not granted yet (or a plan that is not K2) gives back nothing.
 */
export function releasedOnGrant(fixture: Basis, today: Day, request: DemoRequestScenario): number {
  if (request.target !== 'COMPLETED') return 0;
  const plan = request.plan ? planOf(fixture, request.plan) : undefined;
  if (plan?.provisioningType !== 'K2') return 0;
  const price = planPricingOf(fixture, plan.key, plan.referencePrice);
  if (!price) return 0;
  const seatMonth = Number(monthCostBefore(BigInt(Math.round(price.monthly)), today));

  return seatMonth * granteesOf(request);
}

/** What a department is expected to have spent through the latest closed month, running uncommitted, held, and waiting. */
export function expectedOf(fixture: Basis, department: string, today: Day): Expected {
  const month = lastClosedMonth(today);
  let committed = 0;
  let pending = 0;
  for (const request of fixture.requests) {
    if (fixture.people.find((person) => person.code === request.requester)?.department !== department) continue;
    if (HELD_TARGETS.has(request.target)) committed += requestCost(fixture, today, request);
    else if (WAITING_TARGETS.has(request.target)) pending += requestCost(fixture, today, request);
  }

  return {
    month: Math.max(0, month),
    spentThrough: month < 1 ? 0 : spentThrough(fixture, today, department, month),
    runningUncommitted: runningUncommittedOf(fixture, today, department),
    committed,
    pending,
  };
}

/** The pace of spending over an even schedule, in hundredths of a percent, rounded up (null with no base): `paceOf` of the policy. */
function paceOf(spent: number, base: number, month: number): number | null {
  if (base <= 0 || month < 1) return null;
  const scheduled = base * month;

  return Math.floor((spent * 12 * 10_000 + scheduled - 1) / scheduled);
}

/** The light of a close, in the order of the policy: red, yellow, under (from June), green. */
export function lightOf(input: {
  month: number;
  base: number;
  reserve: number;
  forecast: number;
  spent: number;
}): ReviewLight {
  const pace = paceOf(input.spent, input.base, input.month);
  if (input.forecast > input.base + input.reserve) return 'RED';
  if (input.forecast > input.base || (pace !== null && pace > 11_000)) return 'YELLOW';
  if (input.month >= 6 && input.forecast * 100 < 70 * input.base) return 'UNDER';

  return 'GREEN';
}

/** The light a base gives a department with nothing counted yet (the forecast is zero). */
function lightOnly(base: string, expected: Expected, reservePercent: number): ReviewLight {
  const amount = Number(base);

  return lightOf({
    month: expected.month,
    base: amount,
    reserve: Math.round((amount * reservePercent) / 100),
    forecast: 0,
    spent: 0,
  });
}

/** Rounds `value` up to a multiple of `step`. */
export const roundUpTo = (value: number, step: number): number => Math.ceil(value / step) * step;

export interface BaseChoice {
  /** The base, in dong, and the amount of `BM-10` that asks for it. */
  base: number;
  /** The share of the reserve Finance sets. */
  reservePercent: number;
  /** The light the base was counted for. */
  wanted: ReviewLight;
  /** The light the base gives at the latest close (it is `wanted` when `reachable`). */
  light: ReviewLight;
  reachable: boolean;
  expected: Expected;
}

/** The target base of each light before rounding: GREEN sizes forecast and closed-month spend pace separately (SPEC A2). */
function targetOf(
  light: 'UNDER' | 'GREEN' | 'YELLOW',
  figures: { forecast: number; spent: number; month: number },
): number {
  if (light === 'UNDER') return figures.forecast / 0.5;
  if (light === 'YELLOW') return figures.forecast / 1.25;
  const fromForecast = figures.forecast * 1.2;
  return figures.month < 1
    ? fromForecast
    : Math.max(fromForecast, ((figures.spent * 12) / (1.1 * figures.month)) * 1.1);
}

/** The bases to try, the coarsest step first: the target rounded up, a few steps above it and a few below, none under `lowest`. */
function candidateBases(target: number, lowest: number): number[] {
  const bases: number[] = [];
  for (const step of STEPS) {
    const start = roundUpTo(target, step);
    for (let move = 0; move <= 6; move++) bases.push(start + move * step, start - (move + 1) * step);
  }

  return bases.filter((base) => base >= lowest);
}

/** How far the estimate of the forecast may be off (the requests are estimated, the seats counted by the day) and the light still hold. */
const TOLERANCE = [1, 0.9, 1.1];

/**
 * The first multiple of the coarsest step, from the target upward and then downward a little, that gives the light wanted even when the forecast
 * is off by a tenth; when no step does, the same without the tolerance; the exact target when none does.
 */
function chooseBase(
  wanted: 'UNDER' | 'GREEN' | 'YELLOW',
  figures: { expected: Expected; forecast: number; reservePercent: number; floor: number },
): { base: number; light: ReviewLight } {
  const { expected, forecast, reservePercent } = figures;
  const lowest = Math.max(figures.floor, MIN_BASE);
  const target = Math.max(
    lowest,
    Math.ceil(targetOf(wanted, { forecast, spent: expected.spentThrough, month: expected.month })),
  );
  const lightAt = (base: number, scale: number): ReviewLight =>
    lightOf({
      month: expected.month,
      base,
      reserve: Math.round((base * reservePercent) / 100),
      forecast: forecast * scale,
      spent: expected.spentThrough * scale,
    });
  const candidates = candidateBases(target, lowest);
  for (const scales of [TOLERANCE, [1]]) {
    const found = candidates.find((base) => scales.every((scale) => lightAt(base, scale) === wanted));
    if (found !== undefined) return { base: found, light: wanted };
  }

  return { base: target, light: lightAt(target, 1) };
}

/**
 * The base of the department for the light its entry in `budgets` names, counted for `today` (SPEC S24 item 1), or null for a department with none.
 * ENG and ITO sit well under (never under what their BM-10 lines add up to, so a transfer of 5 million from ENG the next day stays covered),
 * the Board stays green with a margin over the pace, Finance is yellow with the reserve of 60 % that covers the forecast. A base is a whole million
 * when that keeps the light, else a finer step; a day too early for the light (`UNDER` exists from June) is reported by `reachable`, never thrown.
 */
export function baseFor(fixture: Basis, department: string, today: Day): BaseChoice | null {
  const entry = fixture.budgets.find((budget) => budget.department === department);
  if (!entry?.light) return null;
  const expected = expectedOf(fixture, department, today);
  const forecast = expected.spentThrough + expected.runningUncommitted + expected.committed + expected.pending;
  const reservePercent = entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
  // A department meant to sit under asks at least what its BM-10 lines add up to (the fixture's base), never a figure counted from its few requests.
  const floor = entry.light === 'UNDER' ? Number(entry.base) : 0;
  // Nothing counted for the department (no request of it holds or waits for money, and no seat has cost it a month yet): there is no figure to count a
  // base from, so the fixture's amount stands and the light it shows is reported, whichever it is.
  const chosen =
    forecast === 0
      ? { base: Number(entry.base), light: lightOnly(entry.base, expected, reservePercent) }
      : chooseBase(entry.light, { expected, forecast, reservePercent, floor });

  return { ...chosen, reservePercent, wanted: entry.light, reachable: chosen.light === entry.light, expected };
}

/**
 * Tight reserve base (`base < forecast <= base * (1 + reserve%)`) for reserve-exercising departments (`MKT`, `DES`) whose
 * 1-month request cost spans 2 calendar months later in the year or shares the Cost Center with baseline seats.
 */
export function tightBaseFor(fixture: Basis, department: string, today: Day): number | null {
  if (department !== 'MKT' && department !== 'DES') return null;
  const entry = fixture.budgets.find((budget) => budget.department === department);
  if (!entry || entry.light) return null;
  const expected = expectedOf(fixture, department, today);
  const forecast = expected.spentThrough + expected.runningUncommitted + expected.committed + expected.pending;
  if (forecast <= 0) return Number(entry.base);
  const reservePercent = entry.reserve?.percent ?? DEFAULT_RESERVE_PERCENT;
  const factor = 1 + reservePercent / 100;
  const raw = Math.max(MIN_BASE, roundUpTo(Math.ceil(forecast / (1 + reservePercent / 200)), 10_000));
  if (raw < forecast && forecast <= raw * factor) return raw;

  return Math.max(MIN_BASE, Math.floor(forecast - 1));
}

/** The targets whose request goes through the spend step and so has its budget checked. */
const CHECKED_TARGETS: ReadonlySet<string> = new Set([
  'AWAITING_SPEND_DECISION',
  'AWAITING_EXECUTION',
  'EXECUTING',
  'COMPLETED',
  'RESERVE_UNCONFIRMED',
  'BLOCKED',
  'FAILED',
  'AWAITING_IT_CLOSE',
]);

type Wanted = 'WITHIN' | 'USES' | 'BLOCKED';

export interface Check {
  /** The key of the request of the fixture. */
  key: string;
  cost: number;
  wanted: Wanted;
  /** What stays counted against the budget after the check (held or waiting); negative for the second moment that releases it. */
  stays: number;
  /** The ticket the request is an item of, and whether this check passes it on (within the base, or the reserve confirmed). */
  ticket?: string;
  passes?: boolean;
}

const wantedOf = (request: DemoRequestScenario): Wanted =>
  request.target === 'BLOCKED'
    ? 'BLOCKED'
    : request.target === 'RESERVE_UNCONFIRMED' || request.confirmReserve
      ? 'USES'
      : 'WITHIN';

/** One request of the department as a check, or null when its budget is never checked (it does not reach the spend step, or costs nothing). */
function checkOf(fixture: Basis, today: Day, request: DemoRequestScenario): Check | null {
  const spendRefused = request.target === 'REJECTED' && request.rejectAt === 'SPEND';
  if (!CHECKED_TARGETS.has(request.target) && !spendRefused) return null;
  const cost = requestCost(fixture, today, request);
  if (cost === 0) return null;
  const wanted = wantedOf(request);
  const released =
    wanted === 'BLOCKED' || request.target === 'FAILED' || request.target === 'AWAITING_IT_CLOSE' || spendRefused;
  // A request the spending approver refuses in a second moment waits (counted) in the first one.
  const waits = fixture.requests.some((other) => other.key === request.key && (other.phase ?? 1) > 1);
  // What stays held once the seats are granted is the cost less the days of the month of the grant that came before it (the check itself saw the whole cost).
  const held = Math.max(0, cost - releasedOnGrant(fixture, today, request));

  const ticketOf = request.ticket
    ? { ticket: request.ticket, passes: wanted === 'WITHIN' || !!request.confirmReserve }
    : {};

  return { key: request.key, cost, wanted, stays: !released || waits ? held : 0, ...ticketOf };
}

/** The checks of the requests of a department, in the order the fixture sends them: what each costs, the outcome it must get, what it leaves counted. */
export function checksOf(fixture: Basis, today: Day, department: string): Check[] {
  const checks: Check[] = [];
  const open = new Map<string, number>();
  for (const request of fixture.requests) {
    if (fixture.people.find((person) => person.code === request.requester)?.department !== department) continue;
    if ((request.phase ?? 1) > 1) {
      // The second moment of a request decides it: a refusal releases what it held.
      checks.push({ key: request.key, cost: 0, wanted: 'WITHIN', stays: -(open.get(request.key) ?? 0) });
      continue;
    }
    const check = checkOf(fixture, today, request);
    if (!check) continue;
    open.set(request.key, check.stays);
    checks.push(check);
  }

  return checks;
}

/** Keep the fixture's floor and cover its planned checks and outgoing transfers when the remaining year is longer. */
export function baseForFixedBudget(fixture: Basis, entry: DemoFixture['budgets'][number], today: Day): number {
  const { department, base } = entry;
  const expected = expectedOf(fixture, department, today);
  let held = 0;
  let peak = 0;
  for (const check of checksOf(fixture, today, department)) {
    if (check.wanted === 'WITHIN') peak = Math.max(peak, held + check.cost);
    held += check.stays;
  }
  const outgoing = (fixture.budgetAdjustments ?? [])
    .filter((adjustment) => adjustment.from === department)
    .reduce((sum, adjustment) => sum + Number(adjustment.amount), 0);
  const forecast = expected.committed + expected.pending;
  const required =
    expected.spentThrough + expected.runningUncommitted + Math.max(peak, Math.max(held, forecast) + outgoing);

  return Math.max(Number(base), roundUpTo(required, 1_000_000));
}

/**
 * Whether the check takes more of the reserve than its cap on the first check of the request (budget-lite H2): how far over the base the
 * request is with `used`, never more than what it and the earlier passed items of its ticket (`ofTicket`) cost.
 */
function takesOverCap(figures: {
  used: number;
  room: number;
  reserve: number;
  cost: number;
  ofTicket: number;
}): boolean {
  if (figures.used <= figures.room) return false;
  const draw = reserveDrawOf(BigInt(figures.cost + figures.ofTicket), BigInt(figures.used - figures.room));

  return isOverReserveDrawCap(draw, BigInt(figures.reserve));
}

/** Whether every check gets the outcome it wants with `room` left of the base and `reserve` beside it, none blocked by the cap. */
function satisfies(checks: readonly Check[], room: number, reserve: number): boolean {
  let counted = 0;
  const passed = new Map<string, number>();
  for (const check of checks) {
    if (check.cost > 0) {
      const used = counted + check.cost;
      const outcome: Wanted = used <= room ? 'WITHIN' : used <= room + reserve ? 'USES' : 'BLOCKED';
      if (outcome !== check.wanted) return false;
      const ofTicket = (check.ticket && passed.get(check.ticket)) || 0;
      if (outcome === 'USES' && takesOverCap({ used, room, reserve, cost: check.cost, ofTicket })) return false;
      if (check.ticket && check.passes) passed.set(check.ticket, ofTicket + check.cost);
    }
    counted += check.stays;
  }

  return true;
}

/** The sizes of the room (base left after the seats) worth trying, largest first so remaining reserve stays wide enough for cap-blocked checks (H2). */
function candidateRooms(checks: readonly Check[]): number[] {
  const total = checks.reduce((sum, check) => sum + Math.max(0, check.cost), 0);
  const rooms: number[] = [];
  for (let room = Math.floor((total + 1_000_000) / 5_000) * 5_000; room >= MIN_BASE; room -= 5_000) rooms.push(room);

  return rooms;
}

/**
 * The shares of reserve tried, the round ones first; then steps of a quarter from 2 to 15, which the cap of the reserve needs on the days
 * where a round share is too coarse (budget-lite H2: the reserve is both five times a draw at least, and short of the request that is over it).
 */
const RESERVE_PERCENTS: readonly number[] = [
  ...[10, 8, 12, 6, 15, 5, 20, 4, 25, 3, 30, 40, 50, 60],
  ...Array.from({ length: 53 }, (_, index) => 2 + index * 0.25),
  ...[1.75, 1.5, 1.25, 1, 0.75, 0.5],
];

/**
 * The base and the share of reserve that give every check of a tight department the outcome it wants, in the order the checks come: the base is the
 * cost of its seats plus the room the checks need (null for a department that is not tight or when no base does it).
 */
export function tightPlanFor(
  fixture: Basis,
  department: string,
  today: Day,
): { base: number; reservePercent: number } | null {
  if (!fixture.budgets.find((budget) => budget.department === department)?.tight) return null;
  const checks = checksOf(fixture, today, department);
  const expected = expectedOf(fixture, department, today);
  const seats = expected.spentThrough + expected.runningUncommitted;
  const rooms = candidateRooms(checks);
  for (const percent of RESERVE_PERCENTS) {
    for (const room of rooms) {
      const base = seats + room;
      if (satisfies(checks, room, Math.round((base * percent) / 100))) return { base, reservePercent: percent };
    }
  }

  return null;
}
