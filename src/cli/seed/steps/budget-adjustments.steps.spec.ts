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
    if (path === '/budget-adjustments/confirmation-challenges') {
      return Promise.resolve({ challengeId: `ch-${posts.length}`, statement: { version: 'BT-EXEC-1', text: 't' } });
    }

    return Promise.resolve({ id: `adj-${posts.length}` });
  });
  const readConfirmationCode = jest.fn((challengeId: string) => Promise.resolve(`code of ${challengeId}`));
  const ctx = {
    fixture: F,
    today: '2026-12-01',
    mode,
    api: { call, signIn: jest.fn() },
    ids: { costCenters },
    accounts: { readConfirmationCode },
    demoPassword: 'x',
  } as unknown as DemoRunContext;

  return { ctx, posts, readConfirmationCode };
}

const tagged = (key: string) => `[W8-${key}] ${F.budgetAdjustments.find((spec) => spec.key === key)!.reason}`;

describe('the transfers of the budget of the year (SBF-11, budget-review-v2 SPEC 9)', () => {
  it('declares three transfers between departments of the fixture, ENG to DES, FIN to DES and ENG to FIN', () => {
    expect(F.budgetAdjustments.map(({ kind, from, to }) => [kind, from, to])).toEqual([
      ['TRANSFER', 'ENG', 'DES'],
      ['TRANSFER', 'FIN', 'DES'],
      ['TRANSFER', 'ENG', 'FIN'],
    ]);
    expect(new Set(F.budgetAdjustments.map((spec) => spec.key)).size).toBe(3);
  });

  it('needs the budget of the year and the spending approver, who is told of each', () => {
    expect(step.key).toBe('demo.budget-adjustments');
    expect(step.needs).toEqual(expect.arrayContaining(['budget.year', 'org.approval-roles']));
  });

  it('asks the code of each transfer of a locked cycle, reads it from the outbox and makes the transfer with it', async () => {
    const { ctx, posts, readConfirmationCode } = contextWith([]);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    expect(posts.map((post) => post.path)).toEqual(
      F.budgetAdjustments.flatMap(() => ['/budget-adjustments/confirmation-challenges', '/budget-adjustments']),
    );
    const content = {
      year: 2026,
      kind: 'TRANSFER',
      fromCostCenterId: 'cc-ENG',
      toCostCenterId: 'cc-DES',
      amount: { amount: '5000000' },
      reason: tagged('ADJ-DES'),
    };
    expect(posts[0].body).toEqual(content);
    expect(readConfirmationCode).toHaveBeenNthCalledWith(1, 'ch-1');
    expect(posts[1].body).toEqual({
      ...content,
      challengeId: 'ch-1',
      code: 'code of ch-1',
      statementVersion: 'BT-EXEC-1',
      statementAccepted: true,
    });
  });

  it('writes nothing on a rerun when the three are there', async () => {
    const { ctx, posts } = contextWith(
      F.budgetAdjustments.map((spec, index) => ({ id: `a${index}`, reason: tagged(spec.key), state: 'APPROVED' })),
    );

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(posts).toEqual([]);
  });

  it('reports a conflict, not a presence, when the cycle is not locked (a transfer is made only of a locked cycle)', async () => {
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
