import { roundHalfAway } from '../../../core/seat-month-cost';
import { addMonths, dayOffset, daysBetween } from '../demo-dates';
import type { DemoRunContext } from '../demo-run.types';
import type { DemoSubscription } from '../fixture/demo-fixture.types';
import {
  grantedOnOf,
  lineQuantityOf,
  purchasedQuantityOf,
  subscriptionMonthlyPriceOf,
  subscriptionPrimaryPlan,
  subscriptionStartDate,
} from './subscription-facts.policy';

type SeedCtx = Pick<DemoRunContext, 'fixture' | 'today'>;

export interface SeatHistoryPlan {
  opening: number;
  steps: { effectiveOn: string; delta: number }[];
}

const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

function currentLineQuantity(ctx: Pick<DemoRunContext, 'fixture'>, sub: DemoSubscription, planKey: string): number {
  if (sub.lines) {
    const index = sub.lines.findIndex((line) => line.plan === planKey);
    return index >= 0 ? lineQuantityOf(ctx, sub.key, sub.lines[index], index) : 0;
  }
  return purchasedQuantityOf(ctx, sub);
}

const nextMonthOf = (month: string): string => {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

function holdersInMonth(seatRanges: ReadonlyArray<{ granted: string; end: string | null }>, month: string): number {
  const year = Number(month.slice(0, 4));
  const monthNum = Number(month.slice(5, 7));
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-${String(daysInMonth(year, monthNum)).padStart(2, '0')}`;
  let count = 0;
  for (const seat of seatRanges) {
    if (seat.granted > monthEnd) continue;
    if (seat.end !== null && seat.end <= monthStart) continue;
    count += 1;
  }
  return count;
}

/**
 * Historical seat trajectory for one subscription line (SPEC A3): steps up monotonically with holders and reaches the
 * current purchased count on the first day of the month immediately before the seed date.
 */
export function seatHistoryOf(ctx: SeedCtx, subscriptionKey: string, planKey: string): SeatHistoryPlan {
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subscriptionKey);
  if (!sub) return { opening: 0, steps: [] };
  const currentQty = currentLineQuantity(ctx, sub, planKey);
  if (!sub.history || sub.history === 'SEED_MONTH') return { opening: currentQty, steps: [] };

  const startMonth = subscriptionStartDate(ctx, sub).slice(0, 7);
  const priorMonth = addMonths(`${ctx.today.slice(0, 7)}-01`, -1).slice(0, 7);
  if (startMonth > priorMonth) return { opening: currentQty, steps: [] };

  const seatRanges =
    planKey === subscriptionPrimaryPlan(sub)
      ? ctx.fixture.seats
          .filter((seat) => seat.subscription === sub.key)
          .map((seat) => ({
            granted: grantedOnOf(ctx, seat),
            end: seat.endInDays === undefined ? null : dayOffset(ctx.today, seat.endInDays),
          }))
      : [];
  const steps: { effectiveOn: string; delta: number }[] = [];
  let opening = 0;
  let prev = 0;
  for (let month = startMonth; month <= priorMonth; month = nextMonthOf(month)) {
    const qty =
      month === priorMonth ? currentQty : Math.min(currentQty, Math.max(prev, holdersInMonth(seatRanges, month), 1));
    if (month === startMonth) {
      opening = qty;
    } else if (qty > prev) {
      steps.push({ effectiveOn: `${month}-01`, delta: qty - prev });
    }
    prev = qty;
  }
  return { opening, steps };
}

/** Seats paid on `(subscriptionKey, planKey)` during `month` (`YYYY-MM`): opening plus steps on or before day 1. */
export function seatsInMonth(ctx: SeedCtx, subscriptionKey: string, planKey: string, month: string): number {
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subscriptionKey);
  if (!sub) return 0;
  if (!sub.history || sub.history === 'SEED_MONTH') return currentLineQuantity(ctx, sub, planKey);
  const { opening, steps } = seatHistoryOf(ctx, subscriptionKey, planKey);
  const firstOfMonth = `${month}-01`;
  return opening + steps.filter((step) => step.effectiveOn <= firstOfMonth).reduce((sum, step) => sum + step.delta, 0);
}

function closedMonthsOfYear(today: string, year: number): number {
  const seedYear = Number(today.slice(0, 4));
  if (year < seedYear) return 12;
  if (year > seedYear) return 0;
  return Number(today.slice(5, 7)) - 1;
}

function seatMonthSpend(heldFrom: string, until: string | null, price: bigint, year: number, month: number): bigint {
  const mm = String(month).padStart(2, '0');
  const winStart = `${year}-${mm}-01`;
  const nextStart = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const from = heldFrom > winStart ? heldFrom : winStart;
  const to = until !== null && until < nextStart ? until : nextStart;
  const days = Math.max(0, daysBetween(from, to));
  return days > 0 ? roundHalfAway(price * BigInt(days), BigInt(daysInMonth(year, month))) : 0n;
}

function seatYearSpend(
  ctx: SeedCtx,
  seat: SeedCtx['fixture']['seats'][number],
  year: number,
  maxMonth: number,
  plans: ReadonlyMap<string, SeedCtx['fixture']['applications'][number]['plans'][number]>,
): { department: string; amount: bigint } | null {
  const holder = ctx.fixture.people.find((person) => person.code === seat.holder);
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === seat.subscription);
  if (!holder || !sub) return null;
  const planKey = subscriptionPrimaryPlan(sub);
  if (plans.get(planKey)?.provisioningType !== 'K2') return null;

  const granted = grantedOnOf(ctx, seat);
  const subStart = subscriptionStartDate(ctx, sub);
  const heldFrom = granted > subStart ? granted : subStart;
  const until = seat.endInDays === undefined ? null : dayOffset(ctx.today, seat.endInDays);
  const price = BigInt(subscriptionMonthlyPriceOf(sub, planKey));

  let amount = 0n;
  for (let month = 1; month <= maxMonth; month++) amount += seatMonthSpend(heldFrom, until, price, year, month);
  return amount > 0n ? { department: holder.department, amount } : null;
}

/** Total K2 seat-month spend per department for closed months of `year`, using half-away rounding per seat-month. */
export function departmentSpendOf(ctx: SeedCtx, year: number): Map<string, number> {
  const maxMonth = closedMonthsOfYear(ctx.today, year);
  if (maxMonth < 1) return new Map();

  const totals = new Map<string, bigint>();
  const plans = new Map(ctx.fixture.applications.flatMap((app) => app.plans).map((plan) => [plan.key, plan]));
  for (const seat of ctx.fixture.seats) {
    const spent = seatYearSpend(ctx, seat, year, maxMonth, plans);
    if (spent) totals.set(spent.department, (totals.get(spent.department) ?? 0n) + spent.amount);
  }
  return new Map([...totals.entries()].map(([dept, amount]) => [dept, Number(amount)]));
}
