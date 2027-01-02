import { roundHalfAway } from '../../../core/seat-month-cost';
import { addMonths, dayOffset, daysBetween } from '../demo-dates';
import type { DemoRunContext } from '../demo-run.types';
import type { DemoContract, DemoInvoice, DemoSubscription } from '../fixture/demo-fixture.types';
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

export const nextMonthOf = (month: string): string => {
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
  const fullMonth = addMonths(`${ctx.today.slice(0, 7)}-01`, -(sub.history.fullSeatsMonthsAgo ?? 1)).slice(0, 7);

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
      month >= fullMonth ? currentQty : Math.min(currentQty, Math.max(prev, holdersInMonth(seatRanges, month), 1));
    if (month === startMonth) {
      opening = qty;
    } else if (qty > prev) {
      steps.push({ effectiveOn: `${month}-01`, delta: qty - prev });
    }
    prev = qty;
  }
  return { opening, steps };
}

/** Evaluates seats paid during `month` (`YYYY-MM`) from a precomputed `SeatHistoryPlan`. */
export function seatsInMonthFromPlan(plan: SeatHistoryPlan, month: string): number {
  const firstOfMonth = `${month}-01`;
  let total = plan.opening;
  for (const step of plan.steps) {
    if (step.effectiveOn <= firstOfMonth) total += step.delta;
  }
  return total;
}

/** Seats paid on `(subscriptionKey, planKey)` during `month` (`YYYY-MM`): opening plus steps on or before day 1. */
export function seatsInMonth(ctx: SeedCtx, subscriptionKey: string, planKey: string, month: string): number {
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subscriptionKey);
  if (!sub) return 0;
  if (!sub.history || sub.history === 'SEED_MONTH') return currentLineQuantity(ctx, sub, planKey);
  return seatsInMonthFromPlan(seatHistoryOf(ctx, subscriptionKey, planKey), month);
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
  if (!holder?.department || !sub) return null;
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

/** Contract effectiveFrom with history (SPEC A3, D02-7): min(D0 - 200, earliest attached subscription startDate). */
export function contractEffectiveFrom(ctx: SeedCtx, spec: DemoContract): string {
  let effectiveFrom = dayOffset(ctx.today, -200);
  if (!ctx.fixture.subscriptions.some((sub) => Boolean(sub.history))) return effectiveFrom;
  for (const key of spec.subscriptions) {
    const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === key);
    if (!sub) throw new Error(`The fixture has no subscription ${key}`);
    const start = subscriptionStartDate(ctx, sub);
    if (start < effectiveFrom) effectiveFrom = start;
  }
  return effectiveFrom;
}

/** Calendar month (`YYYY-MM`) shifted by `offset` calendar months from D0's month. */
export const invoiceMonthOf = (ctx: Pick<DemoRunContext, 'today'>, offset = 0): string =>
  offset === 0 ? ctx.today.slice(0, 7) : addMonths(`${ctx.today.slice(0, 7)}-01`, offset).slice(0, 7);

/** Seat quantities for a historical subscription invoice in `month` (per line for multi-line subscriptions). */
export function subscriptionMonthQuantities(
  ctx: SeedCtx,
  sub: DemoSubscription,
  month: string,
): { quantity: number; lineQuantities?: number[] } {
  if (!sub.history) return { quantity: purchasedQuantityOf(ctx, sub) };
  if (sub.lines && sub.lines.length >= 2) {
    const lineQuantities = sub.lines.map((line) => seatsInMonth(ctx, sub.key, line.plan, month));
    return { quantity: lineQuantities.reduce((sum, q) => sum + q, 0), lineQuantities };
  }
  return { quantity: seatsInMonth(ctx, sub.key, subscriptionPrimaryPlan(sub), month) };
}

/** Builds a MANUAL foreign-currency exchange block when `sub.originalPrice` is non-VND (e.g. GitHub 4.00 USD). */
export function subscriptionExchangeFor(
  sub: DemoSubscription,
  quantity: number,
  rateDate: string,
): DemoInvoice['exchange'] | undefined {
  if (!sub.originalPrice || sub.originalPrice.currency === 'VND') return undefined;
  const unitVnd = Number(sub.unitPrice?.amount ?? subscriptionMonthlyPriceOf(sub, undefined));
  const unitOrig = Number(sub.originalPrice.amount);
  const rate = String(Math.round(unitVnd / unitOrig));
  const netOriginalAmount = ((Math.round(unitOrig * 100) * quantity) / 100).toFixed(2);
  return {
    currency: sub.originalPrice.currency,
    rate,
    rateDate,
    source: 'MANUAL',
    unitPriceAmount: sub.originalPrice.amount,
    netOriginalAmount,
  };
}

/**
 * Paid prior service periods seeded in `demo.purchase-invoices` (W10-HIST / L98-HIST).
 * GitHub and Jira keep the unpaid periods used by `demo.invoice-period-tasks`; Claude has no prior charges.
 */
export function historicalInvoiceSpecs(ctx: SeedCtx): DemoInvoice[] {
  const currentMonth = ctx.today.slice(0, 7);
  const specs: DemoInvoice[] = [];
  const targets = [
    { subKey: 'github', offset: -1, prefix: 'W10' },
    { subKey: 'chatgpt', offset: -2, prefix: 'W10' },
    { subKey: 'google-workspace', offset: -2, prefix: 'W10' },
    ...['canva', 'figma', 'm365'].flatMap((subKey) => [-3, -2].map((offset) => ({ subKey, offset, prefix: 'L98' }))),
    ...['chatgpt', 'google-workspace'].map((subKey) => ({ subKey, offset: -3, prefix: 'L98' })),
  ];
  for (const { subKey, offset, prefix } of targets) {
    const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subKey);
    if (!sub || sub.billingCycle !== 'MONTHLY') continue;
    const month = invoiceMonthOf(ctx, offset);
    if (month < subscriptionStartDate(ctx, sub).slice(0, 7) || month >= currentMonth) continue;
    const { quantity, lineQuantities } = subscriptionMonthQuantities(ctx, sub, month);
    const exchange = subscriptionExchangeFor(sub, quantity, ctx.today);
    specs.push({
      number: `${prefix}-HIST-${sub.key.toUpperCase()}-${month.replace('-', '')}`,
      subscription: sub.key,
      quantity,
      ...(lineQuantities ? { lineQuantities } : {}),
      ...(exchange ? { exchange } : {}),
      serviceMonthOffset: offset,
      target: 'CONFIRMED',
    });
  }
  return specs;
}
