import request from 'supertest';
import type { MineVersionSummaryWire, MineWire } from '../../../src/modules/budgets/budget/budget.dto';
import { BudgetCheckRepo } from '../../../src/modules/requests/spend/budget-check.repo';
import { PendingSpendContributions } from '../../../src/modules/budgets/public/budgets.extension-points';
import { BudgetViewsHarness } from '../../support/budget-views-harness';

const h = new BudgetViewsHarness();
const M = 1_000_000;

describe('BR-MF4-05 budgetMine over PostgreSQL', () => {
  let counter = 0;
  let plan: string;
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    plan = await h.planOf(await h.subscription(10));
    await h
      .declareTaxProfile((await h.vendorOf(plan)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
      .expect(200);
  }, 240000);
  afterAll(async () => {
    await h.stop();
  });
  const unit = async () => h.departmentWithHead(`BV-M${++counter}`);
  const mine = async (u: Awaited<ReturnType<typeof unit>>, year = h.year) =>
    h.dataOf<{ budget: MineWire }>(await h.mine(u.head.account, year).expect(200)).budget;

  it('BR-MF1-06f / BR-MF4-05 shares pending reserve/unconfirmed and blocked rules, with the exact remaining boundary', async () => {
    const u = await unit();
    // A reserve of 75 (cap 15) lets the 55 take its 15 on its first check (budget-lite H2).
    const version = await h.budgetFor(u, { total: 100 * M, reserve: 75 * M, held: 30 * M, spent: 10 * M });
    const waiting = await h.paidRequest(u, plan, { amount: 20 * M });
    const reserve = await h.paidRequest(u, plan, { amount: 55 * M });
    const blocked = await h.paidRequest(u, plan, { amount: 500 * M });
    await h.sendOn([waiting, reserve, blocked], u.head.account).expect(201);
    const view = await mine(u);
    expect(view).toMatchObject({
      status: 'ACTIVE',
      base: { amount: String(100 * M) },
      reserve: { amount: String(75 * M) },
      committed: { amount: String(30 * M) },
      spent: { amount: String(10 * M) },
      pendingSpend: { amount: String(75 * M) },
      remainingBase: { amount: String(-15 * M) },
      remainingWithReserve: { amount: String(60 * M) },
      overBudget: false,
    });
    const pairs = [{ costCenterId: u.department.unitId, year: h.year }];
    const checks = h.ctx.app.get(BudgetCheckRepo, { strict: false });
    const pending = h.ctx.app.get(PendingSpendContributions, { strict: false });
    expect(await pending.totals(pairs)).toEqual(await checks.pendingMany(pairs, h.year));
    expect(await checks.pendingFor(u.department.unitId, h.year, null, h.year)).toBe(BigInt(75 * M));
    // 45 more are held: 60 over the base and 15 left with the reserve, which the edge takes whole.
    await h.commit(u, version.id, h.year, 45 * M, 'HELD');
    const tooMuch = await h.paidRequest(u, plan, { amount: 15 * M + 1 });
    const exact = await h.paidRequest(u, plan, { amount: 15 * M });
    expect(await h.route(tooMuch, u.head.account)).toMatchObject({ status: 'ROUTED', outcome: 'BLOCKED' });
    expect(await h.route(exact, u.head.account)).toMatchObject({ status: 'ROUTED', outcome: 'USES_RESERVE' });
  });

  it('QĐ-111z gives the head both deadlines and the state of the cycle, and no ceiling of a department nor the company amounts', async () => {
    const u = await unit();

    const open = await mine(u);

    expect(open.cycle).toMatchObject({
      submissionDeadline: `${h.year}-12-31`,
      decisionDeadline: `${h.year}-12-31`,
    });
    expect(open.cycle?.status).toBe('OPEN');
    expect(open).not.toHaveProperty('departmentCeiling');
    expect(open).not.toHaveProperty('annualCeiling');
    expect(open).not.toHaveProperty('sharedPoolReserve');
    await h.ctx.sql.query('UPDATE budget_cycles SET opened_at = NULL, opened_by_employee_id = NULL WHERE year = $1', [
      h.year,
    ]);
    expect((await mine(u)).cycle?.status).toBe('DRAFT');
    expect((await mine(u, h.year + 5)).cycle).toBeNull();
  });

  it('BR-MF4-05 reads unattached commitments without inventing approved amounts', async () => {
    const u = await unit();
    await h.unattached(u, h.next, 30 * M);
    expect(await mine(u, h.next)).toMatchObject({
      status: 'NO_ACTIVE_BUDGET',
      base: null,
      reserve: null,
      total: null,
      committed: { amount: String(30 * M) },
      remainingBase: null,
      remainingWithReserve: null,
    });
  });

  it('BR-MF4-05 preserves negative remaining amounts when actual spend exceeds budget', async () => {
    // Restore the fixture cycle after the test of the state of the cycle.
    await h.ctx.sql.query('UPDATE budget_cycles SET opened_at = now(), opened_by_employee_id = $2 WHERE year = $1', [
      h.year,
      h.finance.employeeId,
    ]);
    const u = await unit();
    await h.budgetFor(u, { total: 10 * M, spent: 11 * M });
    expect(await mine(u)).toMatchObject({ remainingWithReserve: { amount: String(-M) }, overBudget: true });
  });

  it('AF-12 BR-MF4-07 QĐ-100p: lists the sent versions of the department with their base, reserve and total', async () => {
    const u = await unit();
    await h.budgetFor(u, { total: 100 * M, reserve: 10 * M });

    const page = h.dataOf<{ items: MineVersionSummaryWire[] }>(
      await request(h.server())
        .get(`/api/v1/budgets/mine/versions?year=${h.year}`)
        .set(h.as(u.head.account))
        .expect(200),
    );

    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      state: 'APPROVED',
      base: { amount: String(100 * M) },
      reserve: { amount: String(10 * M) },
      total: { amount: String(110 * M) },
    });
  });
});
