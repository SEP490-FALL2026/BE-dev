import type { DemoRunContext } from '../demo-run.types';
import type { DemoSubscription } from '../fixture/demo-fixture.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import {
  CATALOG_STEPS,
  baselineSeatsOf,
  planBody,
  purchasedQuantityOf,
  subscriptionBody,
  workspaceProfileBody,
} from './catalog.steps';

/**
 * v5 declares ten monthly subscriptions of one plan each. The annual one and the one with two lines are kinds the body still writes (and the
 * catalog of another dataset may declare), so they are written here, beside the ones the dataset has.
 */
const ANNUAL: DemoSubscription = {
  key: 'annual-example',
  plan: 'm365-business-standard',
  kind: 'TERM',
  unitPrice: { amount: '3800000', currency: 'VND' },
  billingCycle: 'ANNUAL',
  termMonths: 12,
  noticePeriodDays: 30,
  responsible: 'NV-ITA1',
  freeAfterBaseline: 2,
  renewalInDays: 70,
};
const TWO_LINES: DemoSubscription = {
  key: 'two-lines-example',
  kind: 'TERM',
  lines: [
    { plan: 'figma-professional', monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 10 },
    { plan: 'canva-teams', monthlyUnitPrice: { amount: '2500000', currency: 'VND' }, quantity: 2 },
  ],
  billingCycle: 'ANNUAL',
  termMonths: 12,
  minimumSeatsTotal: 2,
  withoutDates: true,
  autoRenew: false,
  responsible: 'NV-ITA2',
  freeAfterBaseline: 0,
};

/** QĐ-103d, QĐ-103e: one subscription per plan, in no department's name, bought for the seats of the baseline and the free ones. */
describe('the body of a subscription the dataset declares', () => {
  const employees = new Map(SHARED_DEMO_V5.people.map((person) => [person.code, `id-${person.code}`]));
  const departments = new Map([['ENG', 'id-ENG']]);
  const plans = new Map(SHARED_DEMO_V5.applications.flatMap((app) => app.plans).map((p) => [p.key, `id-${p.key}`]));
  const ctx = {
    fixture: SHARED_DEMO_V5,
    today: '2026-11-10',
    ids: { employees, departments, plans },
  } as unknown as DemoRunContext;
  const subscription = (key: string) => SHARED_DEMO_V5.subscriptions.find((candidate) => candidate.key === key)!;

  it('names no person to answer for it (the declarer does), no owner department, and MEMBERS + invoicedLater for Figma (L-2)', () => {
    const body = subscriptionBody(ctx, subscription('figma'), 'plan-1');
    expect(body).toMatchObject({
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 1,
      seatCounting: 'MEMBERS',
      invoicedLater: true,
      startDate: '2026-08-01',
      endDate: '2026-12-31',
      renewalDate: '2026-11-30',
    });
    expect(body).not.toHaveProperty('ownerDepartmentId');
    // The IT Admin who declares answers for it (the declaration cannot name another person): the dataset declares with the one it names.
    expect(body).not.toHaveProperty('responsibleItAdminEmployeeId');
    expect(subscriptionBody(ctx, subscription('jira'), 'plan-1')).not.toHaveProperty('seatCounting');
  });

  it('declares a subscription of two lines as one with minimumSeatsTotal and no dates (W3-28, L-6)', () => {
    const body = subscriptionBody(ctx, TWO_LINES, 'plan-ignored');

    expect(body).not.toHaveProperty('planId');
    expect(body).not.toHaveProperty('purchasedQuantity');
    expect(body).not.toHaveProperty('noticeDeadline');
    expect(body).toMatchObject({
      kind: 'TERM',
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
      minimumSeatsTotal: 2,
      autoRenew: false,
      lines: [
        { planId: 'id-figma-professional', monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 10 },
        { planId: 'id-canva-teams', monthlyUnitPrice: { amount: '2500000', currency: 'VND' }, quantity: 2 },
      ],
    });
  });

  it('commits to a year that renews on the day the fixture says, and sets vendorMinimumSeats when the fixture names one', () => {
    expect(subscriptionBody(ctx, { ...ANNUAL, renewalInDays: undefined }, 'plan-1')).toMatchObject({
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
    });
    expect(
      subscriptionBody(
        ctx,
        { ...ANNUAL, quantity: 50, minimumSeats: 50, unitPrice: { amount: '1800000', currency: 'VND' } },
        'plan-1',
      ),
    ).toMatchObject({
      billingCycle: 'ANNUAL',
      purchasedQuantity: 50,
      vendorMinimumSeats: 50,
      monthlyUnitPrice: { amount: '150000', currency: 'VND' },
      unitPrice: { amount: '1800000', currency: 'VND' },
    });
  });

  it('writes the price in dong for monthly (Jira 212k, QĐ-119e) and annual plans', () => {
    const jira = subscriptionBody(ctx, subscription('jira'), 'plan-1');
    expect(jira).toMatchObject({
      monthlyUnitPrice: { amount: '212000', currency: 'VND' },
      unitPrice: { amount: '212000', currency: 'VND' },
    });
    expect(jira).not.toHaveProperty('originalPrice');
    const original = subscriptionBody(ctx, subscription('github'), 'plan-1');
    expect(original).toMatchObject({ originalPrice: { amount: '4.00', currency: 'USD' } });
    const annual = subscriptionBody(ctx, ANNUAL, 'plan-1');
    expect(annual).toMatchObject({ monthlyUnitPrice: { amount: '316667', currency: 'VND' } });
    expect(annual).not.toHaveProperty('unitPrice');
  });

  it('buys the seats of the baseline file and the free ones, or the sum of lines[]', () => {
    for (const declared of SHARED_DEMO_V5.subscriptions) {
      expect(purchasedQuantityOf(ctx, declared)).toBe(
        declared.lines
          ? declared.lines.reduce((total, line) => total + (line.quantity ?? 0), 0)
          : (declared.quantity ?? baselineSeatsOf(ctx, declared.key) + declared.freeAfterBaseline),
      );
    }
    expect(purchasedQuantityOf(ctx, TWO_LINES)).toBe(12);
    expect(purchasedQuantityOf(ctx, subscription('m365'))).toBe(12);
    expect(purchasedQuantityOf(ctx, subscription('claude'))).toBe(6);
  });
});

