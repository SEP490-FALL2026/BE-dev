import {
  collectLineCycles,
  toPricedLineOfPlan,
  withLinePriceSource,
  type LinePriceRow,
} from '../subscription-priced.repo';

describe('a K4 plan priced through a subscription line', () => {
  it('VD-E3c: classifies a monthly term row as a one-time price and cycle', async () => {
    const row: LinePriceRow = {
      id: 'line',
      planId: 'plan',
      monthlyUnitPriceMinor: 2_000_000n,
      plan: { provisioningType: 'K4', referenceCommitmentMonths: null },
      subscription: {
        id: 'subscription',
        planId: 'plan',
        kind: 'TERM',
        startDate: new Date('2026-12-01'),
        isPrimaryForPlan: true,
        unitPriceMinor: 2_000_000n,
        unitPriceCurrency: 'VND',
        monthlyUnitPriceMinor: 2_000_000n,
        priceReportingMinor: 2_000_000n,
        priceReportingCurrency: 'VND',
        billingCycle: 'MONTHLY',
        allowsMidTermReduction: false,
      },
    };
    expect(toPricedLineOfPlan(withLinePriceSource(row)).priceKind).toBe('ONE_TIME');

    const cycles = new Map<string, 'MONTHLY' | 'ANNUAL' | 'OTHER' | 'ONE_TIME'>();
    await collectLineCycles(
      { subscriptionLine: { findMany: () => Promise.resolve([row]) } },
      ['plan'],
      '2026-12-29',
      cycles,
    );
    expect(cycles.get('plan')).toBe('ONE_TIME');
  });
});
