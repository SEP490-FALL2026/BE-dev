import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SpendHarness, type Unit } from '../../support/spend-harness';
import type { ApiAccount } from '../../support/api-accounts';
import { createDepartment } from '../../support/builders/organization.builder';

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
}, 300_000);
afterAll(async () => h.stop());

it('VD-44 returns visible states without amounts, sorted and paged by year and Cost Center', async () => {
  await h.budgetProposed(eng.head, eng.department.unitId, undefined, h.year + 3);
  const response = await list(eng.department.id, eng.head.account, { pageSize: 1 }).expect(200);
  const page = h.dataOf<CyclePage>(response);
  expect(page.items).toHaveLength(1);
  expect(page.items[0]).toMatchObject({
    year: h.year + 3,
    costCenter: { id: eng.department.unitId },
    proposalState: 'SUBMITTED',
  });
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

it('VD-45c returns an empty page to Finance for a department that never had a Cost Center', async () => {
  const department = await createDepartment(h.ctx, h.admin, { code: 'D3-BC-NO-CC', name: 'No Cost Center' });
  const page = h.dataOf<CyclePage>(await list(department.id, h.finance).expect(200));
  expect(page.items).toEqual([]);
  expect(page.pagination.totalItems).toBe(0);
});

it('VD-45d includes default pairs for an open year without a proposal or version', async () => {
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

const defaultDraft = async (costCenterId: string, year: number, number = 1) => {
  await h.ctx.sql.query(
    `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin,
       base_minor, reserve_minor, total_minor, currency, created_by_employee_id)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 'INITIAL', 'DRAFT', 'BASELINE_NO_PROPOSAL', 1000000, 0, 1000000, 'VND', $5)`,
    [h.seed.organizationId, costCenterId, year, number, h.finance.employeeId],
  );
};

async function replaceCostCenter(unit: Unit, code?: string): Promise<string> {
  const id = randomUUID();
  await h.ctx.sql.query("UPDATE cost_centers SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1", [
    unit.department.unitId,
  ]);
  await h.ctx.sql.query(
    `INSERT INTO cost_centers (id, organization_id, code, name, kind, department_id, linked_at)
      VALUES ($1, $2, $3, 'Replacement Cost Center', 'UNIT', $4, now())`,
    [id, h.seed.organizationId, code ?? `CC-${id.slice(0, 8)}`, unit.department.id],
  );
  return id;
}

it('Z4-a pages two Cost Centers in the same year by ascending code', async () => {
  const unit = await h.departmentWithHead('D3-BC-PAGES');
  const oldId = unit.department.unitId;
  const replacementId = await replaceCostCenter(unit, 'AA-D3-BC-PAGES');
  await h.ctx.sql.query("UPDATE cost_centers SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1", [
    replacementId,
  ]);
  await defaultDraft(oldId, h.year);
  await defaultDraft(replacementId, h.year);

  for (const [page, id] of [
    [1, replacementId],
    [2, oldId],
  ] as const) {
    const result = h.dataOf<CyclePage>(await list(unit.department.id, h.finance, { page, pageSize: 1 }).expect(200));
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ year: h.year, costCenter: { id } });
    expect(result.pagination.totalItems).toBe(2);
  }
});

it('VD-44b filters versions before selecting the latest version a head may see', async () => {
  const unit = await h.departmentWithHead('D3-BC-VERSIONS');
  await h.budgetFor(unit, { total: 100_000_000 });
  await defaultDraft(unit.department.unitId, h.year, 2);
  for (const [reader, state] of [
    [unit.head.account, 'APPROVED'],
    [h.finance, 'DRAFT'],
  ] as const) {
    const page = h.dataOf<CyclePage>(await list(unit.department.id, reader).expect(200));
    expect(page.items.find(({ year }) => year === h.year)?.latestVersionState).toBe(state);
  }
});

it('VD-44c a hidden draft of the former Cost Center cannot affect pages or totals for the head', async () => {
  const unit = await h.departmentWithHead('D3-BC-HIDDEN');
  const currentId = await replaceCostCenter(unit);
  const pages = async () =>
    Promise.all(
      [1, 2].map(async (page) =>
        h.dataOf<CyclePage>(await list(unit.department.id, unit.head.account, { page, pageSize: 4 }).expect(200)),
      ),
    );
  const before = await pages();
  await defaultDraft(unit.department.unitId, h.next);
  const after = await pages();
  expect(after).toEqual(before);
  expect(after[0].items.find(({ year }) => year === h.next)).toMatchObject({
    costCenter: { id: currentId },
    proposalState: null,
    latestVersionState: null,
  });
  expect(after[1].items).toEqual([]);
  const company = h.dataOf<CyclePage>(await list(unit.department.id, h.finance).expect(200));
  expect(company.items.find(({ year }) => year === h.next)).toMatchObject({
    costCenter: { id: unit.department.unitId },
    latestVersionState: 'DRAFT',
  });
});

it('VD-46 excludes a draft budget cycle', async () => {
  const draft = h.year + 4;
  await h.ctx.sql.query(
    `INSERT INTO budget_cycles (id, organization_id, year, submission_deadline, decision_deadline,
        annual_ceiling_minor, shared_pool_reserve_minor, currency, updated_at)
      VALUES (gen_random_uuid(), $1, $2, make_date($2, 9, 1), make_date($2, 10, 1), 0, 0, 'VND', now())`,
    [h.seed.organizationId, draft],
  );
  const page = h.dataOf<CyclePage>(await list(eng.department.id, eng.head.account).expect(200));
  expect(page.items.map(({ year }) => year)).not.toContain(draft);
});

it('VD-46b the head sees submitted proposals of the old and current Cost Centers', async () => {
  const unit = await h.departmentWithHead('D3-BC-HISTORY');
  await h.budgetProposed(unit.head, unit.department.unitId, undefined, h.year);
  const currentId = await replaceCostCenter(unit);
  await h.budgetProposed(unit.head, currentId, undefined, h.next);
  const page = h.dataOf<CyclePage>(await list(unit.department.id, unit.head.account).expect(200));
  expect(page.items.find(({ year }) => year === h.year)).toMatchObject({
    costCenter: { id: unit.department.unitId },
    proposalState: 'SUBMITTED',
  });
  expect(page.items.find(({ year }) => year === h.next)).toMatchObject({
    costCenter: { id: currentId },
    proposalState: 'SUBMITTED',
  });
});

it('VD-46c shows the latest proposal even when it was withdrawn', async () => {
  const unit = await h.departmentWithHead('D3-BC-PROPOSALS');
  const first = await h.budgetProposed(unit.head, unit.department.unitId, undefined, h.next);
  await h.giveBack(first.id, { reason: 'Refresh the workbook' }, h.finance).expect(200);
  const resubmitted = await h.resubmit(first.id, h.bm10(), unit.head.account).expect(201);
  const { proposal: second } = h.dataOf<{ proposal: { id: string } }>(resubmitted);
  await h.withdraw(second.id, unit.head.account).expect(200);
  const page = h.dataOf<CyclePage>(await list(unit.department.id, unit.head.account).expect(200));
  expect(page.items.find(({ year }) => year === h.next)?.proposalState).toBe('WITHDRAWN');
});