/** QĐ-110k, R-53 (X-IT-R5): a plan the company administers at the vendor has a profile with two different IT Admins before its subscription is made. */
describe('the workspace profile the dataset records for the plans that need admins at the vendor', () => {
  const employees = new Map(SHARED_DEMO_V5.people.map((person) => [person.code, `id-${person.code}`]));
  const ctx = { fixture: SHARED_DEMO_V5, today: '2026-11-10', ids: { employees } } as unknown as DemoRunContext;
  const plan = (key: string) => SHARED_DEMO_V5.applications.flatMap((app) => app.plans).find((p) => p.key === key)!;

  it('records a profile for every K2 plan with a subscription and for the K4 plan with an admin console, with two different IT Admins', () => {
    const needing = SHARED_DEMO_V5.applications
      .flatMap((app) => app.plans)
      .filter((p) => p.provisioningType === 'K2' || p.hasAdminConsole === true)
      .filter(
        (p) =>
          SHARED_DEMO_V5.subscriptions.some((s) => s.plan === p.key || s.lines?.some((l) => l.plan === p.key)) ||
          SHARED_DEMO_V5.lots.some((lot) => lot.plan === p.key),
      );
    expect(needing).toHaveLength(11);
    expect(needing.map((p) => p.key)).toContain('claude-team-standard');
    expect(needing.map((p) => p.key)).toContain('canva-business-annual');
    for (const needed of needing) {
      const body = workspaceProfileBody(ctx, needed)!;
      const responsible = (SHARED_DEMO_V5.subscriptions.find(
        (s) => s.plan === needed.key || s.lines?.some((l) => l.plan === needed.key),
      ) ?? SHARED_DEMO_V5.lots.find((lot) => lot.plan === needed.key))!.responsible;

      expect(body.primaryOwnerEmployeeId).toBe(`id-${responsible}`);
      expect(body.members).toHaveLength(2);
      expect(new Set(body.members.map((member) => member.employeeId)).size).toBe(2);
      expect(body.members).toContainEqual({ employeeId: `id-${responsible}`, role: 'OWNER' });
      if (needed.vendorAdmin)
        expect(body.members).toContainEqual({ employeeId: `id-${needed.vendorAdmin}`, role: 'ADMIN' });
    }
  });

  it('records the company account at the vendor for every profile but the one left without it to show the flag (QĐ-110u)', () => {
    expect(workspaceProfileBody(ctx, { ...plan('jira-standard'), withoutOwnerAccountEmail: true })).not.toHaveProperty(
      'ownerAccountEmail',
    );
    expect(workspaceProfileBody(ctx, plan('jira-standard'))?.ownerAccountEmail).toBe(
      'it-jira-standard@saoviet.example',
    );
  });

  it('asks nothing of a plan that needs no admins at the vendor (K1, K4 with no console)', () => {
    for (const key of ['chatgpt-plus', 'm365-office-2024']) {
      expect(workspaceProfileBody(ctx, plan(key))).toBeNull();
    }
  });

  it('is a step of its own that the subscriptions wait for', () => {
    const steps = new Map(CATALOG_STEPS.map((step) => [step.key, step]));

    expect(steps.get('catalog.workspace-profiles')?.needs).toEqual(['catalog.plans']);
    expect(steps.get('catalog.subscriptions')?.needs).toContain('catalog.workspace-profiles');
  });
});

