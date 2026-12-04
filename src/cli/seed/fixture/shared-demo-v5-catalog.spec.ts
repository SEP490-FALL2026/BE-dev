import { dayOffset } from '../demo-dates';
import type { DemoRunContext } from '../demo-run.types';
import { subscriptionTerms } from '../steps/catalog.steps';
import { RETIRED_APPLICATIONS_V5, SHARED_DEMO_V5_CATALOG as C } from './shared-demo-v5/catalog';
import { SEATS_V5 as SHARED_DEMO_V5_SEATS } from './shared-demo-v5/seats';
import { SERVICE_V5 as SHARED_DEMO_V5_SERVICE } from './shared-demo-v5/service';

/** The days before the payment day of a plan by the month that its point of adjustment opens (the default of the windows). */
const MONTHLY_ADJUSTMENT_DAYS = 7;

/** The catalog the company works with: SEED-TABLE §2 counts these; the application IT stopped using is the one beside them (§3.12). */
const live = () => C.applications.filter((app) => !RETIRED_APPLICATIONS_V5.includes(app.key));
const plans = () => live().flatMap((app) => app.plans);

describe('shared dataset v5: the catalog (SEED-TABLE §2)', () => {
  it('has 12 active SaaS applications and 15 plans, including two collector-only K1 plans', () => {
    expect(live()).toHaveLength(12);
    expect(C.applications.every((app) => app.kind === 'SAAS')).toBe(true);
    expect(C.applications.flatMap((app) => app.plans).some((plan) => plan.provisioningType === 'K5')).toBe(false);
    expect(plans()).toHaveLength(15);
  });

  it('adds one application IT stopped using, outside the 10, with no subscription and no seat (SEED-TABLE §3.12)', () => {
    const retired = C.applications.filter((app) => RETIRED_APPLICATIONS_V5.includes(app.key));
    expect(retired.map((app) => app.key)).toEqual(['skype']);
    expect(C.applications).toHaveLength(13);
    const retiredPlans = retired.flatMap((app) => app.plans.map((plan) => plan.key));
    expect(retiredPlans.length).toBeGreaterThan(0);
    for (const plan of retiredPlans) {
      expect(C.subscriptions.some((s) => s.plan === plan || s.lines?.some((line) => line.plan === plan))).toBe(false);
      expect(C.lots.some((lot) => lot.plan === plan)).toBe(false);
    }
  });

  it.each([
    ['antigravity', 'Google Antigravity', 'Google', 'antigravity-ai-pro'],
    ['claude', 'Claude', 'Anthropic', 'claude-code'],
  ])(
    'maps collector application %s to one K1 plan without subscriptions or seats',
    (key, name, vendorName, planKey) => {
      const app = C.applications.find((candidate) => candidate.key === key);
      expect(app).toMatchObject({ name, vendorName, functionalGroup: 'Trợ lý AI' });
      expect(app?.plans).toEqual([expect.objectContaining({ key: planKey, provisioningType: 'K1' })]);
      expect(C.subscriptions.some((subscription) => subscription.plan === planKey)).toBe(false);
      expect(C.lots.some((lot) => lot.plan === planKey)).toBe(false);
    },
  );

  it('has 10 K2 subscriptions (one per K2 plan) and 2 K4 lots', () => {
    expect(C.subscriptions.filter((s) => s.kind === 'TERM')).toHaveLength(10);
    expect(plans().filter((p) => p.provisioningType === 'K2')).toHaveLength(10);
    expect(C.lots).toHaveLength(2);
  });

  it('gives each functional group a name the installation writes', () => {
    for (const app of C.applications) expect(app.functionalGroup).toEqual(expect.any(String));
  });

  it('puts the seat price of each subscription in dong (SEED-TABLE §2, rounded from list price)', () => {
    const price = (plan: string) => C.subscriptions.find((s) => s.plan === plan)!.unitPrice!.amount;
    expect(price('m365-business-standard')).toBe('320000');
    expect(price('zoom-workplace-pro')).toBe('400000');
    expect(price('adobe-cc-all-apps')).toBe('1500000');
  });

  it('gives each functional group one of the seven standard names (QĐ-111d)', () => {
    const standard = new Set([
      'Trợ lý AI',
      'Thiết kế & sáng tạo',
      'Lập trình & kỹ thuật',
      'Văn phòng & cộng tác',
      'Chuyên ngành',
      'Khác',
      'Liên lạc (email, chat, họp)',
    ]);
    for (const app of C.applications) expect(standard.has(app.functionalGroup)).toBe(true);
  });

  it('buys on each subscription the seats of SEED-TABLE §2 (column "Mua"): the baseline seats plus the free ones', () => {
    const bought: Record<string, number> = {
      'm365-business-standard': 12,
      'gws-business-standard': 10,
      'slack-pro': 10,
      'zoom-workplace-pro': 6,
      'figma-professional': 8,
      'canva-teams': 6,
      'github-team': 8,
      'adobe-cc-all-apps': 4,
      'jira-standard': 8,
      'chatgpt-team': 5,
    };
    for (const [plan, quantity] of Object.entries(bought)) {
      const s = C.subscriptions.find((candidate) => candidate.plan === plan)!;
      const baseline = SHARED_DEMO_V5_SEATS.filter((seat) => seat.subscription === s.key).length;
      expect([plan, baseline + s.freeAfterBaseline]).toEqual([plan, quantity]);
    }
  });

  describe.each(['2026-11-30', '2026-12-01', '2026-12-15', '2027-03-10'])('with the seed run on %s', (today) => {
    const ctx = {
      fixture: { seats: SHARED_DEMO_V5_SEATS },
      today,
      ids: { plans: new Map() },
    } as unknown as DemoRunContext;
    const year = Number(today.slice(0, 4));
    /** SEED-TABLE §0: nothing paid ends before max(30/12 of the year, D0 + 45). */
    const floor = [`${year}-12-30`, dayOffset(today, 45)].sort().pop()!;

    it('keeps the end date of every subscription at or after max(30/12, D0 + 45) (SEED-TABLE §0)', () => {
      for (const s of C.subscriptions) {
        const terms = subscriptionTerms(ctx, s) as { endDate?: string };
        expect([s.key, terms.endDate! >= floor]).toEqual([s.key, true]);
      }
    });

    it('keeps the payment day inside the period: never after the day that follows its end', () => {
      for (const s of C.subscriptions) {
        const terms = subscriptionTerms(ctx, s) as { endDate: string; renewalDate?: string };
        expect([s.key, (terms.renewalDate ?? terms.endDate) <= dayOffset(terms.endDate, 1)]).toEqual([s.key, true]);
      }
    });

    it('opens no point of adjustment yet on a subscription that has none to record: the point is 7 days before the payment day (Q-S6 A)', () => {
      // Only the subscription whose result the dataset records (SBF-20) is at its point; every other one is still before it.
      const recorded = new Set(SHARED_DEMO_V5_SERVICE.renewals.map((renewal) => renewal.subscription));
      expect([...recorded]).toEqual(['zoom']);
      for (const s of C.subscriptions.filter((candidate) => !recorded.has(candidate.key))) {
        const payment = (subscriptionTerms(ctx, s) as { renewalDate?: string }).renewalDate;
        if (payment === undefined) continue;
        expect([s.key, dayOffset(payment, -MONTHLY_ADJUSTMENT_DAYS) > today]).toEqual([s.key, true]);
      }
    });
  });
});
