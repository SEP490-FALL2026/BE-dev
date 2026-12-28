import { addMonths, dayOffset } from '../../../src/cli/seed/demo-dates';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { INVOICE_PERIOD_SEEDS } from '../../../src/cli/seed/fixture/shared-demo-v5/invoice-period';
import { subscriptionStartDate } from '../../../src/cli/seed/steps/catalog.steps';
import { subscriptionPaymentPeriods } from '../../../src/modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy';
import { seedCalendarHarness } from '../../support/seed-calendar-harness';

describe.each(['2027-01-15', '2027-01-28'])('VD-L1 fresh seed on %s', (day) => {
  const h = seedCalendarHarness(`${day}T03:00:00Z`);

  beforeAll(h.start, 300000);
  afterAll(h.close);

  it('applies without partial invoice periods', async () => {
    const outcome = await h.run('apply');

    expect(h.refusalOf(outcome)).toBe('not refused');
    const report = 'refused' in outcome ? null : outcome.report;
    expect(report?.steps.filter(({ detail }) => detail?.startsWith('partial'))).toEqual([]);
    expect(report?.steps.find(({ key }) => key === 'demo.invoice-period-tasks')).toMatchObject({ status: 'done' });
  }, 600000);
});

it('VD-L1 has the two GitHub invoice periods on every day of 2027', () => {
  const subscription = SHARED_DEMO_V5.subscriptions.find(({ key }) => key === 'github')!;
  const github = INVOICE_PERIOD_SEEDS.find(({ subscriptionKey }) => subscriptionKey === 'github')!;
  for (let offset = 0; offset < 365; offset += 1) {
    const today = dayOffset('2027-01-01', offset);
    const currentMonth = today.slice(0, 7);
    const lastMonth = addMonths(`${currentMonth}-01`, -1).slice(0, 7);
    const missing = subscriptionPaymentPeriods({
      billingCycle: 'MONTHLY',
      startDate: subscriptionStartDate({ today }, subscription),
      endDate: null,
      renewalDate: dayOffset(today, subscription.renewalInDays ?? 0),
      autoRenew: true,
      notBefore: dayOffset(today, -github.backdateDays),
      until: today,
    }).filter(({ serviceMonth }) => ![currentMonth, lastMonth].includes(serviceMonth.slice(0, 7)));
    expect(missing.map(({ serviceMonth }) => serviceMonth.slice(0, 7))).toEqual(
      [-3, -2].map((months) => addMonths(`${currentMonth}-01`, months).slice(0, 7)),
    );
  }
});