/** Q5, SPEC 4.5: the days of a subscription are counted from the day the seed runs, so the demo has plans inside and outside the adjustment window on any day. */
describe('the days of a subscription counted from the day of the seed (T5)', () => {
  const employees = new Map(SHARED_DEMO_V5.people.map((person) => [person.code, `id-${person.code}`]));
  const ctxOn = (today: string) =>
    ({ fixture: SHARED_DEMO_V5, today, ids: { employees, departments: new Map() } }) as unknown as DemoRunContext;
  const declared = (key: string) => SHARED_DEMO_V5.subscriptions.find((candidate) => candidate.key === key)!;
  const monthly = (renewalInDays: number) => ({ ...declared('jira'), renewalInDays });
  const annual = (extra: Record<string, unknown>) => ({ ...ANNUAL, ...extra });

  it('anchors the payment day of a monthly plan on today', () => {
    expect(subscriptionBody(ctxOn('2026-06-17'), monthly(20), 'p')).toMatchObject({
      renewalDate: '2026-07-07',
      startDate: '2026-03-01',
      endDate: '2026-12-31',
    });
  });

  it('moves the end of a monthly plan past the year when its payment day is next year', () => {
    expect(subscriptionBody(ctxOn('2026-12-20'), monthly(60), 'p')).toMatchObject({
      renewalDate: '2027-02-18',
      endDate: '2027-02-17',
    });
  });

  it('keeps enough monthly history for December stock and usage evidence when seeded on January 2', () => {
    expect(subscriptionBody(ctxOn('2027-01-02'), declared('m365'), 'plan-1')).toMatchObject({
      startDate: '2026-09-01',
      endDate: '2027-12-31',
    });
  });

  it('ends a monthly plan no earlier than 45 days after a seed made late in the year (SEED-TABLE §0)', () => {
    // 30 days before the end of the year the calendar year would end in 15 days.
    expect(subscriptionBody(ctxOn('2026-12-01'), monthly(20), 'p')).toMatchObject({
      renewalDate: '2026-12-21',
      endDate: '2027-01-15',
    });
    expect(subscriptionBody(ctxOn('2026-11-17'), { ...declared('jira'), renewalInDays: undefined }, 'p')).toMatchObject(
      {
        endDate: '2027-01-01',
      },
    );
  });

  it('declares the deadline to cancel of an annual plan when the fixture names one', () => {
    const body = subscriptionBody(ctxOn('2026-11-17'), annual({ renewalInDays: 70, noticeDeadlineInDays: 25 }), 'p');

    expect(body).toMatchObject({ renewalDate: '2027-01-26', noticeDeadline: '2026-12-12', autoRenew: true });
    expect(subscriptionBody(ctxOn('2026-11-17'), annual({}), 'p')).not.toHaveProperty('noticeDeadline');
  });

  it('writes no date to alert from for a plan the fixture leaves without dates', () => {
    const body = subscriptionBody(ctxOn('2026-11-17'), annual({ renewalInDays: undefined, withoutDates: true }), 'p');

    expect(body).toMatchObject({
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
      startDate: '2026-05-01',
      autoRenew: false,
    });
    for (const field of ['endDate', 'renewalDate', 'noticePeriodDays', 'noticeDeadline']) {
      expect(body).not.toHaveProperty(field);
    }
  });

  it('lets a plan opt out of the automatic renewal', () => {
    expect(subscriptionBody(ctxOn('2026-11-17'), annual({ autoRenew: false }), 'p')).toMatchObject({
      autoRenew: false,
    });
  });

  it('leaves a monthly plan with no payment day on the calendar year', () => {
    const body = subscriptionBody(ctxOn('2026-06-17'), { ...declared('jira'), renewalInDays: undefined }, 'p');

    expect(body).toMatchObject({ startDate: '2026-03-01', endDate: '2026-12-31' });
    expect(body).not.toHaveProperty('renewalDate');
  });

  it.each(['2026-12-31', '2028-02-29', '2027-01-31'])(
    'keeps renewalDate at most one day after endDate on %s',
    (today) => {
      for (const days of [1, 3, 20]) {
        const body = subscriptionBody(ctxOn(today), monthly(days), 'p') as {
          startDate: string;
          endDate: string;
          renewalDate: string;
        };
        const dayAfterEnd = new Date(`${body.endDate}T00:00:00Z`).getTime() + 86_400_000;

        expect(new Date(`${body.renewalDate}T00:00:00Z`).getTime()).toBeLessThanOrEqual(dayAfterEnd);
        expect(body.startDate <= body.endDate).toBe(true);
      }
    },
  );

  it('gives the eight monthly K2 plans a payment day 20 days away, except Canva and GitHub (5 days: their point of adjustment has come)', () => {
    const monthlySubscriptions = SHARED_DEMO_V5.subscriptions.filter(
      (subscription) => subscription.billingCycle === 'MONTHLY',
    );
    expect(monthlySubscriptions).toHaveLength(8);
    for (const subscription of monthlySubscriptions) {
      expect(subscription.renewalInDays).toBe(['canva', 'github'].includes(subscription.key) ? 5 : 20);
    }
  });
});

