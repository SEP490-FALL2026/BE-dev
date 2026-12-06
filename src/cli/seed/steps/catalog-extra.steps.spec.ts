import type { DemoRunContext } from '../demo-run.types';
import type { DemoFixture, DemoPlanTerms } from '../fixture/demo-fixture.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { CATALOG_EXTRA_STEPS, planTermsBody } from './catalog-extra.steps';

/**
 * The dataset of v5 declares no terms (SEED-TABLE has none), so the body and the step are exercised on terms written here, of plans of its catalog:
 * one reviewed long ago, one reviewed recently with the two points of the checklist, one K4 plan limited to two machines, one that says the data
 * does not train a model.
 */
const TERMS: DemoPlanTerms[] = [
  { plan: 'claude-team-standard', termsUrl: 'https://claude.example/terms', lastReviewedDaysAgo: 400 },
  {
    plan: 'm365-business-standard',
    lastReviewedDaysAgo: 10,
    aiTraining: 'Dữ liệu khách hàng không dùng để huấn luyện mô hình.',
    dataLocation: 'Trung tâm dữ liệu khu vực Đông Nam Á.',
  },
  { plan: 'm365-visio-2024', installLimit: { maxDevicesPerKey: 2 } },
  { plan: 'chatgpt-team', aiTraining: 'Dữ liệu của gói Team không dùng để huấn luyện mô hình.' },
];
const FIXTURE: DemoFixture = { ...SHARED_DEMO_V5, planTerms: TERMS };

const ctxOf = (overrides: Record<string, unknown> = {}) =>
  ({
    fixture: FIXTURE,
    today: '2026-11-17',
    mode: 'apply',
    superAdminEmail: 'sa@example.test',
    ...overrides,
  }) as unknown as DemoRunContext;
const termsOf = (plan: string) => TERMS.find((candidate) => candidate.plan === plan)!;

describe('the body of the terms of a plan (SPEC S06)', () => {
  it('counts the day of the last review from today: a plan reviewed 400 days ago has its review long due', () => {
    expect(planTermsBody(ctxOf(), termsOf('claude-team-standard'))).toMatchObject({ lastReviewedOn: '2025-10-13' });
  });

  it('keeps a plan reviewed 10 days ago with the two points of the checklist it was given', () => {
    expect(planTermsBody(ctxOf(), termsOf('m365-business-standard'))).toMatchObject({ lastReviewedOn: '2026-11-07' });
    const body = planTermsBody(ctxOf(), termsOf('m365-business-standard'));
    expect(typeof body.aiTraining).toBe('string');
    expect(typeof body.dataLocation).toBe('string');
  });

  it('limits a Visio key to two machines, as a number, because only a K4 plan keeps that point as a number', () => {
    expect(planTermsBody(ctxOf(), termsOf('m365-visio-2024'))).toMatchObject({ installLimit: { maxDevicesPerKey: 2 } });
  });

  it('says in a plan that the customer data is not used to train the model', () => {
    expect(String(planTermsBody(ctxOf(), termsOf('chatgpt-team')).aiTraining)).toContain('huấn luyện');
  });

  it('names only plans of the catalog, and the dataset of v5 itself declares none', () => {
    expect(SHARED_DEMO_V5.planTerms).toEqual([]);
    const plans = SHARED_DEMO_V5.applications.flatMap((app) => app.plans.map((plan) => plan.key));
    for (const terms of TERMS) expect(plans).toContain(terms.plan);
  });

  it('never dates a review in the future (the API refuses one)', () => {
    for (const terms of TERMS) expect(terms.lastReviewedDaysAgo ?? 0).toBeGreaterThanOrEqual(0);
  });
});

describe('catalog.plan-terms', () => {
  const step = CATALOG_EXTRA_STEPS.find((candidate) => candidate.key === 'catalog.plan-terms')!;
  const plans = new Map(TERMS.map((terms) => [terms.plan, `plan-${terms.plan}`]));

  const run = (written: Set<string>, mode: 'apply' | 'plan' = 'apply') => {
    const call = jest.fn((...[, method, path]: [string, string, string, unknown?]): Promise<unknown> => {
      if (method === 'GET') {
        const key = [...plans].find(([, id]) => path === `/plans/${id}/terms`)?.[0] ?? '';
        return Promise.resolve({ terms: written.has(key) ? { termsUrl: null } : null });
      }
      return Promise.resolve({ terms: {}, changed: true });
    });
    const ids = { plans, employees: new Map(), departments: new Map() };
    const api = {
      call,
      hasSession: () => true,
      signIn: () => Promise.resolve(),
    };

    return { outcome: step.run(ctxOf({ mode, api, ids, demoPassword: 'x' })), call };
  };

  it('needs the subscriptions: the warning of a review reads them', () => {
    expect(step.needs).toEqual(['catalog.subscriptions']);
  });

  it('writes nothing when the dataset declares no terms', async () => {
    const call = jest.fn<Promise<unknown>, [string, string, string, unknown?]>();
    const ctx = { ...ctxOf(), fixture: SHARED_DEMO_V5, api: { call, signIn: jest.fn() } } as unknown as DemoRunContext;

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(call.mock.calls.some((args) => args[1] === 'PUT')).toBe(false);
  });

  it('writes the terms of the plans that have none', async () => {
    const { outcome, call } = run(new Set());

    await expect(outcome).resolves.toMatchObject({ status: 'done' });
    expect(
      call.mock.calls
        .filter((args) => args[1] === 'PUT')
        .map((args) => args[2])
        .sort(),
    ).toEqual([...plans.values()].map((id) => `/plans/${id}/terms`).sort());
  });

  it('leaves a plan whose terms exist as they are, even when somebody changed them', async () => {
    const { outcome, call } = run(new Set(plans.keys()));

    await expect(outcome).resolves.toMatchObject({ status: 'present' });
    expect(call.mock.calls.some((args) => args[1] === 'PUT')).toBe(false);
  });

  it('writes nothing in plan mode', async () => {
    const { outcome, call } = run(new Set(), 'plan');

    await expect(outcome).resolves.toMatchObject({ status: 'planned' });
    expect(call.mock.calls.some((args) => args[1] === 'PUT')).toBe(false);
  });
});
