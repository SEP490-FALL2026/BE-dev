import { BudgetCheckRepo } from '../../../src/modules/requests/spend/budget-check.repo';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SpendHarness, Unit } from '../../support/spend-harness';

const h = new SpendHarness();
const M = 1_000_000;

interface YearRowWire {
  year: number;
  cost: { amount: string };
  code: string | null;
  remaining: { amount: string } | null;
  shareBasisPoints: number | null;
}

describe('the check of the budget by year over PostgreSQL (US-06-12 AC-11 to AC-18)', () => {
  let plan: string;
  let taxedPlan: string;
  let unpricedPlan: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    plan = await h.planOf(await h.subscription(10));
    taxedPlan = await h.planOf(await h.subscription(10));
    unpricedPlan = await h.plan('K2');
    await h
      .declareTaxProfile((await h.vendorOf(plan)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
      .expect(200);
    await h
      .declareTaxProfile((await h.vendorOf(taxedPlan)).id, [
        { taxType: 'GTGT', ratePercent: '10', deductible: true },
        { taxType: 'TNDN nhà thầu', ratePercent: '5', deductible: false },
      ])
      .expect(200);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const unit = async (): Promise<Unit> => {
    counter += 1;

    return h.departmentWithHead(`P-Y${counter}`);
  };
  const checked = async (requestId: string, u: Unit) => {
    const outcome = await h.route(requestId, u.head.account);
    if (outcome.status !== 'ROUTED') throw new Error(`not checkable: ${outcome.reason}`);

    return outcome;
  };
  const years = async (requestId: string) =>
    h.dataOf<{ items: YearRowWire[] }>(await h.checkYears(requestId).expect(200)).items;
  const checkWire = async (requestId: string) =>
    h.dataOf<{ budgetCheck: { outcome: string; bindingTotal: { amount: string }; yearCount: number } }>(
      await h.checkOf(requestId).expect(200),
    ).budgetCheck;
  const rows = (table: string) => h.budgetRows(table);

  describe('the year is the year of the day the money goes out (AC-11, AC-12)', () => {
    it('uses the budget of the next year for a payment in it, and leaves this year as it was (AC-11)', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const id = await h.paidRequest(u, plan, { year: h.next, amount: 10 * M });

      await checked(id, u);

      expect(await years(id)).toEqual([expect.objectContaining({ year: h.next, code: 'NO_ACTIVE_BUDGET' })]);
      const table = h.dataOf<{ items: Array<{ costCenter: { id: string }; remaining: { amount: string } }> }>(
        await h.table(h.finance, { year: h.year, pageSize: 100 }).expect(200),
      );
      expect(table.items.find((row) => row.costCenter.id === u.department.unitId)?.remaining.amount).toBe(
        String(100 * M),
      );
    });

    it('leaves what was spent in another year out of what is left, and makes no request or commitment (AC-12)', async () => {
      const u = await unit();
      const version = await h.budgetFor(u, { total: 100 * M });
      await h.commit(u, version.id, h.year - 1, 90 * M, 'EXPENSED');
      const id = await h.paidRequest(u, plan, { amount: 15 * M });
      const [requests, commitments] = [await h.requestRows(), await rows('budget_commitments')];

      await checked(id, u);

      expect((await years(id))[0]).toMatchObject({ code: 'BUDGET_OK', remaining: { amount: String(100 * M) } });
      expect([await h.requestRows(), await rows('budget_commitments')]).toEqual([requests, commitments]);
    });

    it('counts what is held and what is spent once each, and a commitment that is released not at all', async () => {
      const u = await unit();
      const version = await h.budgetFor(u, { total: 100 * M, held: 30 * M, spent: 20 * M });
      await h.ctx.sql.query(
        `INSERT INTO budget_commitments (id, organization_id, request_id, cost_center_id, year, amount_minor, released_minor, released_at, currency, state, attached_version_id, attached_at)
         VALUES (gen_random_uuid(), $1, $7, $2, $3, $4, $4, now(), $5, 'RELEASED', $6, now())`,
        [
          h.seed.organizationId,
          u.department.unitId,
          h.year,
          99 * M,
          h.reporting,
          version.id,
          await h.fixtureRequestId(),
        ],
      );
      const id = await h.paidRequest(u, plan, { amount: 10 * M });

      await checked(id, u);

      expect((await years(id))[0].remaining).toEqual({ amount: String(50 * M), currency: 'VND' });
      // Finance reads the same figures in the table of budgets: held and spent apart, and what is left.
      const table = h.dataOf<{ items: Array<Record<string, unknown> & { costCenter: { id: string } }> }>(
        await h.table(h.finance, { year: h.year, pageSize: 100 }).expect(200),
      );
      // RV-10: the table also counts what waits for the spend decision (this request, 10), which its own check leaves out.
      expect(table.items.find((row) => row.costCenter.id === u.department.unitId)).toMatchObject({
        committed: { amount: String(30 * M) },
        spent: { amount: String(20 * M) },
        remaining: { amount: String(40 * M) },
        overCommitted: false,
      });
    });
  });

  describe('a request has one amount for one year (QĐ-109; was AC-15, AC-16, AC-18 over several years)', () => {
    it('QĐ-109: checks the one year of the amount on its own slice (AC-15)', async () => {
      // Rewritten from "every year on its own slice": the schedule over years is gone, so is the year without a budget it made.
      const u = await unit();
      await h.budgetFor(u, { total: 5_000_000 });
      const id = await h.paidRequest(u, plan, { amount: 2_400_000, year: h.year });

      const outcome = await checked(id, u);

      expect(outcome.outcome).toBe('WITHIN_BASE');
      expect(await years(id)).toEqual([
        expect.objectContaining({ year: h.year, code: 'BUDGET_OK', shareBasisPoints: 4800 }),
      ]);
      expect(await checkWire(id)).toMatchObject({ bindingTotal: { amount: '2400000' }, yearCount: 1 });
    });

    it('QĐ-109: has no forecast of a later payment to check or to add to what binds (AC-18)', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const id = await h.paidRequest(u, plan, { amount: 2_400_000, year: h.year });

      const outcome = await checked(id, u);

      expect(outcome.outcome).toBe('WITHIN_BASE');
      expect(await years(id)).toEqual([expect.objectContaining({ year: h.year, code: 'BUDGET_OK' })]);
      expect(await checkWire(id)).toMatchObject({ bindingTotal: { amount: '2400000' }, yearCount: 1 });
    });
  });

  describe('what the amount costs the company (FR-3.2, QĐ-109)', () => {
    it('is the price before tax: no estimate of the tax that is not deducted is added to the amount that is checked', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const taxed = await h.paidRequest(u, taxedPlan, { amount: 20 * M });
      const plain = await h.paidRequest(u, plan, { amount: 20 * M });

      await checked(taxed, u);
      await checked(plain, u);

      expect((await years(taxed))[0].cost).toEqual({ amount: String(20 * M), currency: 'VND' });
      expect((await years(plain))[0].cost).toEqual({ amount: String(20 * M), currency: 'VND' });
    });
  });

  describe('a request that cannot be checked is not a case for the check (AC-13, AC-17)', () => {
    it('stays as it is with no check, no step and no number when it has no price', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const sent = await h.sent(u.member, unpricedPlan);
      await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);

      const outcome = await h.route(sent.id, u.head.account);

      expect(outcome).toEqual({ status: 'NOT_CHECKABLE', reason: 'PRICE_MISSING' });
      expect(await h.state(sent.id)).toBe('AWAITING_SPEND_SUBMISSION');
      expect(await h.steps(sent.id, 'FINANCE_REVIEW')).toEqual([]);
      expect(await h.steps(sent.id, 'SPEND_APPROVAL')).toEqual([]);
      const checks = await h.ctx.sql.query(`SELECT 1 FROM request_budget_checks WHERE request_id = $1`, [sent.id]);
      expect(checks.rowCount).toBe(0);
    });

    it('is checked once the price is there, and the head did not type any amount', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const sent = await h.sent(u.member, unpricedPlan);
      await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
      expect(await h.route(sent.id, u.head.account)).toMatchObject({ status: 'NOT_CHECKABLE' });

      await h.setPayments(sent.id, { amount: 10 * M });

      expect(await h.route(sent.id, u.head.account)).toMatchObject({ status: 'ROUTED', outcome: 'WITHIN_BASE' });
    });

    it('QĐ-111an: an amount left in another currency is not checked and nothing converts it; once it is in dong it is checked as it stands', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const id = await h.paidRequest(u, plan, { amount: 100_000, currency: 'USD' }); // 1 000 USD, written in cents

      expect(await h.route(id, u.head.account)).toEqual({ status: 'NOT_CHECKABLE', reason: 'PRICE_MISSING' });
      expect(await h.state(id)).toBe('AWAITING_SPEND_SUBMISSION');
      const kept = await h.ctx.sql.query(`SELECT 1 FROM request_budget_checks WHERE request_id = $1`, [id]);
      expect(kept.rowCount).toBe(0);

      await h.setPayments(id, { amount: 25 * M });
      await checked(id, u);

      expect((await years(id))[0].cost.amount).toBe(String(25 * M));
    });
  });

  describe('pending spend carried across the new year (Q3 = A)', () => {
    it('counts a request still awaiting spend approval from last year in the current year, not the closed year', async () => {
      const u = await unit();
      await h.budgetFor(u, { total: 100 * M });
      const dec20 = pretendBusinessToday(h.ctx.app, `${h.year}-12-20`);
      try {
        const id = await h.paidRequest(u, plan, { amount: 3 * M });
        await checked(id, u);
      } finally {
        dec20.mockRestore();
      }

      const repo = h.ctx.app.get(BudgetCheckRepo, { strict: false });
      const cc = u.department.unitId;
      expect((await repo.pendingMany([{ costCenterId: cc, year: h.year }], h.year)).get(`${cc}:${h.year}`)).toBe(
        BigInt(3 * M),
      );
      expect(
        (await repo.pendingMany([{ costCenterId: cc, year: h.year + 1 }], h.year + 1)).get(`${cc}:${h.year + 1}`),
      ).toBe(BigInt(3 * M));
      expect(
        (await repo.pendingMany([{ costCenterId: cc, year: h.year }], h.year + 1)).get(`${cc}:${h.year}`),
      ).toBeUndefined();
    });
  });

  describe('spend decision across the new year boundary (U4)', () => {
    it('U4(a): checked on 31/12 and approved on 01/01 reprices to the new year and commits in Y+1 when Y+1 has an approved budget', async () => {
      const u = await unit();
      await h.budgetFor(u, { year: h.year, total: 100 * M });
      await h.budgetFor(u, { year: h.next, total: 100 * M });
      let id: string;
      const dec31 = pretendBusinessToday(h.ctx.app, `${h.year}-12-31`);
      try {
        id = (await h.sent(u.member, plan, { termMonths: 1 })).id;
        await h.decide(id, { decision: 'APPROVE' }, u.head.account).expect(200);
        await checked(id, u);
      } finally {
        dec31.mockRestore();
      }

      const jan1 = pretendBusinessToday(h.ctx.app, `${h.next}-01-01`);
      try {
        await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
      } finally {
        jan1.mockRestore();
      }

      const commitments = await h.ctx.sql.query<{ year: number; state: string }>(
        `SELECT year, state::text FROM budget_commitments WHERE request_id = $1`,
        [id],
      );
      expect(commitments.rows).toEqual([{ year: h.next, state: 'HELD' }]);
      const reqRow = await h.ctx.sql.query<{ budget_year: number | null }>(
        `SELECT budget_year FROM access_requests WHERE id = $1`,
        [id],
      );
      expect(reqRow.rows[0]?.budget_year).toBe(h.next);
    });

    it('U4(b): checked on 31/12 and decided on 01/01 without a Y+1 budget bounces with NO_APPROVED_BUDGET and creates no commitment', async () => {
      const u = await unit();
      await h.budgetFor(u, { year: h.year, total: 100 * M });
      let id: string;
      const dec31 = pretendBusinessToday(h.ctx.app, `${h.year}-12-31`);
      try {
        id = (await h.sent(u.member, plan, { termMonths: 1 })).id;
        await h.decide(id, { decision: 'APPROVE' }, u.head.account).expect(200);
        await checked(id, u);
      } finally {
        dec31.mockRestore();
      }

      const jan1 = pretendBusinessToday(h.ctx.app, `${h.next}-01-01`);
      try {
        const res = await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(409);
        const body = res.body as { error: { code: string; details?: { reasons?: string[] } } };
        expect(body.error.code).toBe('SPEND.RECHECKED_RETURNED_TO_HEAD');
        expect(body.error.details?.reasons).toContain('NO_APPROVED_BUDGET');
      } finally {
        jan1.mockRestore();
      }

      const commitments = await h.ctx.sql.query(`SELECT 1 FROM budget_commitments WHERE request_id = $1`, [id]);
      expect(commitments.rowCount).toBe(0);
    });
  });
});
