import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import {
  SubscriptionDatesInvalidError,
  SubscriptionPerpetualHasNoTermError,
  SubscriptionPerpetualNeedsLicensedApplicationError,
  SubscriptionPlanHasNoSubscriptionError,
} from './subscription.errors';
import { toSubscriptionApiException } from './subscription.http-errors';

function expectSubCode(fn: () => unknown, ErrorClass: new (...args: never[]) => Error, code: string): unknown {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(ErrorClass);
  const mapped = toSubscriptionApiException(caught);
  expect(mapped).toBeInstanceOf(ApiException);
  expect((mapped as ApiException).getResponse()).toMatchObject({ code });
  return caught;
}
import {
  alertDates,
  assertSubscriptionShape,
  declaredStateOf,
  deriveNotice,
  isStaleEdit,
  missingData,
  nextStateOf,
  noticeWarnings,
  sameUnitPrice,
  subscriptionStatusOf,
} from './subscription.policy';

const none = { noticeDeadline: null, noticePeriodDays: null, renewalDate: null, endDate: null, autoRenew: false };

describe('deriveNotice (US-04-03: the table that picks the milestone)', () => {
  it('AC-1: a declared deadline is used, whatever else is known', () => {
    expect(
      deriveNotice({ kind: 'TERM', ...none, noticeDeadline: '2026-12-01', renewalDate: '2026-12-31', autoRenew: true }),
    ).toEqual({ source: 'DECLARED', deadline: '2026-12-01', baseDate: '2026-12-01' });
    expect(
      deriveNotice({
        kind: 'TERM',
        ...none,
        noticeDeadline: '2026-12-01',
        noticePeriodDays: 30,
        renewalDate: '2026-12-31',
      }),
    ).toMatchObject({ source: 'DECLARED', deadline: '2026-12-01' });
  });

  it('AC-2: no deadline but a notice period infers the deadline from the renewal date, marked unconfirmed', () => {
    expect(deriveNotice({ kind: 'TERM', ...none, noticePeriodDays: 30, renewalDate: '2026-12-31' })).toEqual({
      source: 'INFERRED_UNCONFIRMED',
      deadline: '2026-12-01',
      baseDate: '2026-12-01',
    });
  });

  it('infers from the end date when there is no renewal date', () => {
    expect(deriveNotice({ kind: 'TERM', ...none, noticePeriodDays: 15, endDate: '2026-12-31' })).toMatchObject({
      source: 'INFERRED_UNCONFIRMED',
      deadline: '2026-12-16',
    });
  });

  it('prefers the renewal date to the end date when both are known', () => {
    expect(
      deriveNotice({ kind: 'TERM', ...none, noticePeriodDays: 30, renewalDate: '2027-01-01', endDate: '2026-12-31' }),
    ).toMatchObject({ deadline: '2026-12-02' });
  });

  it('AC-3: auto renewal with no deadline and no notice period is not guessed', () => {
    expect(deriveNotice({ kind: 'TERM', ...none, autoRenew: true, endDate: '2026-12-31' })).toEqual({
      source: 'MISSING',
      deadline: null,
      baseDate: null,
    });
  });

  it('AC-7: no deadline, no notice period and no auto renewal take the end date as the base', () => {
    expect(deriveNotice({ kind: 'TERM', ...none, endDate: '2026-12-31' })).toEqual({
      source: 'BY_END_DATE',
      deadline: null,
      baseDate: '2026-12-31',
    });
  });

  it('AC-12: nothing at all is not guessed either', () => {
    expect(deriveNotice({ kind: 'TERM', ...none })).toEqual({ source: 'MISSING', deadline: null, baseDate: null });
  });

  it('a notice period with no date to count from cannot be inferred and counts as nothing known', () => {
    expect(deriveNotice({ kind: 'TERM', ...none, noticePeriodDays: 30 })).toMatchObject({ source: 'MISSING' });
    expect(deriveNotice({ kind: 'TERM', ...none, noticePeriodDays: 30, autoRenew: true })).toMatchObject({
      source: 'MISSING',
    });
  });

  it('AC-8: a perpetual purchase has no milestone and nothing to warn about', () => {
    expect(deriveNotice({ kind: 'PERPETUAL', ...none })).toEqual({
      source: 'NOT_APPLICABLE',
      deadline: null,
      baseDate: null,
    });
  });
});

