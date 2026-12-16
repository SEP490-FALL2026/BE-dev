jest.mock('./budget-files', () => ({
  proposalFile: jest.fn().mockResolvedValue({
    fileName: 'BM-10.xlsx',
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    bytes: Buffer.from('x'),
  }),
}));
jest.mock('./file-kit', () => ({
  uploadBudgetFile: jest.fn().mockResolvedValue('ask-file-1'),
}));

import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { ADJUSTMENT_REQUESTS, BUDGET_ADJUSTMENT_REQUEST_STEPS } from './budget-adjustment-requests.steps';
import { uploadBudgetFile } from './file-kit';

const step = BUDGET_ADJUSTMENT_REQUEST_STEPS[0];

interface Row {
  id: string;
  reason: string;
  state: string;
}

function contextWith(existing: Row[] = [], mode: 'plan' | 'apply' = 'apply') {
  const posts: { as: string; path: string; body?: Record<string, unknown> }[] = [];
  const call = jest.fn((...[email, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
    if (method === 'POST') posts.push({ as: email, path, body: body as Record<string, unknown> });
    if (path.startsWith('/budget-adjustment-requests?')) {
      return Promise.resolve({ items: existing, pagination: { totalPages: 1 } });
    }
    if (path === '/budget-adjustment-requests')
      return Promise.resolve({ id: `req-${posts.length}`, state: 'SUBMITTED' });
    if (path === '/budget-adjustments/confirmation-challenges') {
      return Promise.resolve({ challengeId: `ch-${posts.length}`, statement: { version: 'BT-EXEC-1', text: 't' } });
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
    accounts: { readConfirmationCode: jest.fn().mockResolvedValue('123456') },
    demoPassword: 'x',
  } as unknown as DemoRunContext;

  return { ctx, posts };
}

const rowsAtTheirEnd = (): Row[] =>
  ADJUSTMENT_REQUESTS.map((spec, index) => ({
    id: `req-${index}`,
    reason: `[W8-${spec.key}] ${spec.reason}`,
    state: spec.end,
  }));

describe('the requests of the heads for a transfer (budget-review-v2 R2, SPEC 9)', () => {
  it('declares two requests of each end, a GIVE and an ASK among those that wait and among those transferred, each in a department with a head', () => {
    const directions = (end: string) =>
      ADJUSTMENT_REQUESTS.filter((spec) => spec.end === end)
        .map((spec) => spec.direction)
        .sort();
    expect(directions('SUBMITTED')).toEqual(['ASK', 'GIVE']);
    expect(directions('TRANSFERRED')).toEqual(['ASK', 'GIVE']);
    expect(directions('DECLINED')).toHaveLength(2);
    for (const spec of ADJUSTMENT_REQUESTS) {
      expect(F.departments.find((department) => department.code === spec.department)?.head).toBeTruthy();
      expect(spec.counterpart !== undefined).toBe(spec.direction === 'GIVE');
      expect(spec.transfer !== undefined).toBe(spec.end === 'TRANSFERRED');
      if (spec.transfer) {
        expect(spec.direction === 'GIVE' ? spec.transfer.from : spec.transfer.to).toBe(spec.department);
        expect(spec.transfer.from).not.toBe(spec.transfer.to);
      }
    }
  });

  it('keeps at most one request waiting in a department, sent after those Finance answers there', () => {
    for (const department of new Set(ADJUSTMENT_REQUESTS.map((spec) => spec.department))) {
      const ends = ADJUSTMENT_REQUESTS.filter((spec) => spec.department === department).map((spec) => spec.end);
      expect(ends.filter((end) => end === 'SUBMITTED').length).toBeLessThanOrEqual(1);
      if (ends.includes('SUBMITTED')) expect(ends.indexOf('SUBMITTED')).toBe(ends.length - 1);
    }
  });

  it('runs after the transfers of the fixture', () => {
    expect(step.key).toBe('demo.budget-adjustment-requests');
    expect(step.needs).toEqual(
      expect.arrayContaining(['budget.year', 'org.approval-roles', 'demo.budget-adjustments']),
    );
  });

  it('has each head send theirs, makes a transfer with the code from the two that are transferred and declines two', async () => {
    const { ctx, posts } = contextWith();

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    const sent = posts.filter((post) => post.path === '/budget-adjustment-requests');
    expect(sent).toHaveLength(6);
    expect(sent[0]).toMatchObject({
      as: expect.stringContaining('cuong.le') as unknown,
      body: { year: 2026, costCenterId: 'cc-ENG', direction: 'GIVE', counterpartCostCenterId: 'cc-DES' },
    });
    expect(sent[0].body).not.toHaveProperty('attachmentIds');
    expect(sent[1].body).not.toHaveProperty('counterpartCostCenterId');
    expect(sent[1].body).toMatchObject({
      direction: 'ASK',
      attachmentIds: ['ask-file-1'],
      formAttachmentId: 'ask-file-1',
    });
    expect(uploadBudgetFile).toHaveBeenCalledWith(
      ctx,
      expect.any(String),
      '/budget-adjustment-requests/attachments',
      expect.any(Object),
    );
    const transfers = posts.filter((post) => post.path === '/budget-adjustments');
    expect(transfers.map((post) => post.body)).toEqual([
      expect.objectContaining({
        kind: 'TRANSFER',
        fromCostCenterId: 'cc-ENG',
        adjustmentRequestId: 'req-1',
        code: '123456',
      }),
      expect.objectContaining({ kind: 'TRANSFER', toCostCenterId: 'cc-DES', fromCostCenterId: 'cc-ENG' }),
    ]);
    expect(posts.filter((post) => post.path.endsWith('/decline'))).toHaveLength(2);
  });

  it('writes nothing on a rerun when every request is where its spec ends', async () => {
    const { ctx, posts } = contextWith(rowsAtTheirEnd());

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(posts).toEqual([]);
  });

  it('finishes a request an earlier run left waiting, without sending it again', async () => {
    const rows = rowsAtTheirEnd();
    rows[0] = { ...rows[0], state: 'SUBMITTED' };
    const { ctx, posts } = contextWith(rows);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(posts.map((post) => post.path)).toEqual([
      '/budget-adjustments/confirmation-challenges',
      '/budget-adjustments',
    ]);
    expect(posts[1].body).toMatchObject({ adjustmentRequestId: 'req-0' });
  });

  it('reports a conflict for a request that went another way, writing nothing for it', async () => {
    const rows = rowsAtTheirEnd();
    rows[0] = { ...rows[0], state: 'DECLINED' };
    const { ctx, posts } = contextWith(rows);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'conflict' });
    expect(posts).toEqual([]);
  });

  it('writes nothing while it only plans', async () => {
    const { ctx, posts } = contextWith([], 'plan');

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'planned' });
    expect(posts).toEqual([]);
  });
});
