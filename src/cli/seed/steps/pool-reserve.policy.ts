import { roundHalfAway } from '../../../core/seat-month-cost';
import { dayOffset } from '../demo-dates';
import type { DemoRunContext } from '../demo-run.types';
import type { DemoSeat, DemoSubscription } from '../fixture/demo-fixture.types';
import { lastClosedMonth, roundUpTo } from './budget-targets';
import { seatHistoryOf, seatsInMonthFromPlan } from './seat-history.policy';
import {
  grantedOnOf,
  subscriptionMonthlyPriceOf,
  subscriptionPrimaryPlan,
  subscriptionStartDate,
} from './subscription-facts.policy';

type SeedCtx = Pick<DemoRunContext, 'fixture' | 'today'>;

interface MonthWindow {
  start: string;
  end: string;
  days: number;
}

function monthWindow(year: number, month: number): MonthWindow {
  const mm = String(month).padStart(2, '0');
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start: `${year}-${mm}-01`, end: `${year}-${mm}-${String(days).padStart(2, '0')}`, days };
}

function heldDaysInMonth(ctx: SeedCtx, seats: readonly DemoSeat[], activeFrom: string, win: MonthWindow): bigint {
  let held = 0n;
  for (const seat of seats) {
    const granted = grantedOnOf(ctx, seat);
    const from = granted > activeFrom ? granted : activeFrom;
    if (from > win.end) continue;
    const end = seat.endInDays !== undefined ? dayOffset(ctx.today, seat.endInDays) : null;
    if (end && end <= win.start) continue;
    const last = end && end <= win.end ? Number(end.slice(8, 10)) - 1 : win.days;
    const first = Number(from.slice(8, 10));
    if (last >= first) held += BigInt(last - first + 1);
  }
  return held;
}

function lineIdleCost(
  ctx: SeedCtx,
  subKey: string,
  start: string,
  line: { planKey: string; price: bigint },
  lineSeats: readonly DemoSeat[],
  year: number,
  throughMonth: number,
): bigint {
  let total = 0n;
  const plan = seatHistoryOf(ctx, subKey, line.planKey);
  for (let month = 1; month <= throughMonth; month++) {
    const win = monthWindow(year, month);
    if (start > win.end) continue;
    const activeFrom = start > win.start ? start : win.start;
    const activeDays = win.days - Number(activeFrom.slice(8, 10)) + 1;
    const qty = BigInt(seatsInMonthFromPlan(plan, `${year}-${String(month).padStart(2, '0')}`));
    const paidDays = BigInt(activeDays) * qty;
    const heldDays = heldDaysInMonth(ctx, lineSeats, activeFrom, win);
    const idleDays = paidDays > heldDays ? paidDays - heldDays : 0n;
    total += roundHalfAway(idleDays * line.price, BigInt(win.days));
  }
  return total;
}

function subscriptionLines(sub: DemoSubscription): Array<{ planKey: string; price: bigint }> {
  if (sub.lines) {
    return sub.lines.map((line) => ({
      planKey: line.plan,
      price: BigInt(line.monthlyUnitPrice.amount),
    }));
  }
  return [{ planKey: subscriptionPrimaryPlan(sub), price: BigInt(subscriptionMonthlyPriceOf(sub)) }];
}

/**
 * Total shared-pool idle seat cost across months 1..throughMonth of `year` (SPEC A11).
 * Mirrors `poolPeriodMonthCost` half-away rounding per line-month; only subscriptions with baseline holders participate.
 */
export function idleCostOf(ctx: SeedCtx, year: number, throughMonth: number): number {
  if (throughMonth < 1) return 0;
  let total = 0n;
  for (const sub of ctx.fixture.subscriptions) {
    const seats = ctx.fixture.seats.filter((seat) => seat.subscription === sub.key);
    if (seats.length === 0) continue;
    const start = subscriptionStartDate(ctx, sub);
    const lines = subscriptionLines(sub);
    for (let index = 0; index < lines.length; index++) {
      total += lineIdleCost(ctx, sub.key, start, lines[index], index === 0 ? seats : [], year, throughMonth);
    }
  }
  return Number(total);
}

/** Current-year shared pool reserve sized for the seed day (SPEC A11): January keeps fixture reserve, Feb+ targets 90% utilization. */
export function poolReserveFor(ctx: SeedCtx): number {
  const closed = lastClosedMonth(ctx.today);
  if (closed < 1) return Number(ctx.fixture.cycle.sharedPoolReserve);
  const year = Number(ctx.today.slice(0, 4));
  const idle = idleCostOf(ctx, year, closed);
  return roundUpTo(Math.ceil(idle / 0.9), 100_000);
}
