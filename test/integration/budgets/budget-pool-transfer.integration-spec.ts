import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { BudgetFactsRepo } from '../../../src/modules/budgets/budget/budget-facts.repo';
import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { BudgetReviewPoolWatchService } from '../../../src/modules/budgets/review/budget-review-pool-watch.service';
import { adjustmentCalls } from '../../support/adjustment-calls';
import { withVersionForm } from '../../support/budget-form';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const c = adjustmentCalls(h);
describe('Finance transfers between a department and the pool over HTTP and email codes', () => {
  let eng: Unit;
  let des: Unit;
  let fresh: Unit;
  let draftId: string;
  let restoreClock: ReturnType<typeof pretendBusinessToday>;
  let sequence = 0;
  const body = (kind: string, amount: bigint, extra: object = {}) => ({
    year: h.year,
    kind,
    amount: { amount: amount.toString() },
    reason: `Pool transfer ${++sequence}`,
    ...extra,
  });
  const make = async (payload: Record<string, unknown>) => c.confirm(await c.coded(payload));
  const cycle = async () =>
    h.dataOf<{
      sharedPoolReserve: { amount: string };
      sharedPoolReserveEffective: string | null;
      sharedPoolTransferred: string;
      available: { amount: string };
    }>(await request(h.server()).get(`/api/v1/budget-cycles/${h.year}`).set(h.as(h.finance)).expect(200));
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    eng = await h.departmentWithHead('BP-ENG');
    des = await h.departmentWithHead('BP-DES');
    fresh = await h.departmentWithHead('BP-FRESH');
    const sending = await h.departmentWithHead('BP-SEND');
    await h.budgetFor(eng, { total: 600_000_000, spent: 550_000_000 });
    await h.budgetFor(des, { total: 500_000_000 });
    const proposal = await h.budgetProposed(sending.head, sending.department.unitId, undefined, h.year);
    draftId = (await h.built(proposal.id, { base: h.money(635_000_000), reserve: h.money(0) })).id;
    const subscriptionId = await h.subscription(1, 'K2', {
      monthlyPrice: '1',
      startDate: `${h.year}-01-01`,
      endDate: `${h.year}-12-31`,
    });
    const vendor = await h.vendorOf(await h.planOf(subscriptionId));
    restoreClock = pretendBusinessToday(h.ctx.app, `${h.year}-12-31`);
    await h.recordPurchase(vendor.id, {
      subscriptionId,
      netMinor: 210_000_000n,
      serviceMonth: `${h.year}-01-01`,
      issuedOn: `${h.year}-01-02`,
      poolFigures: {
        expectedMinor: null,
        varianceMinor: 210_000_000n,
        varianceMonth: `${h.year}-01-01`,
        inReview: false,
      },
    });
    await h.ctx.sql.query(
      'UPDATE budget_cycles SET annual_ceiling_minor = 2000000000, shared_pool_reserve_minor = 200000000 WHERE year = $1',
      [h.year],
    );
    await h.lockedCycle();
    const spent = (await h.ctx.app.get(SharedPoolLineFactsService).yearFigures(h.year)).unallocatedMinor;
    expect(spent).toBeGreaterThan(200_000_000n);
    expect(spent).toBeLessThan(230_000_000n);
  }, 300000);
  afterAll(async () => {
    restoreClock?.mockRestore();
    await h.stop();
  });

  it('VD-7 / VD-13: signs TO_SHARED_POOL, lowers source base, leaves unallocated unchanged and clears overReserve on table/pool figures', async () => {
    const before = await cycle();
    const allocatedBefore = await c.allocated();
    expect(
      h.dataOf<{ sharedPoolOverReserve: boolean }>(await h.summary(h.finance, { year: h.year }).expect(200))
        .sharedPoolOverReserve,
    ).toBe(true);
    const made = await c.made(make(body('TO_SHARED_POOL', 30_000_000n, { fromCostCenterId: eng.department.unitId })));
    expect(made).toMatchObject({ kind: 'TO_SHARED_POOL', state: 'APPROVED', to: null });
    expect((await c.facts(eng))?.baseMinor).toBe(570_000_000n);
    const after = await cycle();
    expect(after).toMatchObject({
      sharedPoolReserve: { amount: '200000000' },
      sharedPoolReserveEffective: '230000000',
      sharedPoolTransferred: '+30000000',
    });
    expect(BigInt(before.available.amount) - allocatedBefore).toBe(
      BigInt(after.available.amount) - (await c.allocated()),
    );
    expect(
      h.dataOf<{ sharedPoolOverReserve: boolean }>(await h.summary(h.finance, { year: h.year }).expect(200))
        .sharedPoolOverReserve,
    ).toBe(false);
    expect(
      await h.ctx.app.get(BudgetReviewPoolWatchService).figuresOf(h.seed.organizationId, h.year, 12),
    ).toMatchObject({ reserveMinor: 230_000_000n, overReserve: false });
  });
  it('VD-8: keeps the forecast floor for the source of TO_SHARED_POOL', async () => {
    expect(
      await c.refused(c.challenge(body('TO_SHARED_POOL', 60_000_000n, { fromCostCenterId: eng.department.unitId }))),
    ).toEqual([422, 'BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR']);
  });
  it('VD-9: permits exactly the effective reserve after ended-month spending and the running-month estimate', async () => {
    const spent = (await h.ctx.app.get(SharedPoolLineFactsService).yearFigures(h.year)).unallocatedMinor;
    // The fixture has one unheld seat at one dong per month on December 31.
    const running = 1n;
    const remaining = BigInt((await cycle()).sharedPoolReserveEffective ?? '0') - spent - running;
    const refused = await c
      .challenge(body('FROM_SHARED_POOL', remaining + 1n, { toCostCenterId: des.department.unitId }))
      .expect(422);
    expect(c.code(refused)).toBe('BUDGET_ADJUSTMENT.OVER_POOL_REMAINING');
    expect(c.details(refused)).toMatchObject({
      poolRemaining: remaining.toString(),
      poolSpent: spent.toString(),
      runningMonthEstimate: running.toString(),
    });
    expect(
      await c.made(make(body('FROM_SHARED_POOL', remaining, { toCostCenterId: des.department.unitId }))),
    ).toMatchObject({ kind: 'FROM_SHARED_POOL', from: null });
    expect((await cycle()).sharedPoolReserveEffective).toBe((spent + running).toString());
  });
  it('VD-F10 VD-10: creates a 50 million ADJUSTMENT budget for a receiver with no budget or work in progress', async () => {
    const budgets = h.ctx.app.get(BudgetFactsRepo);
    const delta = await budgets.sharedPoolDeltaOfYear(h.seed.organizationId, h.year);
    await request(h.server())
      .patch(`/api/v1/budget-cycles/${h.year}`)
      .set(h.as(h.finance))
      .send({ sharedPoolReserve: { amount: (270_000_000n - delta).toString() }, reason: 'Fund the fresh department' })
      .expect(200);
    const made = await c.made(make(body('FROM_SHARED_POOL', 50_000_000n, { toCostCenterId: fresh.department.unitId })));
    expect(made.createdVersionId).not.toBeNull();
    const row = await h.ctx.sql.query<{ origin: string; base: string; decider_role: string }>(
      `SELECT v.origin::text, v.base_minor::text AS base, d.decider_role
         FROM budget_versions v JOIN budget_version_decisions d ON d.version_id = v.id WHERE v.id = $1`,
      [made.createdVersionId],
    );
    expect(row.rows[0]).toEqual({ origin: 'ADJUSTMENT', base: '50000000', decider_role: 'FINANCE' });
  });
  it('VD-11: rejects invalid pool shapes, transferReason and disallowed request ids on challenge and create', async () => {
    for (const payload of [
      body('TO_SHARED_POOL', 1n, { fromCostCenterId: eng.department.unitId, toCostCenterId: des.department.unitId }),
      body('FROM_SHARED_POOL', 1n),
      body('TO_SHARED_POOL', 1n, { fromCostCenterId: eng.department.unitId, transferReason: 'COST_CENTER_CHANGE' }),
    ]) {
      expect(await c.refused(c.challenge(payload))).toEqual([422, 'BUDGET_ADJUSTMENT.INVALID_SHAPE']);
      expect(await c.refused(c.ask(payload))).toEqual([422, 'BUDGET_ADJUSTMENT.INVALID_SHAPE']);
    }
    for (const payload of [
      body('FROM_SHARED_POOL', 1n, { toCostCenterId: des.department.unitId, requestId: randomUUID() }),
      body('TO_SHARED_POOL', 1n, { fromCostCenterId: eng.department.unitId, adjustmentRequestId: randomUUID() }),
    ]) {
      expect(await c.refused(c.challenge(payload))).toEqual([422, 'VALIDATION_ERROR']);
      expect(await c.refused(c.ask(payload))).toEqual([422, 'VALIDATION_ERROR']);
    }
  });
  it('VD-12: annual submission uses effective 230 million reserve and effective source bases at both example totals', async () => {
    const budgets = h.ctx.app.get(BudgetFactsRepo);
    const delta = await budgets.sharedPoolDeltaOfYear(h.seed.organizationId, h.year);
    await request(h.server())
      .patch(`/api/v1/budget-cycles/${h.year}`)
      .set(h.as(h.finance))
      .send({
        sharedPoolReserve: { amount: (230_000_000n - delta).toString() },
        reason: 'Keep effective reserve at 230 million',
      })
      .expect(200);
    const allocated = await c.allocated();
    for (const [total, status] of [
      [1_775_000_000n, 409],
      [1_765_000_000n, 200],
    ] as const) {
      await h
        .updateVersion(draftId, { base: { amount: (total - allocated).toString() }, reserve: h.money(0) })
        .expect(200);
      const response = await withVersionForm(
        request(h.server()).post(`/api/v1/budget-versions/${draftId}/submission`).set(h.as(h.finance)),
        { ctx: h.ctx, storage: h.storage, versionId: draftId, employeeId: h.finance.employeeId },
      ).expect(status);
      if (status === 409) expect(h.codeOf(response)).toBe('BUDGET_VERSION.OVER_CEILING');
    }
  });
  it('VD-14: retains KIND_RETIRED for supplement, return and ceiling reduction', async () => {
    for (const kind of ['SUPPLEMENT', 'RETURN', 'CEILING_REDUCTION'])
      expect(await c.refused(c.challenge(body(kind, 1n)))).toEqual([422, 'BUDGET_ADJUSTMENT.KIND_RETIRED']);
  });
  it('rechecks a reserve set to null after code issuance, rolls back verification, then accepts the same code when funded', async () => {
    const year = h.year + 1;
    await h.lockedCycle(year);
    await h.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = 1 WHERE year = $1', [year]);
    const coded = await c.coded(body('FROM_SHARED_POOL', 1n, { year, toCostCenterId: des.department.unitId }));
    await h.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = NULL WHERE year = $1', [year]);
    const refused = await c.confirm(coded).expect(422);
    expect(c.code(refused)).toBe('BUDGET_ADJUSTMENT.OVER_POOL_REMAINING');
    expect(c.details(refused)).toMatchObject({ poolRemaining: '0', poolSpent: '0', runningMonthEstimate: '0' });
    await h.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = 1 WHERE year = $1', [year]);
    await c.confirm(coded).expect(201);
  });
  it('VD-15: IT Admin and department head cannot create or request a code for a pool transfer', async () => {
    for (const account of [h.it1, eng.head.account])
      for (const path of ['', '/confirmation-challenges']) {
        const response = await request(h.server())
          .post(`/api/v1/budget-adjustments${path}`)
          .set(h.as(account))
          .send(body('TO_SHARED_POOL', 1n, { fromCostCenterId: eng.department.unitId }))
          .expect(403);
        expect(h.codeOf(response)).toBe('AUTHORIZATION.FORBIDDEN');
      }
  });
});