/** SPEC S05: the K2 plans with a subscription have a profile; K1 and K5 plans have none; a plan left without a company account shows the flag. */
describe('the workspace profiles of the plans of the dataset', () => {
  const employees = new Map(SHARED_DEMO_V5.people.map((person) => [person.code, `id-${person.code}`]));
  const ctx = { fixture: SHARED_DEMO_V5, today: '2026-11-17', ids: { employees } } as unknown as DemoRunContext;
  const plans = SHARED_DEMO_V5.applications.flatMap((app) => app.plans);

  it('records a profile for each K2 plan with a subscription, and none for the K1 and K4 with no console plans', () => {
    const withProfile = plans.filter((plan) => workspaceProfileBody(ctx, plan) !== null).map((plan) => plan.key);

    expect(withProfile).toHaveLength(11);
    for (const key of ['chatgpt-plus', 'm365-office-2024', 'm365-visio-2024']) expect(withProfile).not.toContain(key);
  });

  it('names the second IT Admin as the vendor admin of a plan that asks for one, and omits ownerAccountEmail when flagged', () => {
    const body = (key: string) =>
      workspaceProfileBody(
        ctx,
        plans.find((plan) => plan.key === key)!,
      )!;

    expect(
      workspaceProfileBody(ctx, {
        ...plans.find((plan) => plan.key === 'jira-standard')!,
        withoutOwnerAccountEmail: true,
      }),
    ).not.toHaveProperty('ownerAccountEmail');
    expect(body('claude-team-standard').ownerAccountEmail).toBe('it-claude-team-standard@saoviet.example');
    expect(
      body('jira-standard')
        .members.map((member) => member.role)
        .sort(),
    ).toEqual(['ADMIN', 'OWNER']);
  });
});