describe('noticeWarnings', () => {
  it('warns about the data quality only when the source is missing', () => {
    expect(noticeWarnings('MISSING')).toEqual(['NO_ALERT_ANCHOR']);
    for (const source of ['DECLARED', 'INFERRED_UNCONFIRMED', 'BY_END_DATE', 'NOT_APPLICABLE'] as const) {
      expect(noticeWarnings(source)).toEqual([]);
    }
  });
});

describe('alertDates', () => {
  it('a plan by the year: the point of adjustment, then the red alert', () => {
    expect(alertDates({ point: '2026-11-01', redAlertOn: '2026-11-24' })).toEqual(['2026-11-01', '2026-11-24']);
  });

  it('a plan by the month: the point of adjustment only, it has no red alert', () => {
    expect(alertDates({ point: '2026-11-24', redAlertOn: null })).toEqual(['2026-11-24']);
  });

  it('is empty without a point of adjustment', () => {
    expect(alertDates(null)).toEqual([]);
  });
});

describe('missingData (what keeps a subscription a draft)', () => {
  const complete = {
    kind: 'TERM' as const,
    planPricingModel: 'PER_SEAT' as const,
    quantity: 100,
    startDate: '2026-01-01',
    billingCycle: 'ANNUAL',
    hasPrice: true,
  };

  it('is empty when everything a per-seat term subscription needs is there', () => {
    expect(missingData(complete)).toEqual([]);
  });

  it('AC-4: lists everything for a subscription of which only the use is known', () => {
    expect(
      missingData({
        kind: 'TERM',
        planPricingModel: 'PER_SEAT',
        quantity: null,
        startDate: null,
        billingCycle: null,
        hasPrice: false,
      }),
    ).toEqual(['QUANTITY', 'START_DATE', 'BILLING_CYCLE', 'UNIT_PRICE']);
  });

  it('QĐ-111an: no exchange rate is asked for, so none can be missing: a price that is not usable (not in dong, or with no snapshot) lacks the price', () => {
    expect(missingData({ ...complete, hasPrice: false })).toEqual(['UNIT_PRICE']);
  });

  it('a flat-rate plan does not need a quantity', () => {
    expect(missingData({ ...complete, planPricingModel: 'FLAT_RATE', quantity: null })).toEqual([]);
    expect(missingData({ ...complete, planPricingModel: 'CONCURRENT', quantity: null })).toEqual([]);
  });

  it('a perpetual purchase needs a quantity and a purchase date but no billing cycle', () => {
    const perpetual = { ...complete, kind: 'PERPETUAL' as const, billingCycle: null };

    expect(missingData(perpetual)).toEqual([]);
    expect(missingData({ ...perpetual, quantity: null, planPricingModel: 'FLAT_RATE' })).toEqual(['QUANTITY']);
    expect(missingData({ ...perpetual, startDate: null })).toEqual(['START_DATE']);
  });
});

