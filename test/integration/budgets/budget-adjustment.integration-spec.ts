import { Client } from 'pg';
import request from 'supertest';
import { adjustmentCalls, type AdjustmentWire } from '../../support/adjustment-calls';
import { InvoiceHarness } from '../../support/invoice-harness';
import { waitForLockWaiters } from '../../support/lock-wait';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;
const c = adjustmentCalls(h);

interface PageWire {
  items: AdjustmentWire[];
  pagination: { totalItems: number };
}
interface PackageWire {
  available: { amount: string };
  versionsTotal: { amount: string };
  versionsAdjustment: { amount: string };
  unallocated: { amount: string };
  overBy: { amount: string };
}

/**
 * The adjustment of the budget in the year (`AD-1.2`, `T-AD1`; budget-review-v2): only a transfer is made, at once, by Finance with the code of the mail. The source keeps the
 * forecast of the end of its year (Hành chính: base 180 tr, reserve 18 tr, 80 tr spent and 30 tr held, forecast 110 tr), a Cost Center with no version is given one (R-48),
 * every condition is looked at again when the transfer is made, and the kinds and the decision of before are refused with codes of their own.
 */
describe('Finance transfers budget between Cost Centers, and the kinds and the decision of before are retired (integration; AD-1.2, T-AD1)', () => {
  let admin: Unit;
  let sales: Unit;
  let fresh: Unit;
  let moved: Unit;
  let raced: Unit;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    admin = await h.departmentWithHead('P-AD1A');
    sales = await h.departmentWithHead('P-AD1S');
    fresh = await h.departmentWithHead('P-AD1N');
    moved = await h.departmentWithHead('P-AD1M');
    raced = await h.departmentWithHead('P-AD1T');
    await h.budgetFor(admin, { total: 180 * M, reserve: 18 * M, spent: 80 * M, held: 30 * M });
    await h.budgetFor(sales, { total: 100 * M });
    await h.budgetFor(moved, { total: 180 * M, reserve: 18 * M, spent: 80 * M, held: 30 * M });
    await h.budgetFor(raced, { total: 180 * M, reserve: 18 * M, spent: 80 * M, held: 30 * M });
    await c.ceilingLeaving(29);
    await h.lockedCycle();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('AC-7: a supplement, a return and a reduction of the ceiling are 422 BUDGET_ADJUSTMENT.KIND_RETIRED, with a code or without, whatever is not allocated', async () => {
    const ceiling = await c.ceilingOf();
    for (const refused of [
      c.supplement(sales, 20),
      c.supplement(sales, 30),
      c.giveBack(admin, 20),
      c.ask({ kind: 'CEILING_REDUCTION', amount: h.money(9 * M) }),
      c.challenge({
        year: h.year,
        kind: 'SUPPLEMENT',
        toCostCenterId: sales.department.unitId,
        amount: h.money(M),
        reason: 'x',
      }),
    ]) {
      expect(await c.refused(refused)).toEqual([422, 'BUDGET_ADJUSTMENT.KIND_RETIRED']);
    }
    expect(await c.ceilingOf()).toBe(ceiling);
  });

  it('T-AD1: Hành chính (base 180, reserve 18, forecast 110) does not give 90 tr (90 is below 110) and gives 20 tr (160 is not)', async () => {
    const below = await c.transfer(admin, sales, 90);
    expect([below.status, c.code(below)]).toEqual([422, 'BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR']);
    expect(c.details(below)).toMatchObject({ floorMinor: String(110 * M), afterMinor: String(90 * M) });
    expect(await c.made(c.transfer(admin, sales, 20))).toMatchObject({ kind: 'TRANSFER', state: 'APPROVED' });
    expect((await c.facts(admin))?.baseMinor).toBe(BigInt(160 * M));
  });

  it('T-AD1 (QĐ-111bh, AC-10): a transfer because the department changed its Cost Center moves what is left, 198 - 110 used = 88 tr, and no floor of the forecast: 170 tr is 422 although it is under the base, 181 tr is more than the base, 88 tr passes', async () => {
    const change = { transferReason: 'COST_CENTER_CHANGE' };
    const over = await c.transfer(moved, sales, 170, change);
    expect([over.status, c.code(over)]).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_REMAINING']);
    expect(c.details(over)).toMatchObject({
      costCenterId: moved.department.unitId,
      remainingMinor: String(88 * M),
      usedMinor: String(110 * M),
    });
    expect(await c.refused(c.transfer(moved, sales, 89, change))).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_REMAINING']);
    expect(await c.refused(c.transfer(moved, sales, 181, change))).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_BASE']);
    expect(await c.made(c.transfer(moved, sales, 88, change))).toMatchObject({
      kind: 'TRANSFER',
      transferReason: 'COST_CENTER_CHANGE',
    });
    expect(await c.refused(c.transfer(fresh, sales, 1))).toEqual([422, 'BUDGET_ADJUSTMENT.NO_BUDGET']);
  });

  it('FIX-E-O4: refuses an amount of nothing as INVALID_SHAPE (AMOUNT_NOT_POSITIVE) and an amount below nothing as MONEY_OUT_OF_RANGE', async () => {
    const of = (amount: string) => c.challenge({ ...c.transferBody(sales, admin, 1), amount: h.money(amount) });

    const nothing = await of('0');
    expect([nothing.status, c.code(nothing)]).toEqual([422, 'BUDGET_ADJUSTMENT.INVALID_SHAPE']);
    expect(c.details(nothing)).toEqual({ refusal: 'AMOUNT_NOT_POSITIVE' });
    expect(await c.refused(of('-1'))).toEqual([422, 'MONEY_OUT_OF_RANGE']);
  });

  it('F2: a money error points at the money object (`amount`) and a malformed text at the text inside it (`amount.amount`), as on every route that takes a money object', async () => {
    const of = (amount: string) => c.challenge({ ...c.transferBody(sales, admin, 1), amount: h.money(amount) });
    const errorOf = (res: { body: unknown }) =>
      (res.body as { error: { code: string; details: { path?: string; issues?: { path: string }[] } } }).error;

    expect(errorOf(await of('-1').expect(422)).details.path).toBe('amount');
    expect(errorOf(await of('1.5').expect(422))).toMatchObject({
      code: 'MONEY_SCALE_EXCEEDED',
      details: { path: 'amount' },
    });
    expect(errorOf(await of('abc').expect(422)).details.issues?.[0]?.path).toBe('amount.amount');
  });

  it('refuses the shapes a transfer does not have, and a Cost Center that is not one', async () => {
    const missing = { ...c.transferBody(sales, admin, 1), toCostCenterId: undefined };
    expect(await c.refused(c.challenge(missing))).toEqual([422, 'BUDGET_ADJUSTMENT.INVALID_SHAPE']);
    expect(await c.refused(c.transfer(sales, sales, 1))).toEqual([422, 'BUDGET_ADJUSTMENT.INVALID_SHAPE']);
    expect(
      await c.refused(
        c.challenge({ ...c.transferBody(sales, admin, 1), toCostCenterId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11' }),
      ),
    ).toEqual([404, 'BUDGET.COST_CENTER_NOT_FOUND']);
  });

  it('AC-7: nobody decides an adjustment any more: the spending approver is 409 DECISION_RETIRED, whatever the id or the body, and everybody else 403', async () => {
    const done = await c.made(c.transfer(sales, admin, 1));
    expect(done).toMatchObject({
      state: 'APPROVED',
      createdBy: { employeeId: h.finance.employeeId },
      decidedBy: { employeeId: h.finance.employeeId },
    });

    for (const body of [{ decision: 'APPROVE' }, { decision: 'REJECT', reason: 'Chưa cần' }]) {
      expect(await c.refused(c.decide(done.id, body))).toEqual([409, 'BUDGET_ADJUSTMENT.DECISION_RETIRED']);
    }
    expect(await c.refused(c.decide('3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11', { decision: 'APPROVE' }))).toEqual([
      409,
      'BUDGET_ADJUSTMENT.DECISION_RETIRED',
    ]);
    for (const account of [h.finance, sales.head.account]) {
      expect(await c.refused(c.decide(done.id, { decision: 'APPROVE' }, account))).toEqual([
        403,
        'AUTHORIZATION.FORBIDDEN',
      ]);
    }
  });

  /** Sends the calls while another connection holds the cycle of the year, so that both stand at the first lock of a transfer before either goes on. */
  const atOnce = async (calls: () => request.Test[]) => {
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM budget_cycles WHERE year = $1 FOR UPDATE', [h.year]);
      const sent = calls().map((call) => call.then((response) => response));
      await waitForLockWaiters(h.ctx.sql, sent.length);
      await holder.query('COMMIT');

      return await Promise.all(sent);
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }
  };
  const answersOf = (responses: readonly { status: number; body: unknown }[]) =>
    responses.map((response) => (response.status === 201 ? '201' : c.code(response))).sort();

  it('two transfers made at once never take the same surplus of the source: the same code sent twice makes one transfer, and of two codes only the later one still stands', async () => {
    // Base 180 tr, forecast 110 tr: 70 tr can leave, so one transfer of 40 tr fits and two do not.
    const ready = await c.coded(c.transferBody(raced, sales, 40));

    const twice = await atOnce(() => [c.confirm(ready), c.confirm(ready)]);

    expect(answersOf(twice)).toEqual(['201', 'CONFIRMATION.CODE_EXPIRED']);
    expect((await c.facts(raced))?.baseMinor).toBe(BigInt(140 * M));

    // 30 tr can still leave: each of two transfers of 20 tr fits alone, together they would go below the forecast. The second code closes the first.
    const earlier = await c.coded(c.transferBody(raced, sales, 20));
    const later = await c.coded(c.transferBody(raced, admin, 20));

    const both = await atOnce(() => [c.confirm(earlier), c.confirm(later)]);

    expect(both.map((response) => response.status)).toEqual([422, 201]);
    expect(c.code(both[0])).toBe('CONFIRMATION.CODE_EXPIRED');
    expect((await c.facts(raced))?.baseMinor).toBe(BigInt(120 * M));
    const taken = await h.ctx.sql.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM budget_adjustments WHERE from_cost_center_id = $1`,
      [raced.department.unitId],
    );
    expect(taken.rows[0].n).toBe(2);
  });

  it('R-48: a Cost Center with no version is given an approved version of origin ADJUSTMENT with the amount as its base and no reserve, and the amount is counted once', async () => {
    expect(await c.facts(fresh)).toBeUndefined();
    const done = await c.made(c.transfer(sales, fresh, 20));

    expect(done.createdVersionId).not.toBeNull();
    const version = await h.ctx.sql.query<{
      origin: string;
      state: string;
      base_minor: string;
      reserve_minor: string;
      proposal_id: string | null;
    }>(
      `SELECT origin::text, state::text, base_minor::text, reserve_minor::text, proposal_id FROM budget_versions WHERE id = $1`,
      [done.createdVersionId],
    );
    expect(version.rows[0]).toEqual({
      origin: 'ADJUSTMENT',
      state: 'APPROVED',
      base_minor: String(20 * M),
      reserve_minor: '0',
      proposal_id: null,
    });
    expect(await c.facts(fresh)).toMatchObject({
      baseMinor: BigInt(20 * M),
      versionBaseMinor: BigInt(20 * M),
      adjustmentMinor: 0n,
      reserveMinor: 0n,
    });
    await c.made(c.transfer(sales, fresh, 5));
    expect(await c.facts(fresh)).toMatchObject({
      baseMinor: BigInt(25 * M),
      versionBaseMinor: BigInt(20 * M),
      adjustmentMinor: BigInt(5 * M),
    });
  });

  it('a Cost Center whose version of the year is still being decided is not given another: a transfer to it is 409 VERSION_IN_FLIGHT, for its code and for making it', async () => {
    const waiting = await h.departmentWithHead('P-AD1V');
    const ready = await c.coded(c.transferBody(sales, waiting, 5));
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin, base_minor, reserve_minor, total_minor,
          currency, created_by_employee_id)
       VALUES (gen_random_uuid(), $1, $2, $3, 1, 'INITIAL', 'DRAFT', 'BASELINE_NO_PROPOSAL'::"BudgetVersionOrigin", 1000000, 0, 1000000, 'VND', $4)`,
      [h.seed.organizationId, waiting.department.unitId, h.year, h.finance.employeeId],
    );

    expect(await c.refused(c.transfer(sales, waiting, 5))).toEqual([409, 'BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT']);
    expect(await c.refused(c.confirm(ready))).toEqual([409, 'BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT']);
  });

  it('a transfer takes no room under the annual ceiling and frees none: with nothing left after a transfer, a version of another Cost Center is over the annual ceiling', async () => {
    const another = await h.departmentWithHead('P-AD1X');
    await c.ceilingLeaving(0);
    await c.made(c.transfer(sales, admin, 3));

    await h.reopenedCycle();
    try {
      await expect(h.budgetFor(another, { total: 5 * M })).rejects.toMatchObject({
        name: 'BudgetOverAnnualCeilingError',
      });
    } finally {
      await h.lockedCycle();
    }
    expect(await c.facts(another)).toBeUndefined();
  });

  it('AD1-01: a transfer is made only once the cycle of the year is locked: while it still takes proposals it is 409 CYCLE_NOT_LOCKED, to ask its code and to make it, and a year with no cycle is BUDGET_CYCLE.NOT_OPEN', async () => {
    const ready = await c.coded(c.transferBody(sales, admin, 1));

    await h.reopenedCycle();
    try {
      expect(await c.refused(c.transfer(sales, admin, 1))).toEqual([409, 'BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED']);
      expect(await c.refused(c.confirm(ready))).toEqual([409, 'BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED']);
    } finally {
      await h.lockedCycle();
    }
    expect(await c.refused(c.transfer(sales, admin, 1, { year: h.year + 9 }))).toEqual([409, 'BUDGET_CYCLE.NOT_OPEN']);
    // The refusals rolled back, so the code was not used up.
    await c.made(c.confirm(ready));
  });

  it('AD1-01: a Cost Center whose BM-10 waits for Finance has no budget of the year yet: a transfer to it is 409 BUDGET_IN_PREPARATION, and Finance still builds the version from the proposal', async () => {
    await c.ceilingLeaving(400);
    const waiting = await h.departmentWithHead('P-AD1W');
    await h.reopenedCycle();
    const proposal = await h.budgetProposed(waiting.head, waiting.department.unitId, 300 * M, h.year);
    await h.lockedCycle();

    expect(await c.refused(c.transfer(sales, waiting, 5, { transferReason: 'COST_CENTER_CHANGE' }))).toEqual([
      409,
      'BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION',
    ]);
    expect(await h.built(proposal.id)).toMatchObject({ state: 'DRAFT' });
  });

  it('AD1-04: money is not given to a Cost Center that was retired: a transfer to it is 409 FINANCE.SETUP_INCOMPLETE, for its code and for making it, while the retired one still gives', async () => {
    await c.ceilingLeaving(100);
    const old = await h.departmentWithHead('P-AD1R');
    await h.reopenedCycle();
    await h.budgetFor(old, { total: 50 * M });
    await h.lockedCycle();
    const ready = await c.coded(c.transferBody(sales, old, 5));
    await h.ctx.sql.query(`UPDATE cost_centers SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1`, [
      old.department.unitId,
    ]);

    expect(await c.refused(c.confirm(ready))).toEqual([409, 'FINANCE.SETUP_INCOMPLETE']);
    expect(await c.refused(c.transfer(sales, old, 5, { transferReason: 'COST_CENTER_CHANGE' }))).toEqual([
      409,
      'FINANCE.SETUP_INCOMPLETE',
    ]);
    expect(await c.made(c.transfer(old, sales, 10, { transferReason: 'COST_CENTER_CHANGE' }))).toMatchObject({
      kind: 'TRANSFER',
    });
  });

  it('AD1-03: the package of the cycle adds up the versions with the transfers approved for them: a transfer between two of them changes neither what they hold together nor what is not allocated', async () => {
    const packageOf = async () =>
      h.dataOf<PackageWire>(
        await request(h.server()).get(`/api/v1/budget-cycles/${h.year}/package`).set(h.as(h.finance)).expect(200),
      );
    await c.ceilingLeaving(29);
    const before = await packageOf();
    expect(before.unallocated.amount).toBe(String(29 * M));

    await c.made(c.transfer(sales, admin, 7));

    expect(await packageOf()).toMatchObject({
      versionsTotal: before.versionsTotal,
      versionsAdjustment: before.versionsAdjustment,
      unallocated: before.unallocated,
      overBy: { amount: '0' },
    });
    await request(h.server()).get(`/api/v1/budget-cycles/${h.year}/package`).set(h.as(sales.head.account)).expect(403);
  });

  it('is read by Finance and the spending approver in full, by the manager of a department for the Cost Centers of their own, with the filters and the pages', async () => {
    const read = async (account: Parameters<typeof h.as>[0], query: Record<string, unknown> = {}) =>
      h.dataOf<PageWire>(
        await request(h.server())
          .get('/api/v1/budget-adjustments')
          .query({ pageSize: 100, ...query })
          .set(h.as(account))
          .expect(200),
      );

    const all = await read(h.finance);
    expect(all.pagination.totalItems).toBeGreaterThan(8);
    expect((await read(h.deciderOf())).pagination.totalItems).toBe(all.pagination.totalItems);
    const own = await read(admin.head.account);
    expect(own.items.length).toBeGreaterThan(0);
    expect(
      own.items.every((one) => one.from?.id === admin.department.unitId || one.to?.id === admin.department.unitId),
    ).toBe(true);
    expect(all.items.every((one) => one.kind === 'TRANSFER' && one.state === 'APPROVED')).toBe(true);
    expect((await read(fresh.head.account, { costCenterId: admin.department.unitId })).items).toEqual([]);
    expect((await read(h.finance, { state: 'PENDING' })).items).toEqual([]);
    const page = await read(h.finance, { pageSize: 3, page: 2 });
    expect(page.items).toHaveLength(3);
    expect(page.pagination.totalItems).toBe(all.pagination.totalItems);
  });
});
