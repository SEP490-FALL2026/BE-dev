import { addMonths, dayOffset } from '../demo-dates';
import { yearOf } from '../demo-step-kit';
import type { DemoRunContext } from '../demo-run.types';
import type { DemoSeat, DemoSubscription, DemoSubscriptionLine } from '../fixture/demo-fixture.types';
import { HIRE_DAYS_AGO } from './organization.steps';

/** What the dates of a subscription are counted from: the day of the seed. */
export type DatedContext = Pick<DemoRunContext, 'today'>;

/** The date fields of a subscription, by the name the API takes. */
export type Dates = Record<string, string>;

/** Seats are granted this many days ago unless the fixture says otherwise: past the 90-day tier of the optimization rules. */
const DEFAULT_GRANTED_DAYS_AGO = 130;

/** Whether a fixture subscription covers `planKey` (either single-line `plan` or inside `lines[]`). */
export function subscriptionHasPlan(subscription: DemoSubscription, planKey: string): boolean {
  return subscription.plan === planKey || Boolean(subscription.lines?.some((line) => line.plan === planKey));
}

/** Primary plan key of a fixture subscription (its single plan, or its first line). */
export function subscriptionPrimaryPlan(subscription: DemoSubscription): string {
  return subscription.plan ?? subscription.lines?.[0]?.plan ?? '';
}

/** Monthly unit price in dong for `planKey` on `subscription` (`lines[]` first, else `unitPrice` divided by 12 half-away for annual). */
export function subscriptionMonthlyPriceOf(subscription: DemoSubscription, planKey?: string): number {
  const line = planKey ? subscription.lines?.find((candidate) => candidate.plan === planKey) : subscription.lines?.[0];
  if (line) return Number(line.monthlyUnitPrice.amount);
  const amount = Number(subscription.unitPrice?.amount ?? 0);

  return subscription.billingCycle === 'ANNUAL' ? Math.floor((amount + 6) / 12) : amount;
}

/** Seats the baseline files put in the subscription, counted from the fixture. */
export function baselineSeatsOf(ctx: Pick<DemoRunContext, 'fixture'>, subscriptionKey: string): number {
  return ctx.fixture.seats.filter((seat) => seat.subscription === subscriptionKey).length;
}

export function lineQuantityOf(
  ctx: Pick<DemoRunContext, 'fixture'>,
  subscriptionKey: string,
  line: DemoSubscriptionLine,
  index: number,
): number {
  if (line.quantity !== undefined) return line.quantity;

  return (index === 0 ? baselineSeatsOf(ctx, subscriptionKey) : 0) + (line.freeAfterBaseline ?? 0);
}

/** What is bought: the baseline seats and the free ones, the sum of `lines[]`, or the number the fixture names for a plan with no baseline file. */
export function purchasedQuantityOf(ctx: Pick<DemoRunContext, 'fixture'>, subscription: DemoSubscription): number {
  if (subscription.lines) {
    return subscription.lines.reduce(
      (total, line, index) => total + lineQuantityOf(ctx, subscription.key, line, index),
      0,
    );
  }

  return subscription.quantity ?? baselineSeatsOf(ctx, subscription.key) + subscription.freeAfterBaseline;
}

/**
 * Nothing paid ends before the later of 30 December of the year and 45 days from the day of the seed: a dataset made late in the year would
 * otherwise show subscriptions that end within weeks, which the demo is not about.
 */
function endFloorOf(ctx: DatedContext): string {
  const { year } = yearOf(ctx);
  const fixed = `${year}-12-30`;
  const later = dayOffset(ctx.today, 45);

  return later > fixed ? later : fixed;
}

function monthlyStartDate(ctx: DatedContext, year: number, subscription: DemoSubscription): string {
  if (subscription.history === 'SEED_MONTH') return `${ctx.today.slice(0, 7)}-01`;
  if (subscription.history) {
    const startYear = year - subscription.history.yearsAgo;
    return `${startYear}-${String(subscription.history.month).padStart(2, '0')}-01`;
  }
  // Keep enough paid history for the prior-month stock review and the 90-day usage cases, including after a year change.
  const shifted = `${dayOffset(ctx.today, -95).slice(0, 7)}-01`;
  return subscription.startMonthsAgo === undefined
    ? shifted
    : addMonths(`${ctx.today.slice(0, 7)}-01`, -subscription.startMonthsAgo);
}

/**
 * Monthly plans keep the same history across January. The payment day can extend the period beyond the end of the current year.
 */
export function monthlyDates(ctx: DatedContext, subscription: DemoSubscription): Dates {
  const { year, lastDay } = yearOf(ctx);
  const floor = endFloorOf(ctx);
  const startDate = monthlyStartDate(ctx, year, subscription);
  const dates = { startDate, endDate: lastDay < floor ? floor : lastDay };
  if (subscription.renewalInDays === undefined) return dates;
  const renewalDate = dayOffset(ctx.today, subscription.renewalInDays);
  const beforeRenewal = dayOffset(renewalDate, -1);
  const stretched = renewalDate > `${year + 1}-01-01` && beforeRenewal > dates.endDate ? beforeRenewal : dates.endDate;

  return { ...dates, renewalDate, endDate: stretched };
}

/** The days of an annual plan: the 12 months before the renewal day, and the deadline to cancel when the fixture declares one. */
export function annualDates(ctx: DatedContext, subscription: DemoSubscription): Dates {
  const { year } = yearOf(ctx);
  if (subscription.renewalInDays === undefined) return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  const renewalDate = dayOffset(ctx.today, subscription.renewalInDays);

  return {
    startDate: addMonths(renewalDate, -12),
    endDate: dayOffset(renewalDate, -1),
    renewalDate,
    ...(subscription.noticeDeadlineInDays === undefined
      ? {}
      : { noticeDeadline: dayOffset(ctx.today, subscription.noticeDeadlineInDays) }),
  };
}

/** The day a subscription starts: the first day the seats of the pool exist, so no seat of it is granted before. */
export function subscriptionStartDate(ctx: DatedContext, subscription: DemoSubscription): string {
  if (subscription.withoutDates) return dayOffset(ctx.today, -200);

  return (subscription.billingCycle === 'ANNUAL' ? annualDates(ctx, subscription) : monthlyDates(ctx, subscription))
    .startDate;
}

/**
 * The day a seat of the baseline was granted: the days of the seat before today, but never before the subscription starts (the annual ones of the
 * dataset start late in the year) nor before the person was hired.
 */
export function grantedOnOf(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, seat: DemoSeat): string {
  const subscription = ctx.fixture.subscriptions.find((candidate) => candidate.key === seat.subscription);
  const holder = ctx.fixture.people.find((person) => person.code === seat.holder);
  const floors = [
    dayOffset(ctx.today, -(holder?.hireDaysAgo ?? HIRE_DAYS_AGO)),
    ...(subscription ? [subscriptionStartDate(ctx, subscription)] : []),
  ];
  if (subscription?.history) {
    if (seat.grantedDaysAgo !== undefined) floors.push(dayOffset(ctx.today, -seat.grantedDaysAgo));
    return floors.reduce((latest, day) => (day > latest ? day : latest));
  }
  const wanted = dayOffset(ctx.today, -(seat.grantedDaysAgo ?? DEFAULT_GRANTED_DAYS_AGO));

  return [wanted, ...floors].reduce((latest, day) => (day > latest ? day : latest));
}