describe('assertSubscriptionShape', () => {
  const term = {
    kind: 'TERM' as const,
    applicationKind: 'SAAS' as const,
    planProvisioningType: 'K2' as const,
    startDate: '2026-01-01' as string | null,
    endDate: '2026-12-31' as string | null,
    renewalDate: null as string | null,
    noticeDeadline: null as string | null,
    noticePeriodDays: null as number | null,
    billingCycle: 'ANNUAL' as string | null,
    autoRenew: false,
    allowsMidTermReduction: false,
  };
  const perpetual = {
    ...term,
    kind: 'PERPETUAL' as const,
    applicationKind: 'LICENSED' as const,
    endDate: null,
    billingCycle: null,
    startDate: '2026-03-15',
  };

  it('accepts a term subscription and a perpetual purchase of licensed software', () => {
    expect(() => assertSubscriptionShape(term)).not.toThrow();
    expect(() => assertSubscriptionShape(perpetual)).not.toThrow();
  });

  it('gives a K5 plan of an internal application no subscription', () => {
    expectSubCode(
      () => assertSubscriptionShape({ ...term, applicationKind: 'INTERNAL', planProvisioningType: 'K5' }),
      SubscriptionPlanHasNoSubscriptionError,
      'SUBSCRIPTION.PLAN_HAS_NO_SUBSCRIPTION',
    );
  });

  it('keeps a perpetual purchase to licensed software or to a K4 plan, the plan bought once (B-5)', () => {
    const saas = { ...perpetual, applicationKind: 'SAAS' as const };
    expectSubCode(
      () => assertSubscriptionShape(saas),
      SubscriptionPerpetualNeedsLicensedApplicationError,
      'SUBSCRIPTION.PERPETUAL_NEEDS_LICENSED_APPLICATION',
    );
    expect(() => assertSubscriptionShape({ ...saas, planProvisioningType: 'K4' })).not.toThrow();
  });

  it.each([
    ['endDate', { endDate: '2027-01-01' }],
    ['renewalDate', { renewalDate: '2027-01-01' }],
    ['noticeDeadline', { noticeDeadline: '2026-12-01' }],
    ['noticePeriodDays', { noticePeriodDays: 30 }],
    ['billingCycle', { billingCycle: 'ANNUAL' }],
    ['autoRenew', { autoRenew: true }],
    ['allowsMidTermReduction', { allowsMidTermReduction: true }],
  ])('AC-8: refuses %s on a perpetual purchase, naming it', (field, extra) => {
    const err = expectSubCode(
      () => assertSubscriptionShape({ ...perpetual, ...extra }),
      SubscriptionPerpetualHasNoTermError,
      'SUBSCRIPTION.PERPETUAL_HAS_NO_TERM',
    );
    expect((err as SubscriptionPerpetualHasNoTermError).fields).toEqual([field]);
  });

  it('names every term field a perpetual purchase carries at once', () => {
    const err = expectSubCode(
      () => assertSubscriptionShape({ ...perpetual, endDate: '2027-01-01', autoRenew: true }),
      SubscriptionPerpetualHasNoTermError,
      'SUBSCRIPTION.PERPETUAL_HAS_NO_TERM',
    );
    expect((err as SubscriptionPerpetualHasNoTermError).fields).toEqual(['endDate', 'autoRenew']);
  });

  it.each([
    ['START_AFTER_END', { startDate: '2027-01-01', endDate: '2026-12-31' }],
    ['RENEWAL_AFTER_END_PLUS_ONE', { endDate: '2026-12-31', renewalDate: '2027-01-02' }],
    ['NOTICE_AFTER_RENEWAL', { renewalDate: '2026-12-01', noticeDeadline: '2026-12-31' }],
  ])('refuses dates out of order: %s', (reason, extra) => {
    const err = expectSubCode(
      () => assertSubscriptionShape({ ...term, ...extra }),
      SubscriptionDatesInvalidError,
      'SUBSCRIPTION.DATES_INVALID',
    );
    expect((err as SubscriptionDatesInvalidError).reason).toBe(reason);
  });

  it('accepts the day after the end for the renewal, and equal dates', () => {
    expect(() => assertSubscriptionShape({ ...term, renewalDate: '2027-01-01' })).not.toThrow();
    expect(() => assertSubscriptionShape({ ...term, startDate: '2026-12-31' })).not.toThrow();
    expect(() =>
      assertSubscriptionShape({ ...term, renewalDate: '2026-12-01', noticeDeadline: '2026-12-01' }),
    ).not.toThrow();
  });
});

