import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { ADJUSTMENT_REQUESTS, BUDGET_LITE_ADJUSTMENT_STEPS } from './budget-lite-adjustment.steps';

const step = BUDGET_LITE_ADJUSTMENT_STEPS[0];

interface Row {
  id: string;
  reason: string;
  state: string;
  adjustmentId: string | null;
}

function contextWith(existing: Row[] = [], mode: 'plan' | 'apply' = 'apply') {
  const posts: { path: string; body?: Record<string, unknown> }[] = [];
  const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
    if (method === 'POST') posts.push({ path, body: body as Record<string, unknown> });
    if (path.startsWith('/budget-adjustment-requests?')) {
      return Promise.resolve({ items: existing, pagination: { totalPages: 1 } });
    }
    if (path.startsWith('/budget-adjustments?')) return Promise.resolve({ items: [], pagination: { totalPages: 1 } });
    if (path === '/budget-adjustment-requests') {
      return Promise.resolve({ id: `req-${posts.length}`, state: 'SUBMITTED', adjustmentId: null });
    }

    return Promise.resolve({ id: `adj-${posts.length}` });
  });
  const ctx = {
    fixture: F,
    today: '2026-12-01',
    mode,
    api: { call, signIn: jest.fn() },
    ids: {
      costCenters: new Map([
        ['ENG', 'cc-ENG'],
        ['DES', 'cc-DES'],
        ['FIN', 'cc-FIN'],
      ]),
    },
    demoPassword: 'x',
  } as unknown as DemoRunContext;

  return { ctx, posts };
}

describe('the requests of the heads for an adjustment (budget-lite H3, SPEC §9)', () => {
  it('declares two requests of each end, each in a department with a head, and at most one that waits in a department, after those Finance answers', () => {
    const count = (end: string) => ADJUSTMENT_REQUESTS.filter((spec) => spec.end === end).length;
    expect([count('SUBMITTED'), count('ADJUSTMENT_PENDING') + count('ADJUSTMENT_APPROVED'), count('DECLINED')]).toEqual(
      [2, 2, 2],
    );
    expect(count('ADJUSTMENT_APPROVED')).toBe(1);
    for (const spec of ADJUSTMENT_REQUESTS) {
      expect(F.departments.find((department) => department.code === spec.department)?.head).toBeTruthy();
    }
    for (const department of new Set(ADJUSTMENT_REQUESTS.map((spec) => spec.department))) {
      const ends = ADJUSTMENT_REQUESTS.filter((spec) => spec.department === department).map((spec) => spec.end);
      expect(ends.indexOf('SUBMITTED') === -1 || ends.indexOf('SUBMITTED') === ends.length - 1).toBe(true);
    }
  });

  it('sends six requests, makes two adjustments from them, approves one and declines two', async () => {
    const { ctx, posts } = contextWith();

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    expect(posts.filter((post) => post.path === '/budget-adjustment-requests')).toHaveLength(6);
    const made = posts.filter((post) => post.path === '/budget-adjustments');
    expect(made.map((post) => post.body)).toEqual([
      expect.objectContaining({ kind: 'RETURN', fromCostCenterId: 'cc-ENG', adjustmentRequestId: 'req-1' }),
      expect.objectContaining({ kind: 'SUPPLEMENT', toCostCenterId: 'cc-DES' }),
    ]);
    expect(posts.filter((post) => post.path.endsWith('/decline'))).toHaveLength(2);
    expect(posts.filter((post) => post.path.endsWith('/decision'))).toHaveLength(1);
  });

  it('writes nothing when every request is already where its spec ends', async () => {
    const existing: Row[] = ADJUSTMENT_REQUESTS.map((spec, index) => ({
      id: `req-${index}`,
      reason: `[${F.marker}-${spec.key}] ${spec.reason}`,
      state: spec.end === 'SUBMITTED' ? 'SUBMITTED' : spec.end === 'DECLINED' ? 'DECLINED' : 'ADJUSTMENT_CREATED',
      adjustmentId: spec.end.startsWith('ADJUSTMENT') ? `adj-${index}` : null,
    }));
    const { ctx, posts } = contextWith(existing);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(posts).toEqual([]);
  });

  it('writes nothing while it only plans', async () => {
    const { ctx, posts } = contextWith([], 'plan');

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'planned' });
    expect(posts).toEqual([]);
  });
});
