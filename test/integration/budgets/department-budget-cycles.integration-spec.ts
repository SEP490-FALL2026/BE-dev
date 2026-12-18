import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SpendHarness, type Unit } from '../../support/spend-harness';
import type { ApiAccount } from '../../support/api-accounts';

const h = new SpendHarness();
let eng: Unit;
let des: Unit;
const list = (id: string, actor: ApiAccount, query: Record<string, number> = {}) =>
  request(h.server()).get(`/api/v1/departments/${id}/budget-cycles`).set(h.as(actor)).query(query);

type CyclePage = {
  items: Array<{
    year: number;
    costCenter: { id: string };
    proposalState: string | null;
    latestVersionState: string | null;
  }>;
  pagination: { totalItems: number };
};

beforeAll(async () => {
  await h.start();
  await h.withApprover();
  eng = await h.departmentWithHead('D3-BC-ENG');
  des = await h.departmentWithHead('D3-BC-DES');
}, 120_000);
afterAll(async () => h.stop());

it('VD-44 returns visible states without amounts, sorted and paged by year and Cost Center', async () => {
  const response = await list(eng.department.id, eng.head.account, { pageSize: 1 }).expect(200);
  const page = h.dataOf<CyclePage>(response);
  expect(page.items).toHaveLength(1);
  expect(page.items[0]).toMatchObject({ year: h.year + 3, costCenter: { id: eng.department.unitId } });
  expect(Object.keys(page.items[0]).sort()).toEqual(
    [
      'year',
      'costCenter',
      'cycleState',
      'submissionDeadline',
      'decisionDeadline',
      'proposalState',
      'latestVersionState',
    ].sort(),
  );
  expect(
    h.dataOf<CyclePage>(await list(eng.department.id, eng.head.account, { page: 2, pageSize: 1 }).expect(200)).items[0]
      .year,
  ).toBe(h.year + 2);
});

it('VD-45 and VD-45b conceal foreign and missing departments from a department head', async () => {
  for (const id of [des.department.id, randomUUID()]) {
    const response = await list(id, eng.head.account).expect(403);
    expect(h.codeOf(response)).toBe('BUDGET.NOT_YOUR_COST_CENTER');
  }
});

it('VD-45c distinguishes a missing department for both company-wide readers', async () => {
  for (const actor of [h.finance, h.boss.account]) {
    expect(h.codeOf(await list(randomUUID(), actor).expect(404))).toBe('DEPARTMENT.NOT_FOUND');
    await list(des.department.id, actor).expect(200);
  }
});

it('VD-45d and VD-46 include default pairs for an open year without a proposal or version', async () => {
  const page = h.dataOf<CyclePage>(await list(des.department.id, h.finance).expect(200));
  expect(page.items.find(({ year }) => year === h.next)).toMatchObject({
    costCenter: { id: des.department.unitId },
    proposalState: null,
    latestVersionState: null,
  });
});

it('VD-45e returns an empty page for an inactive Cost Center without qualifying pairs', async () => {
  const inactive = await h.departmentWithHead('D3-BC-INACTIVE');
  await h.ctx.sql.query("UPDATE cost_centers SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1", [
    inactive.department.unitId,
  ]);
  const page = h.dataOf<CyclePage>(await list(inactive.department.id, h.finance).expect(200));
  expect(page.items).toEqual([]);
  expect(page.pagination.totalItems).toBe(0);
});