describe('what an update of a subscription makes of its state, and when it is a draft (US-04-03)', () => {
  const current = {
    purchasedQuantity: 10 as number | null,
    billingCycle: 'ANNUAL' as string | null,
    startDate: '2026-01-01' as string | null,
    endDate: '2026-12-31' as string | null,
    renewalDate: '2026-12-31' as string | null,
    noticeDeadline: '2026-11-01' as string | null,
    noticePeriodDays: 60 as number | null,
    autoRenew: false,
    allowsMidTermReduction: true,
    commitmentTermMonths: 12 as number | null,
    responsibleItAdminEmployeeId: 'it-1' as string | null,
    vendorMinimumSeats: 3 as number | null,
    isPrimaryForPlan: false,
  };

  it('keeps what the update does not give, and who answers for the subscription whatever it says', () => {
    expect(nextStateOf(current, {})).toEqual(current);
    expect(nextStateOf(current, { responsibleItAdminEmployeeId: 'it-2' } as never)).toEqual(current);
  });

  it('updates the terms and keeps the quantity, primary flag and responsible admin', () => {
    const next = {
      purchasedQuantity: 12,
      billingCycle: 'MONTHLY',
      startDate: '2026-02-01',
      endDate: null,
      renewalDate: null,
      noticeDeadline: null,
      noticePeriodDays: null,
      autoRenew: true,
      allowsMidTermReduction: false,
      commitmentTermMonths: 1,
      vendorMinimumSeats: null,
      isPrimaryForPlan: true,
    };
    expect(nextStateOf(current, next)).toEqual({
      ...next,
      purchasedQuantity: current.purchasedQuantity,
      isPrimaryForPlan: current.isPrimaryForPlan,
      responsibleItAdminEmployeeId: 'it-1',
    });
  });

  it('is the same price when no price is given, or the amount and the currency are those recorded', () => {
    expect(sameUnitPrice({ amountMinor: 100n, currency: 'USD' }, null)).toBe(true);
    expect(sameUnitPrice(null, null)).toBe(true);
    expect(sameUnitPrice({ amountMinor: 100n, currency: 'USD' }, { amountMinor: 100n, currency: 'USD' })).toBe(true);
    expect(sameUnitPrice({ amountMinor: 100n, currency: 'USD' }, { amountMinor: 120n, currency: 'USD' })).toBe(false);
    expect(sameUnitPrice({ amountMinor: 100n, currency: 'USD' }, { amountMinor: 100n, currency: 'VND' })).toBe(false);
    expect(sameUnitPrice(null, { amountMinor: 100n, currency: 'USD' })).toBe(false);
  });

  const whole = {
    purchasedQuantity: 5,
    startDate: '2026-01-01',
    billingCycle: 'ANNUAL',
    unitPrice: { currency: 'VND' },
    priceSnapshot: {},
  };

  it('is active when nothing keeps it a draft, and a draft when anything does', () => {
    expect(subscriptionStatusOf({ pricingModel: 'PER_SEAT' }, 'TERM', whole)).toBe('ACTIVE');
    expect(subscriptionStatusOf({ pricingModel: 'PER_SEAT' }, 'TERM', { ...whole, purchasedQuantity: null })).toBe(
      'DRAFT',
    );
    expect(subscriptionStatusOf({ pricingModel: 'FLAT_RATE' }, 'TERM', { ...whole, purchasedQuantity: null })).toBe(
      'ACTIVE',
    );
    expect(subscriptionStatusOf({ pricingModel: 'FLAT_RATE' }, 'TERM', { ...whole, priceSnapshot: null })).toBe(
      'DRAFT',
    );
  });

  it('QĐ-111an: stays a draft while the price is one an earlier release left in dollars', () => {
    expect(
      subscriptionStatusOf({ pricingModel: 'PER_SEAT' }, 'TERM', { ...whole, unitPrice: { currency: 'USD' } }),
    ).toBe('DRAFT');
  });
});

describe('what a declared subscription starts as (US-04-03)', () => {
  it('has nothing recorded and the two choices off when the declaration gives nothing', () => {
    expect(declaredStateOf({})).toEqual({
      purchasedQuantity: null,
      billingCycle: null,
      commitmentTermMonths: null,
      startDate: null,
      endDate: null,
      renewalDate: null,
      noticeDeadline: null,
      noticePeriodDays: null,
      autoRenew: false,
      allowsMidTermReduction: false,
      responsibleItAdminEmployeeId: null,
      vendorMinimumSeats: null,
      isPrimaryForPlan: false,
    });
  });

  it('keeps what the declaration gives', () => {
    const given = {
      purchasedQuantity: 5,
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      renewalDate: '2026-12-31',
      noticeDeadline: '2026-11-01',
      noticePeriodDays: 60,
      autoRenew: true,
      allowsMidTermReduction: true,
      responsibleItAdminEmployeeId: 'it-1',
      vendorMinimumSeats: 3,
    };
    expect(declaredStateOf(given)).toEqual({ ...given, isPrimaryForPlan: false });
  });
});

it('isStaleEdit: stale only when a read is named and the row moved on, to the millisecond', () => {
  expect([undefined, new Date(1), new Date(0)].map((r) => isStaleEdit(r, new Date(1)))).toEqual([false, false, true]);
});
