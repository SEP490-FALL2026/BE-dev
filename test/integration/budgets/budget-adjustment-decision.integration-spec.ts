import { Client } from 'pg';
import { budgetYearLockKey } from '../../../src/modules/budgets/public/budget-year-lock-key.policy';
import { adjustmentCalls } from '../../support/adjustment-calls';
import { InvoiceHarness } from '../../support/invoice-harness';
import { waitForLockWaiters } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;
const c = adjustmentCalls(h);

/**
 * What a transfer does and what the moment it is made changes (`FIX-AD1` AD1-05; US-06-20 AC-2, AC-4, AC-10, T-AD1; budget-review-v2, where the transfer is made at once and
 * nobody decides it): a transfer moves the figures the way the story says (what the Cost Centers hold together does not change), a transfer because the department changed its
 * Cost Center gives a Cost Center with no version the budget (R-48) and leaves the old one exactly what it used, the floor is looked at again after the code, a year that has
 * ended is not adjusted any more, the return of before is retired, and the locks of the years are taken the lower id first.
 */
describe('a transfer moves the budget the way the story says, and the moment it is made is the one that counts (integration; AD1-05)', () => {
  let admin: Unit;
  let sales: Unit;
  let old: Unit;
  let heir: Unit;
  let floor: Unit;
  let u5: Unit;
  let floorVersionId: string;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    admin = await h.departmentWithHead('P-AD5A');
    sales = await h.departmentWithHead('P-AD5S');
    old = await h.departmentWithHead('P-AD5O');
    heir = await h.departmentWithHead('P-AD5H');
    floor = await h.departmentWithHead('P-AD5F');
    u5 = await h.departmentWithHead('P-AD5U5');
    await h.budgetFor(admin, { total: 180 * M, reserve: 18 * M, spent: 80 * M, held: 30 * M });
    await h.budgetFor(sales, { total: 100 * M });
    // AC-10: the effective budget of 338 tr, 190 tr used (100 tr spent, 90 tr held).
    await h.budgetFor(old, { total: 308 * M, reserve: 30 * M, spent: 100 * M, held: 90 * M });
    floorVersionId = (await h.budgetFor(floor, { total: 180 * M, reserve: 18 * M, spent: 80 * M, held: 30 * M })).id;
    await h.budgetFor(u5, { total: 100 * M, reserve: 0 });
    await h.lockedCycle();
  }, 300000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  it('AC-2: a transfer takes 30 tr from one Cost Center and gives it to the other, and what the Cost Centers hold together and what is not allocated do not change', async () => {
    await c.ceilingLeaving(29);
    const [adminBefore, salesBefore, heldBefore, ceilingBefore] = [
      await c.facts(admin),
      await c.facts(sales),
      await c.allocated(),
      await c.ceilingOf(),
    ];

    const done = await c.made(c.transfer(admin, sales, 30));

    expect(done).toMatchObject({ state: 'APPROVED', createdVersionId: null });
    expect((await c.facts(admin))?.baseMinor).toBe((adminBefore?.baseMinor ?? 0n) - BigInt(30 * M));
    expect((await c.facts(sales))?.baseMinor).toBe((salesBefore?.baseMinor ?? 0n) + BigInt(30 * M));
    expect(await c.allocated()).toBe(heldBefore);
    expect(await c.ceilingOf()).toBe(ceilingBefore);
    expect((await c.facts(admin))?.reserveMinor).toBe(adminBefore?.reserveMinor);
    const told = await h.ctx.sql.query<{ recipient_employee_id: string }>(
      `SELECT recipient_employee_id FROM in_app_notifications WHERE code = 'BUDGET_ADJUSTMENT_TRANSFERRED' AND params->>'adjustmentId' = $1`,
      [done.id],
    );
    expect(told.rows.map((row) => row.recipient_employee_id).sort()).toEqual(
      [h.deciderOf().employeeId, admin.head.account.employeeId, sales.head.account.employeeId].sort(),
    );
  });

  it('AC-5, AC-7: a return of 20 tr to what is not allocated is retired: 422 KIND_RETIRED, the Cost Center holds what it held and what is not allocated is as it was', async () => {
    await c.ceilingLeaving(29);
    const [before, ceilingBefore] = [await c.facts(admin), await c.ceilingOf()];

    expect(await c.refused(c.giveBack(admin, 20))).toEqual([422, 'BUDGET_ADJUSTMENT.KIND_RETIRED']);

    expect((await c.facts(admin))?.baseMinor).toBe(before?.baseMinor);
    expect(await c.ceilingOf()).toBe(ceilingBefore);
    expect((await c.ceilingOf()) - (await c.allocated())).toBe(BigInt(29 * M));
  });

  it('AC-10, R-48: a transfer because the department changed its Cost Center gives the new one, which has no version, a budget of its own: 338 tr effective, 190 tr used, 148 tr moves, 149 tr does not, the old one keeps exactly what it used and the amount is counted once', async () => {
    expect(await c.facts(heir)).toBeUndefined();
    const heldBefore = await c.allocated();
    const change = { transferReason: 'COST_CENTER_CHANGE' };

    expect(await c.refused(c.transfer(old, heir, 149, change))).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_REMAINING']);
    const done = await c.made(c.transfer(old, heir, 148, change));

    expect(done.createdVersionId).not.toBeNull();
    const version = await h.ctx.sql.query<{ origin: string; state: string; base_minor: string; reserve_minor: string }>(
      `SELECT origin::text, state::text, base_minor::text, reserve_minor::text FROM budget_versions WHERE id = $1`,
      [done.createdVersionId],
    );
    expect(version.rows[0]).toEqual({
      origin: 'ADJUSTMENT',
      state: 'APPROVED',
      base_minor: String(148 * M),
      reserve_minor: '0',
    });
    expect(await c.facts(heir)).toMatchObject({
      baseMinor: BigInt(148 * M),
      versionBaseMinor: BigInt(148 * M),
      adjustmentMinor: 0n,
      reserveMinor: 0n,
    });
    const left = await c.facts(old);
    expect(left).toMatchObject({ baseMinor: BigInt(160 * M), reserveMinor: BigInt(30 * M) });
    expect((left?.baseMinor ?? 0n) + (left?.reserveMinor ?? 0n)).toBe(
      (left?.heldMinor ?? 0n) + (left?.spentMinor ?? 0n),
    );
    expect(await c.allocated()).toBe(heldBefore);
  });

  it('AC-4: the floor is looked at again after the code: a code for 20 tr is sent while the forecast is 110 tr (160 tr stay), and the transfer is refused when 70 tr more are held; nothing moves and the code is not used up', async () => {
    const ready = await c.coded(c.transferBody(floor, sales, 20));
    await h.commit(floor, floorVersionId, h.year, 70 * M, 'HELD');
    const before = await c.facts(floor);

    const refused = await c.confirm(ready).expect(422);

    expect(c.code(refused)).toBe('BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR');
    expect(c.details(refused)).toMatchObject({ afterMinor: String(160 * M) });
    expect(Number(c.details(refused).floorMinor)).toBeGreaterThan(160 * M);
    expect((await c.facts(floor))?.baseMinor).toBe(before?.baseMinor);
    const challenge = await h.ctx.sql.query<{ consumed_at: Date | null }>(
      `SELECT consumed_at FROM confirmation_challenges WHERE id = $1`,
      [ready.challengeId],
    );
    expect(challenge.rows[0].consumed_at).toBeNull();
  });

  it('a year that has ended is not adjusted any more: on 10 January of the year after, a transfer and its code are 422 BUDGET.YEAR_ENDED, and a decision is retired as on any day (AD1-07)', async () => {
    const done = await c.made(c.transfer(sales, admin, 1));
    const ready = await c.coded(c.transferBody(sales, admin, 1));
    const day = pretendBusinessToday(h.ctx.app, `${h.year + 1}-01-10`);

    try {
      expect(await c.refused(c.transfer(sales, admin, 1))).toEqual([422, 'BUDGET.YEAR_ENDED']);
      expect(await c.refused(c.confirm(ready))).toEqual([422, 'BUDGET.YEAR_ENDED']);
      expect(await c.refused(c.decide(done.id, { decision: 'REJECT', reason: 'Năm đã kết thúc' }))).toEqual([
        409,
        'BUDGET_ADJUSTMENT.DECISION_RETIRED',
      ]);
    } finally {
      day.mockRestore();
    }
  });

  it('takes the lock of the year of each Cost Center the lower id first, whatever the direction of the transfer: while the transfer waits for the higher one it already holds the lower one', async () => {
    const [low, high] = [admin, sales].sort((a, b) => (a.department.unitId < b.department.unitId ? -1 : 1));
    // From the higher id to the lower one: the order the transfer names them in is the opposite of the order it must lock them in.
    const ready = await c.coded(c.transferBody(high, low, 1));
    const holder = new Client({ connectionString: h.ctx.database.url });
    const probe = new Client({ connectionString: h.ctx.database.url });
    await Promise.all([holder.connect(), probe.connect()]);
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        budgetYearLockKey(high.department.unitId, h.year),
      ]);
      const making = c.confirm(ready).then((response) => response);
      await waitForLockWaiters(h.ctx.sql, 1);
      await probe.query('BEGIN');
      const free = await probe.query<{ free: boolean }>(
        'SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS free',
        [budgetYearLockKey(low.department.unitId, h.year)],
      );
      await probe.query('ROLLBACK');

      expect(free.rows[0].free).toBe(false);
      await holder.query('COMMIT');
      expect((await making).status).toBe(201);
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await probe.query('ROLLBACK').catch(() => undefined);
      await Promise.all([holder.end(), probe.end()]);
    }
  });

  it('U5: a transfer and a spend approval on the same Cost Center-year at once complete without deadlock and the spend decision reads the base after the transfer', async () => {
    // A request checked at 60M (a transfer of 30M still passes: 100-30=70 >= 60) whose current price is 75M: the spend decision after the transfer sees base 70M < 75M and bounces.
    const planId = await h.planOf(await h.subscription(10, 'K1'));
    const requestId = await h.waitingForApprover(u5, planId, { amount: 60 * M });
    await h.setPayments(requestId, { amount: 75 * M });
    const ready = await c.coded(c.transferBody(u5, sales, 30));

    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        budgetYearLockKey(u5.department.unitId, h.year),
      ]);

      const transferring = c.confirm(ready).then((res) => res);
      await waitForLockWaiters(h.ctx.sql, 1);
      const decidingSpend = h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).then((res) => res);
      await waitForLockWaiters(h.ctx.sql, 2);

      await holder.query('COMMIT');
      const [transferred, spend] = await Promise.all([transferring, decidingSpend]);

      expect(transferred.status).toBe(201);
      expect(spend.status).toBe(409);
      expect(c.code(spend)).toBe('SPEND.RECHECKED_RETURNED_TO_HEAD');
      expect(await c.facts(u5)).toMatchObject({ baseMinor: BigInt(70 * M), heldMinor: 0n });
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }
  });
});
