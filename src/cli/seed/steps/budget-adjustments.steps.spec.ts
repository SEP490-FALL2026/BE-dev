import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { BUDGET_ADJUSTMENT_STEPS } from './budget-adjustments.steps';

const step = BUDGET_ADJUSTMENT_STEPS[0];
const LOCKED = { status: 'LOCKED' };
const costCenters = new Map([
  ['ENG', 'cc-ENG'],
  ['DES', 'cc-DES'],
  ['FIN', 'cc-FIN'],
  ['ITO', 'cc-ITO'],
]);

interface Existing {
  id: string;
  reason: string;
  state: string;
}

function contextWith(existing: Existing[], cycle: { status: string } = LOCKED, mode: 'plan' | 'apply' = 'apply') {
  const posts: { path: string; body?: Record<string, unknown> }[] = [];
  const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
    if (method === 'POST') posts.push({ path, body: body as Record<string, unknown> });
    if (path.startsWith('/budget-adjustments?'))
      return Promise.resolve({ items: existing, pagination: { totalPages: 1 } });
    if (method === 'GET' && path.startsWith('/budget-cycles/')) return Promise.resolve(cycle);
    if (method === 'POST' && path === '/budget-adjustments') return Promise.resolve({ id: `adj-${posts.length}` });

    return Promise.resolve({});
  });
  const ctx = {
    fixture: F,
    today: '2026-12-01',
    mode,
    api: { call, signIn: jest.fn() },
    ids: { costCenters },
    demoPassword: 'x',
  } as unknown as DemoRunContext;

  return { ctx, posts };
}

const tagged = (key: string) => `[W8-${key}] ${F.budgetAdjustments.find((spec) => spec.key === key)!.reason}`;

describe('the adjustments of the budget of the year (SBF-11, SEED-TABLE §3.9)', () => {
  it('declares one supplement waiting for the spending approver and one transfer the spending approver approved', () => {
    expect(F.budgetAdjustments.map(({ key, kind, decision }) => [key, kind, decision ?? 'PENDING'])).toEqual([
      ['ADJ-ENG', 'SUPPLEMENT', 'PENDING'],
      ['ADJ-DES', 'TRANSFER', 'APPROVE'],
    ]);
    for (const spec of F.budgetAdjustments) {
      expect(F.departments.some((department) => department.code === spec.to)).toBe(true);
      expect(spec.from === undefined).toBe(spec.kind === 'SUPPLEMENT');
    }
  });

  it('needs the budget of the year and the spending approver, and runs after every Request (the figures it moves are read from them)', () => {
    expect(step.key).toBe('demo.budget-adjustments');
    expect(step.needs).toEqual(expect.arrayContaining(['budget.year', 'org.approval-roles']));
  });

  it('asks both of a locked cycle, with the tag of the dataset, and has the spending approver decide only the transfer', async () => {
    const { ctx, posts } = contextWith([]);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    const creations = posts.filter((post) => post.path === '/budget-adjustments');
    expect(creations.map((post) => post.body)).toEqual([
      expect.objectContaining({ year: 2026, kind: 'SUPPLEMENT', toCostCenterId: 'cc-ENG', reason: tagged('ADJ-ENG') }),
      expect.objectContaining({
        year: 2026,
        kind: 'TRANSFER',
        fromCostCenterId: 'cc-ENG',
        toCostCenterId: 'cc-DES',
        reason: tagged('ADJ-DES'),
      }),
    ]);
    expect(creations[0].body).not.toHaveProperty('fromCostCenterId');
    expect(posts.filter((post) => post.path.endsWith('/decision'))).toEqual([
      { path: '/budget-adjustments/adj-2/decision', body: { decision: 'APPROVE' } },
    ]);
  });

  it('writes nothing on a rerun when both are there and the transfer is approved', async () => {
    const { ctx, posts } = contextWith([
      { id: 'a1', reason: tagged('ADJ-ENG'), state: 'PENDING' },
      { id: 'a2', reason: tagged('ADJ-DES'), state: 'APPROVED' },
    ]);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(posts).toEqual([]);
  });

  it('finishes the decision of a transfer an earlier run left waiting, without asking it again', async () => {
    const { ctx, posts } = contextWith([
      { id: 'a1', reason: tagged('ADJ-ENG'), state: 'PENDING' },
      { id: 'a2', reason: tagged('ADJ-DES'), state: 'PENDING' },
    ]);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(posts).toEqual([{ path: '/budget-adjustments/a2/decision', body: { decision: 'APPROVE' } }]);
  });

  it('reports a conflict, not a presence, when the cycle is not locked (an adjustment is asked only of a locked cycle)', async () => {
    const { ctx, posts } = contextWith([], { status: 'OPEN' });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('conflict');
    expect(posts).toEqual([]);
  });

  it('writes nothing in plan mode', async () => {
    const { ctx, posts } = contextWith([], LOCKED, 'plan');

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'planned' });
    expect(posts).toEqual([]);
  });
});
