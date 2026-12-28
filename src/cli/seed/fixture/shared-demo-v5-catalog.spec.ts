import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dayOffset } from '../demo-dates';
import type { DemoRunContext } from '../demo-run.types';
import { subscriptionTerms } from '../steps/catalog.steps';
import { RETIRED_APPLICATIONS_V5, SHARED_DEMO_V5_CATALOG as C } from './shared-demo-v5/catalog';
import { DOCUMENTS_V5 } from './shared-demo-v5/documents';
import { SEATS_V5 as SHARED_DEMO_V5_SEATS } from './shared-demo-v5/seats';
import { SERVICE_V5 as SHARED_DEMO_V5_SERVICE } from './shared-demo-v5/service';

/** The days before the payment day of a plan by the month that its point of adjustment opens (the default of the windows). */
const MONTHLY_ADJUSTMENT_DAYS = 7;

/** The catalog the company works with: SEED-TABLE §2 counts these; the application IT stopped using is the one beside them (§3.12). */
const live = () => C.applications.filter((app) => !RETIRED_APPLICATIONS_V5.includes(app.key));
const plans = () => live().flatMap((app) => app.plans);

describe('shared dataset v5: the catalog (SEED-TABLE §2)', () => {
  it('has 9 active SaaS applications and 17 plans, including one collector-only K1 app, 2-line Figma and Claude K2+K1', () => {
    expect(live()).toHaveLength(9);
    expect(C.applications.every((app) => app.kind === 'SAAS')).toBe(true);
    expect(C.applications.flatMap((app) => app.plans).some((plan) => plan.provisioningType === 'K5')).toBe(false);
    expect(plans()).toHaveLength(17);
  });

  it('adds one application IT stopped using, outside the 9, with no subscription and no seat (SEED-TABLE §3.12)', () => {
    const retired = C.applications.filter((app) => RETIRED_APPLICATIONS_V5.includes(app.key));
    expect(retired.map((app) => app.key)).toEqual(['skype']);
    expect(C.applications).toHaveLength(10);
    const retiredPlans = retired.flatMap((app) => app.plans.map((plan) => plan.key));
    expect(retiredPlans.length).toBeGreaterThan(0);
    for (const plan of retiredPlans) {
      expect(C.subscriptions.some((s) => s.plan === plan || s.lines?.some((line) => line.plan === plan))).toBe(false);
      expect(C.lots.some((lot) => lot.plan === plan)).toBe(false);
    }
  });

  it('maps collector-only application antigravity to one K1 plan without subscriptions or seats, and claude to 2 K2 plans + 1 K1 plan', () => {
    const antigravity = C.applications.find((candidate) => candidate.key === 'antigravity');
    expect(antigravity).toMatchObject({
      name: 'Google Antigravity',
      vendorName: 'Google',
      functionalGroup: 'Trợ lý AI',
    });
    expect(antigravity?.plans).toEqual([
      expect.objectContaining({ key: 'antigravity-ai-pro', provisioningType: 'K1' }),
    ]);
    expect(C.subscriptions.some((subscription) => subscription.plan === 'antigravity-ai-pro')).toBe(false);
    expect(C.lots.some((lot) => lot.plan === 'antigravity-ai-pro')).toBe(false);

    const claude = C.applications.find((candidate) => candidate.key === 'claude');
    expect(claude).toMatchObject({ name: 'Claude', vendorName: 'Anthropic', functionalGroup: 'Trợ lý AI' });
    expect(claude?.plans.map((p) => [p.key, p.provisioningType])).toEqual([
      ['claude-team-standard', 'K2'],
      ['claude-team-premium', 'K2'],
      ['claude-code', 'K1'],
    ]);
    expect(
      C.subscriptions.some((s) => s.plan === 'claude-code' || s.lines?.some((line) => line.plan === 'claude-code')),
    ).toBe(false);
    expect(C.lots.some((lot) => lot.plan === 'claude-code')).toBe(false);
  });

  it('has 9 K2 subscriptions, 12 K2 plans including reference-only ChatGPT Premium, and 2 K4 lots', () => {
    expect(C.subscriptions.filter((s) => s.kind === 'TERM')).toHaveLength(9);
    expect(plans().filter((p) => p.provisioningType === 'K2')).toHaveLength(12);
    expect(C.lots).toHaveLength(2);
  });

  it('keeps the annual Canva subscription separate from the existing Canva period', () => {
    const annual = C.subscriptions.filter((subscription) => subscription.termMonths === 12);
    expect(annual).toEqual([
      expect.objectContaining({ plan: 'canva-business-annual', billingCycle: 'ANNUAL', quantity: 1 }),
    ]);
    expect(C.subscriptions.find(({ key }) => key === 'canva')?.termMonths).toBe(1);
  });

  it('gives each functional group a name the installation writes', () => {
    for (const app of C.applications) expect(app.functionalGroup).toEqual(expect.any(String));
  });

  it('puts the seat price of each subscription in dong', () => {
    const price = (plan: string) => C.subscriptions.find((s) => s.plan === plan)!.unitPrice!.amount;
    expect(price('m365-business-standard')).toBe('313000');
    expect(price('canva-teams')).toBe('625000');
    expect(price('github-team')).toBe('100000');
    expect(price('jira-standard')).toBe('212000');
    expect(price('chatgpt-team')).toBe('649000');
    const figmaSub = C.subscriptions.find((s) => s.key === 'figma')!;
    expect(figmaSub.lines).toEqual([
      { plan: 'figma-professional', monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 8 },
      { plan: 'figma-professional-dev', monthlyUnitPrice: { amount: '375000', currency: 'VND' }, quantity: 1 },
    ]);
    const claudeSub = C.subscriptions.find((s) => s.key === 'claude')!;
    expect(claudeSub.lines).toEqual([
      { plan: 'claude-team-standard', monthlyUnitPrice: { amount: '625000', currency: 'VND' }, quantity: 4 },
      { plan: 'claude-team-premium', monthlyUnitPrice: { amount: '3125000', currency: 'VND' }, quantity: 2 },
    ]);
  });

  it('records the ChatGPT premium price without purchasing a subscription or seats for it', () => {
    expect(plans().find((p) => p.key === 'chatgpt-team-premium')).toMatchObject({
      name: 'Business (Premium seat)',
      tier: 'Business',
      provisioningType: 'K2',
      referencePrice: '2595000',
      referenceCommitmentMonths: 1,
    });
    expect(plans().find((p) => p.key === 'chatgpt-team')).toMatchObject({
      name: 'Business (Standard seat)',
      tier: 'Business',
    });
    expect(C.subscriptions.some((s) => s.plan === 'chatgpt-team-premium')).toBe(false);
    expect(C.subscriptions.some((s) => s.lines?.some((line) => line.plan === 'chatgpt-team-premium'))).toBe(false);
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
      'canva-teams': 6,
      'github-team': 8,
      'jira-standard': 8,
      'chatgpt-team': 5,
    };
    for (const [plan, quantity] of Object.entries(bought)) {
      const s = C.subscriptions.find((candidate) => candidate.plan === plan)!;
      const baseline = SHARED_DEMO_V5_SEATS.filter((seat) => seat.subscription === s.key).length;
      expect([plan, baseline + s.freeAfterBaseline]).toEqual([plan, quantity]);
    }
    const figma = C.subscriptions.find((candidate) => candidate.key === 'figma')!;
    expect(figma.lines!.reduce((sum, line) => sum + (line.quantity ?? 0), 0)).toBe(9);
    const claude = C.subscriptions.find((candidate) => candidate.key === 'claude')!;
    expect(claude.lines!.reduce((sum, line) => sum + (line.quantity ?? 0), 0)).toBe(6);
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
      // Only the subscriptions whose result the dataset records (SBF-20) are at their point; every other one is still before it.
      const recorded = new Set(SHARED_DEMO_V5_SERVICE.renewals.map((renewal) => renewal.subscription));
      expect([...recorded]).toEqual(['github', 'canva']);
      for (const s of C.subscriptions.filter((candidate) => !recorded.has(candidate.key))) {
        const payment = (subscriptionTerms(ctx, s) as { renewalDate?: string }).renewalDate;
        if (payment === undefined) continue;
        expect([s.key, dayOffset(payment, -MONTHLY_ADJUSTMENT_DAYS) > today]).toEqual([s.key, true]);
      }
    });
  });

  it('VD-13: matches every active plan name to the README official pricing table with URL, access date, and billing period', () => {
    const readme = readFileSync(join(__dirname, 'shared-demo-v5/README.md'), 'utf8');
    const rows = readme
      .split(/\r?\n/)
      .filter(
        (line) => line.startsWith('| ') && line.split('|')[1]?.includes(' · ') && !line.includes('Ứng dụng · Gói'),
      )
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    const byLabel = new Map(
      rows.map((cells) => [
        cells[0],
        {
          tier: cells[1],
          seatType: cells[2],
          billingPeriod: cells[4],
          url: cells[9],
          accessedOn: cells[10],
        },
      ]),
    );
    for (const app of live()) {
      for (const plan of app.plans) {
        const label = `${app.name} · ${plan.name}`;
        const entry = byLabel.get(label);
        expect(entry).toBeDefined();
        expect(entry!.billingPeriod).toMatch(/^(Tháng|Năm|Mua một lần)$/);
        expect(entry!.url).toMatch(/^https:\/\/[a-z0-9.-]+\//i);
        expect(entry!.accessedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        const sub = C.subscriptions.find(
          (candidate) => candidate.plan === plan.key || candidate.lines?.some((line) => line.plan === plan.key),
        );
        if (sub) {
          const expectedPeriod = sub.billingCycle === 'ANNUAL' ? 'Năm' : 'Tháng';
          expect([label, entry?.billingPeriod]).toEqual([label, expectedPeriod]);
        } else if (plan.provisioningType === 'K4') {
          expect([label, entry?.billingPeriod]).toEqual([label, 'Mua một lần']);
        }
      }
    }
  });

  it('VD-14: defines >= 2 multi-line K2 subscriptions (Claude Team and Figma Professional) with distinct plans, distinct prices, and period invoices', () => {
    const multiLine = C.subscriptions.filter((sub) => (sub.lines?.length ?? 0) >= 2);
    expect(multiLine.map((sub) => sub.key).sort()).toEqual(['claude', 'figma']);
    for (const sub of multiLine) {
      const planKeys = new Set(sub.lines!.map((line) => line.plan));
      const prices = new Set(sub.lines!.map((line) => line.monthlyUnitPrice.amount));
      expect(planKeys.size).toBeGreaterThanOrEqual(2);
      expect(prices.size).toBeGreaterThanOrEqual(2);
      expect(DOCUMENTS_V5.invoices.some((invoice) => invoice.subscription === sub.key)).toBe(true);
    }
  });

  it('VD-17: keeps every multi-line K2 subscription within a single README Tier and listed in README', () => {
    const readme = readFileSync(join(__dirname, 'shared-demo-v5/README.md'), 'utf8');
    const byLabel = new Map(
      readme
        .split(/\r?\n/)
        .filter(
          (line) => line.startsWith('| ') && line.split('|')[1]?.includes(' · ') && !line.includes('Ứng dụng · Gói'),
        )
        .map((line) => {
          const cells = line
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim());
          return [cells[0], { tier: cells[1], seatType: cells[2] }] as const;
        }),
    );
    const multiLine = C.subscriptions.filter((sub) => (sub.lines?.length ?? 0) >= 2);
    expect(multiLine.length).toBeGreaterThanOrEqual(2);
    for (const sub of multiLine) {
      const tiers = new Set<string>();
      for (const line of sub.lines!) {
        const app = live().find((a) => a.plans.some((p) => p.key === line.plan))!;
        const plan = app.plans.find((p) => p.key === line.plan)!;
        const row = byLabel.get(`${app.name} · ${plan.name}`);
        expect(row).toBeDefined();
        tiers.add(row!.tier);
      }
      expect(tiers.size).toBe(1);
    }
  });

  it('VD-18: uses <Tier> (<SeatType>) naming for every K2 plan whose tier has > 1 seat type in README', () => {
    const readme = readFileSync(join(__dirname, 'shared-demo-v5/README.md'), 'utf8');
    const rows = readme
      .split(/\r?\n/)
      .filter(
        (line) => line.startsWith('| ') && line.split('|')[1]?.includes(' · ') && !line.includes('Ứng dụng · Gói'),
      )
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    const multiSeatTiers = new Map<string, number>();
    for (const cells of rows) {
      if (cells[2] !== '—') {
        const key = `${cells[0].split(' · ')[0]}::${cells[1]}`;
        multiSeatTiers.set(key, (multiSeatTiers.get(key) ?? 0) + 1);
      }
    }
    for (const cells of rows) {
      const [appName, expectedPlanName] = cells[0].split(' · ');
      const tier = cells[1];
      const seatType = cells[2];
      if ((multiSeatTiers.get(`${appName}::${tier}`) ?? 0) > 1) {
        expect(expectedPlanName).toBe(`${tier} (${seatType})`);
        const app = live().find((a) => a.name === appName)!;
        expect(app.plans.some((p) => p.name === `${tier} (${seatType})`)).toBe(true);
      }
    }
  });
});
