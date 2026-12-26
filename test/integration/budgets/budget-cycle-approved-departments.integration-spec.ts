import request from 'supertest';
import { CycleRepo } from '../../../src/modules/budgets/cycle/cycle.repo';
import { CycleReserveService } from '../../../src/modules/budgets/cycle/cycle-reserve.service';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { BudgetHarness } from '../../support/budget-harness';
import { addDays } from '../../support/department-harness';

const h = new BudgetHarness();

describe('department approval of the shared-pool reserve (PostgreSQL)', () => {
  beforeAll(async () => h.start(), 240000);
  afterAll(async () => h.stop());

  async function lockCycle(year: number) {
    const deadline = addDays(h.today(), -1);
    await h.ctx.sql.query(
      `INSERT INTO budget_cycles
         (id, organization_id, year, submission_deadline, decision_deadline, annual_ceiling_minor,
          shared_pool_reserve_minor, currency, opened_by_employee_id, opened_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3::date, $3::date + 14, 10000000, 1000000, 'VND', $4, now(), now())
       ON CONFLICT (organization_id, year) DO UPDATE SET submission_deadline = EXCLUDED.submission_deadline,
          decision_deadline = EXCLUDED.decision_deadline, annual_ceiling_minor = EXCLUDED.annual_ceiling_minor,
          shared_pool_reserve_minor = EXCLUDED.shared_pool_reserve_minor,
          opened_by_employee_id = EXCLUDED.opened_by_employee_id, opened_at = EXCLUDED.opened_at`,
      [h.seed.organizationId, year, deadline, h.finance.employeeId],
    );
  }

  async function approveCurrentCenters() {
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin,
         base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_at, sent_by_employee_id)
       SELECT gen_random_uuid(), cc.organization_id, cc.id, $1, 1, 'INITIAL', 'APPROVED', 'ADJUSTMENT',
              0, 0, 0, 'VND', $2, now(), $2
         FROM cost_centers cc WHERE cc.kind = 'UNIT' AND cc.status = 'ACTIVE'
           AND NOT EXISTS (SELECT 1 FROM budget_versions v WHERE v.cost_center_id = cc.id AND v.year = $1)`,
      [h.year, h.finance.employeeId],
    );
  }

  it('VD-F5 locks reserve once both departments with Unit Cost Centers have approved', async () => {
    await h.departmentWithUnit('F5-UNIT');
    const noCenter = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/departments')
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ code: 'F5-NONE', name: 'Design' })
        .expect(201),
    );
    await h.ctx.sql.query('UPDATE departments SET effective_from = $2::date WHERE id = $1', [noCenter.id, h.today()]);
    await lockCycle(h.year);
    await approveCurrentCenters();
    const organization = h.ctx.app.get(OrganizationReadApi);
    const departmentIds = await organization.getActiveDepartmentIds(h.year);
    const centers = await organization.getUnitCostCenterIds(departmentIds);
    expect(departmentIds).toContain(noCenter.id);
    expect(centers.has(noCenter.id)).toBe(false);
    expect(centers.size).toBe(2);

    const response = await request(h.server())
      .patch(`/api/v1/budget-cycles/${h.year}`)
      .set(h.as(h.finance))
      .send({ sharedPoolReserve: { amount: '1200000' }, reason: 'Adjust reserve' });
    expect(response.status).toBe(409);
    expect(h.codeOf(response)).toBe('BUDGET_CYCLE.LOCKED');
  });

  it('VD-F5c only evaluates departments effective in each of the two years', async () => {
    const future = await h.departmentWithUnit('F5-NEXT');
    await h.ctx.sql.query('UPDATE departments SET effective_from = $2::date WHERE id = $1', [
      future.id,
      `${h.next}-01-01`,
    ]);
    await lockCycle(h.next);
    const repo = h.ctx.app.get(CycleRepo);
    const current = await repo.findByYear(h.seed.organizationId, h.year);
    const next = await repo.findByYear(h.seed.organizationId, h.next);
    if (current === null || next === null) throw new Error('The integration fixture needs both cycles');
    const approved = await h.ctx.app.get(CycleReserveService).approvedYearsOf([current, next]);
    expect(approved).toEqual(new Set([h.year]));
  });
});