/** QĐ-113a: a paid plan carries its reference price in dong before tax; a plan with none sends no field. */
describe('the body of a plan the dataset declares', () => {
  const plan = (key: string) => SHARED_DEMO_V5.applications.flatMap((app) => app.plans).find((p) => p.key === key)!;

  it('writes the reference price of a paid plan in dong', () => {
    expect(planBody('app-1', plan('figma-professional'))).toMatchObject({
      referencePrice: { amount: '500000', currency: 'VND' },
    });
    expect(planBody('app-1', plan('canva-teams'))).toMatchObject({
      referencePrice: { amount: '625000', currency: 'VND' },
    });
    expect(planBody('app-1', plan('m365-visio-2024'))).toMatchObject({
      referencePrice: { amount: '7750000', currency: 'VND' },
    });
  });

  it('writes the reference price and the commitment of a K1 plan when building plan bodies', () => {
    expect(planBody('app-1', plan('chatgpt-plus'))).toMatchObject({
      provisioningType: 'K1',
      referencePrice: { amount: '500000', currency: 'VND' },
      referenceCommitmentMonths: 1,
    });
    expect(planBody('app-1', plan('chatgpt-plus'), 12)).toMatchObject({
      provisioningType: 'K1',
      referenceCommitmentMonths: 12,
    });
    // A plan the dataset never declares with a price (the kind that has none) sends no field.
    expect(planBody('app-1', { key: 'free', name: 'Free', provisioningType: 'K5' })).not.toHaveProperty(
      'referencePrice',
    );
  });

  it('writes the key binding of a K4 plan the fixture binds to the machine, a plan bundled with a machine with no price, and none for the others (W2-17)', () => {
    expect(planBody('app-1', plan('m365-office-2024'))).toMatchObject({
      provisioningType: 'K4',
      keyBinding: 'DEVICE_KEY',
      referencePrice: { amount: '6250000', currency: 'VND' },
    });
    const bundled = planBody('app-1', {
      key: 'windows-11-pro-oem',
      name: 'Windows 11 Pro OEM',
      provisioningType: 'K4',
      keyBinding: 'DEVICE_BUNDLED',
    });
    expect(bundled).toMatchObject({ provisioningType: 'K4', keyBinding: 'DEVICE_BUNDLED' });
    expect(bundled).not.toHaveProperty('referencePrice');
    expect(bundled).not.toHaveProperty('hasAdminConsole');
    expect(planBody('app-1', plan('m365-visio-2024'))).toMatchObject({ keyBinding: 'ACCOUNT' });
    expect(planBody('app-1', plan('claude-team-standard'))).not.toHaveProperty('keyBinding');
  });
});

describe('catalog.subscriptions step', () => {
  it('sends expectedUpdatedAt from the found draft when patching its terms', async () => {
    const step = CATALOG_STEPS.find((s) => s.key === 'catalog.subscriptions')!;
    const call = jest.fn((_actor: string, method: string, path: string) => {
      if (method === 'GET' && path.startsWith('/subscriptions?')) {
        return Promise.resolve({
          items: [{ id: 'sub-draft-1', status: 'DRAFT', updatedAt: '2026-11-10T00:00:00.000Z' }],
          pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 },
        });
      }
      return Promise.resolve(undefined);
    });
    const employees = new Map(SHARED_DEMO_V5.people.map((person) => [person.code, `id-${person.code}`]));
    const plans = new Map(SHARED_DEMO_V5.applications.flatMap((app) => app.plans.map((p) => [p.key, `id-${p.key}`])));
    const ctx = {
      fixture: { ...SHARED_DEMO_V5, subscriptions: [SHARED_DEMO_V5.subscriptions[0]] },
      today: '2026-11-10',
      mode: 'apply',
      demoPassword: 'demo',
      tokens: new Map([['NV-ITA1', 'token-1']]),
      ids: { employees, departments: new Map(), plans, subscriptions: new Map() },
      api: { call, signIn: jest.fn().mockResolvedValue('token-1') },
    } as unknown as DemoRunContext;

    await step.run(ctx);

    const calls = call.mock.calls as Array<[string, string, string, unknown?]>;
    const patchCall = calls.find((c) => c[1] === 'PATCH');
    expect(patchCall).toBeDefined();
    expect(patchCall![2]).toBe('/subscriptions/sub-draft-1');
    expect(patchCall![3]).toMatchObject({ expectedUpdatedAt: '2026-11-10T00:00:00.000Z' });
    expect(patchCall![3]).not.toHaveProperty('purchasedQuantity');
    expect(patchCall![3]).not.toHaveProperty('lines');
  });
});
