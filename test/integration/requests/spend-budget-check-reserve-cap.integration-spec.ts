import request from 'supertest';
import { pretendBusinessToday } from '../../support/pretend-today';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness, type BudgetSpec, type Unit } from '../../support/spend-harness';

const h = new SpendHarness();
const M = 1_000_000;

interface CheckRow {
  trigger: string;
  outcome: string;
  block_reasons: string[];
  reserve_draw_minor: string | null;
}

/**
 * budget-lite H2 (Owner 03/12, Q-9 = B, Q-10 = B) over PostgreSQL: on its first check a request, with the earlier items of its ticket that
 * passed, takes at most 20 % of the reserve. Base 200, reserve 20 (cap 4), 190 spent: 10 left of the base (all in millions).
 */
describe('the cap of the reserve on the first check of a request (integration, real PostgreSQL)', () => {
  let w: TicketWorld;
  let plan: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    w = await buildTicketWorld(h);
    h.boss = w.c1;
    plan = await h.planOf(await h.subscription(10));
    await h
      .declareTaxProfile((await h.vendorOf(plan)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
      .expect(200);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const unit = async (
    budget: BudgetSpec = { total: 200 * M, reserve: 20 * M, spent: 190 * M },
  ): Promise<{ u: Unit; versionId: string }> => {
    counter += 1;
    const u = await h.departmentWithHead(`P-CAP${counter}`);
    const version = await h.budgetFor(u, budget);

    return { u, versionId: version.id };
  };
  const checks = async (requestId: string) =>
    (
      await h.ctx.sql.query<CheckRow>(
        `SELECT trigger::text, outcome::text, block_reasons, reserve_draw_minor::text
           FROM request_budget_checks WHERE request_id = $1 ORDER BY number`,
        [requestId],
      )
    ).rows;
  const lastCheck = async (requestId: string) => (await checks(requestId)).at(-1);
  const send = async (requestIds: string[], u: Unit, confirmations?: { requestId: string; reason: string }[]) =>
    h.dataOf<{ results: { requestId: string; outcome: string; stopReason: string | null }[] }>(
      await h.sendOn(requestIds, u.head.account, confirmations).expect(201),
    ).results;
  const confirm = (requestId: string) => ({ requestId, reason: 'The reserve covers it' });
  const stopReasons = async (requestId: string) =>
    (
      await h.ctx.sql.query<{ stop_reason: string | null }>(
        `SELECT stop_reason FROM spend_batch_items WHERE request_id = $1`,
        [requestId],
      )
    ).rows.map((row) => row.stop_reason);
  /** What the request screen of `account` shows of the first check (SPEC §3.2): the draw and the cap. */
  const shown = async (requestId: string, account: Parameters<typeof h.fetch>[1]) => {
    const { spend } = h.dataOf<{ request: { spend: { reserveDraw: unknown; reserveDrawCap: unknown } } }>(
      await h.fetch(requestId, account).expect(200),
    ).request;

    return [spend.reserveDraw, spend.reserveDrawCap];
  };
  const dong = (amount: number) => ({ amount: String(amount), currency: 'VND' });
  const route = async (requestId: string, u: Unit) => {
    const routed = await h.route(requestId, u.head.account);
    if (routed.status !== 'ROUTED') throw new Error(`not checkable: ${routed.reason}`);

    return routed.outcome;
  };

  it('AC-5: a first check over the cap is blocked and keeps what it would take; within the cap it uses the reserve', async () => {
    const { u } = await unit();
    const over = await h.paidRequest(u, plan, { amount: 15 * M });

    expect(await send([over], u)).toEqual([
      expect.objectContaining({ outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await checks(over)).toEqual([
      {
        trigger: 'SUBMISSION',
        outcome: 'BLOCKED',
        block_reasons: ['RESERVE_DRAW_OVER_CAP'],
        reserve_draw_minor: String(5 * M),
      },
    ]);
    expect(await stopReasons(over)).toEqual(['RESERVE_DRAW_OVER_CAP']);

    const { u: other } = await unit();
    const within = await h.paidRequest(other, plan, { amount: 12 * M });

    expect(await send([within], other)).toEqual([
      expect.objectContaining({ outcome: 'AWAITING_RESERVE_CONFIRMATION', stopReason: null }),
    ]);
    expect(await lastCheck(within)).toMatchObject({ outcome: 'USES_RESERVE', reserve_draw_minor: String(2 * M) });
  });

  it('AC-6 Q-10 (1): a request blocked on the cap is judged again when sent again with fewer', async () => {
    const { u } = await unit();
    const id = await h.paidRequest(u, plan, { amount: 15 * M });
    await send([id], u);
    await h.setPayments(id, { amount: 14.5 * M });

    expect(await send([id], u)).toEqual([expect.objectContaining({ stopReason: 'RESERVE_DRAW_OVER_CAP' })]);

    await h.setPayments(id, { amount: 13 * M });

    expect(await send([id], u)).toEqual([expect.objectContaining({ outcome: 'AWAITING_RESERVE_CONFIRMATION' })]);
    expect(await lastCheck(id)).toMatchObject({ outcome: 'USES_RESERVE', reserve_draw_minor: String(3 * M) });
  });

  it('AC-6 Q-10 (2): a request that already passed is not judged on the cap again when sent again after a return', async () => {
    const { u } = await unit();
    const id = await h.paidRequest(u, plan, { amount: 12 * M });
    await send([id], u, [confirm(id)]);
    await h.decideSpend(id, { decision: 'RETURN', reason: 'Làm rõ phạm vi dùng' }, h.deciderOf()).expect(200);
    const waiting = await h.paidRequest(u, plan, { amount: 5 * M });
    await send([waiting], u);

    // 5 left of the base now, 7 over it: more than the cap of 4, not judged.
    expect(await route(id, u)).toBe('USES_RESERVE');
    expect(await lastCheck(id)).toMatchObject({ trigger: 'SUBMISSION', block_reasons: [], reserve_draw_minor: null });
    // What the first check took is still what the screen shows, to the one who asked and not to an IT Admin (INF-06).
    expect(await shown(id, u.member.account)).toEqual([dong(2 * M), dong(4 * M)]);
    expect(await shown(id, h.it1)).toEqual([null, null]);

    // Over base and reserve together is still blocked.
    await h.setPayments(id, { amount: 26 * M });

    expect(await route(id, u)).toBe('BLOCKED');
    expect(await lastCheck(id)).toMatchObject({ block_reasons: ['OVER_RESERVE'], reserve_draw_minor: null });
  });

  const waitingOnApprover = async (u: Unit) => {
    const a = await h.paidRequest(u, plan, { amount: 12 * M });
    await send([a], u, [confirm(a)]);
    const b = await h.paidRequest(u, plan, { amount: 3 * M });
    await send([b], u);
    const c = await h.paidRequest(u, plan, { amount: 2 * M });
    await send([c], u);
    expect([await lastCheck(b), await lastCheck(c)]).toEqual([
      expect.objectContaining({ outcome: 'USES_RESERVE', reserve_draw_minor: String(3 * M) }),
      expect.objectContaining({ outcome: 'USES_RESERVE', reserve_draw_minor: String(2 * M) }),
    ]);

    return a;
  };

  it('AC-7 case h: the decision never judges the cap, even when the request now takes more than it', async () => {
    const { u } = await unit();
    const a = await waitingOnApprover(u);

    const approved = await h.decideSpend(a, { decision: 'APPROVE' }, h.deciderOf()).expect(200);

    // The request screen has no spend block once approved; the approver and Finance still read what the first check took.
    const kept = { reserveDraw: dong(2 * M), reserveDrawCap: dong(4 * M) };
    expect(
      h.dataOf<{ spendApproval: { budgetSnapshot: object } }>(approved).spendApproval.budgetSnapshot,
    ).toMatchObject(kept);
    expect(h.dataOf<{ budgetCheck: object }>(await h.checkOf(a).expect(200)).budgetCheck).toMatchObject(kept);
    expect(await lastCheck(a)).toEqual({
      trigger: 'SPEND_DECISION',
      outcome: 'USES_RESERVE',
      block_reasons: [],
      reserve_draw_minor: null,
    });
    const committed = await h.ctx.sql.query<{ amount_minor: string }>(
      `SELECT amount_minor::text FROM budget_commitments WHERE request_id = $1`,
      [a],
    );
    expect(committed.rows).toEqual([{ amount_minor: String(12 * M) }]);
  });

  it('AC-7 case i: the decision still refuses what is over the reserve', async () => {
    const { u, versionId } = await unit();
    const a = await waitingOnApprover(u);
    await h.commit(u, versionId, h.year, 19 * M, 'HELD');

    const response = await h.decideSpend(a, { decision: 'APPROVE' }, h.deciderOf()).expect(409);

    expect(h.codeOf(response)).toBe('SPEND.RECHECKED_RETURNED_TO_HEAD');
    expect(h.detailsOf(response)).toMatchObject({ reasons: ['OVER_RESERVE'] });
    expect((await h.ctx.sql.query(`SELECT 1 FROM budget_commitments WHERE request_id = $1`, [a])).rows).toEqual([]);
  });

  /** A department of its own with the given budget and a ticket of two items approved by its head. */
  const ticketOfTwo = async (
    amounts: readonly [number, number] = [13 * M, 2 * M],
    budget: BudgetSpec = { total: 200 * M, reserve: 20 * M, spent: 190 * M },
    terms: readonly [number, number] = [1, 1],
  ) => {
    const { u } = await unit(budget);
    const {
      items: [{ requestId: first }, { requestId: second }],
    } = await submitTicket(h, u.member, [
      h.form(w.plans.miro, { termMonths: terms[0] }),
      h.form(w.plans.notion, { termMonths: terms[1] }),
    ]);
    for (const [id, amount] of [
      [first, amounts[0]],
      [second, amounts[1]],
    ] as const) {
      await h.decide(id, { decision: 'APPROVE' }, u.head.account).expect(200);
      await h.setPayments(id, { amount });
    }

    return { u, first, second };
  };

  it('AC-6 case g: the earlier item of the ticket that passed counts in what the next one takes', async () => {
    const { u, first, second } = await ticketOfTwo();

    const results = await send([first, second], u, [confirm(first)]);

    expect(results).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'SENT_TO_APPROVER' }),
      expect.objectContaining({ requestId: second, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await lastCheck(second)).toMatchObject({ reserve_draw_minor: String(5 * M) });
  });

  it('AC-6 case g: an earlier item already approved counts too', async () => {
    const { u, first, second } = await ticketOfTwo();
    await send([first], u, [confirm(first)]);
    await h.decideSpend(first, { decision: 'APPROVE' }, h.deciderOf()).expect(200);

    expect(await send([second], u)).toEqual([expect.objectContaining({ stopReason: 'RESERVE_DRAW_OVER_CAP' })]);
    expect(await lastCheck(second)).toMatchObject({ reserve_draw_minor: String(5 * M) });
  });

  // Replaced old AC-6 case j — SPEC S6: mục sau đi tiếp ⟹ bị chặn vì cả phiếu vượt trần (D31-29).
  it('VD-S6d: an earlier unconfirmed item counts in what the next one takes (draw 5M blocks), and confirming it later never judges the cap', async () => {
    const { u, first, second } = await ticketOfTwo();

    expect(await send([first, second], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
      expect.objectContaining({ requestId: second, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(5 * M),
    });
    const queue = h.dataOf<{ items: { requestId: string; overBy: { amount: string; currency: string } | null }[] }>(
      await h.spendQueue(u.head.account).expect(200),
    ).items;
    expect(queue.find((item) => item.requestId === second)?.overBy).toEqual(dong(5 * M));

    await h.confirmReserve(first, { reason: 'The reserve covers it' }, u.head.account).expect(200);

    expect(await lastCheck(first)).toEqual({
      trigger: 'RESERVE_CONFIRMATION',
      outcome: 'USES_RESERVE',
      block_reasons: [],
      reserve_draw_minor: null,
    });
    expect(await h.state(first)).toBe('AWAITING_SPEND_DECISION');
  });

  const cap20Budget: BudgetSpec = { total: 200 * M, reserve: 100 * M, spent: 200 * M };

  it('VD-S6a: later confirmed item counts when submitting earlier item (draw 30M blocks item 1)', async () => {
    const { u, first, second } = await ticketOfTwo([15 * M, 15 * M], cap20Budget);

    expect(await send([second], u, [confirm(second)])).toEqual([
      expect.objectContaining({ requestId: second, outcome: 'SENT_TO_APPROVER' }),
    ]);
    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await lastCheck(first)).toMatchObject({
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(30 * M),
    });
  });

  it('VD-S6b: submitting both items unconfirmed blocks item 2 with draw 30M', async () => {
    const { u, first, second } = await ticketOfTwo([15 * M, 15 * M], cap20Budget);

    expect(await send([first, second], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
      expect.objectContaining({ requestId: second, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(30 * M),
    });
  });

  it('VD-S6c: submitting item 2 unconfirmed then item 1 blocks item 1 with draw 30M', async () => {
    const { u, first, second } = await ticketOfTwo([15 * M, 15 * M], cap20Budget);

    expect(await send([second], u)).toEqual([
      expect.objectContaining({ requestId: second, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await lastCheck(first)).toMatchObject({
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(30 * M),
    });
  });

  it('VD-S6e: two items totaling 18M under cap 20M are neither blocked by cap', async () => {
    const { u, first, second } = await ticketOfTwo([10 * M, 8 * M], cap20Budget);

    expect(await send([first, second], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION', stopReason: null }),
      expect.objectContaining({ requestId: second, outcome: 'AWAITING_RESERVE_CONFIRMATION', stopReason: null }),
    ]);
    expect(await lastCheck(second)).toMatchObject({ outcome: 'USES_RESERVE', reserve_draw_minor: String(18 * M) });
  });

  it('VD-S6f: a cap-blocked ticket item that never passed is not counted when checking item 2 (draw 15M)', async () => {
    const { u, first, second } = await ticketOfTwo([25 * M, 15 * M], cap20Budget);
    const outside = await h.paidRequest(u, plan, { amount: 15 * M });
    await send([outside], u, [confirm(outside)]);

    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await send([second], u)).toEqual([
      expect.objectContaining({ requestId: second, outcome: 'AWAITING_RESERVE_CONFIRMATION', stopReason: null }),
    ]);
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'USES_RESERVE',
      block_reasons: [],
      reserve_draw_minor: String(15 * M),
    });
  });

  it('VD-S6g: two different tickets of 15M each are not combined (each has draw 15M)', async () => {
    const { u } = await unit(cap20Budget);
    const {
      items: [{ requestId: r1 }],
    } = await submitTicket(h, u.member, [h.form(w.plans.miro, { termMonths: 1 })]);
    const {
      items: [{ requestId: r2 }],
    } = await submitTicket(h, u.member, [h.form(w.plans.notion, { termMonths: 1 })]);
    for (const id of [r1, r2]) {
      await h.decide(id, { decision: 'APPROVE' }, u.head.account).expect(200);
      await h.setPayments(id, { amount: 15 * M });
    }

    expect(await send([r1, r2], u)).toEqual([
      expect.objectContaining({ requestId: r1, outcome: 'AWAITING_RESERVE_CONFIRMATION', stopReason: null }),
      expect.objectContaining({ requestId: r2, outcome: 'AWAITING_RESERVE_CONFIRMATION', stopReason: null }),
    ]);
    expect(await lastCheck(r1)).toMatchObject({ outcome: 'USES_RESERVE', reserve_draw_minor: String(15 * M) });
    expect(await lastCheck(r2)).toMatchObject({ outcome: 'USES_RESERVE', reserve_draw_minor: String(15 * M) });
  });

  it('VD-S6h: item 2 within remaining base stays WITHIN_BASE with null reserve_draw_minor when ticket total is under cap', async () => {
    const { u, first, second } = await ticketOfTwo([15 * M, 2 * M], {
      total: 200 * M,
      reserve: 100 * M,
      spent: 190 * M,
    });

    await send([first], u);
    expect(await send([second], u)).toEqual([
      expect.objectContaining({ requestId: second, outcome: 'SENT_TO_APPROVER', stopReason: null }),
    ]);
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'WITHIN_BASE',
      block_reasons: [],
      reserve_draw_minor: null,
    });
  });

  it('VD-S6i: supplemented item 1 (16M -> 15M) counts at its new current amount when checking item 2 (draw 30M)', async () => {
    const { u, first, second } = await ticketOfTwo([16 * M, 15 * M], cap20Budget, [2, 1]);

    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    await h.setPayments(first, { amount: 15 * M });
    await h.addSupplement(first, { termMonths: 1, reason: 'Rút xuống 1 tháng' }, u.head.account).expect(201);

    expect(await send([second], u)).toEqual([
      expect.objectContaining({ requestId: second, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
    ]);
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(30 * M),
    });
  });

  it('VD-S6k: one-step head ticket item 1 returned to AWAITING_REQUESTER_REVISION still counts when item 2 resubmits (draw 30M)', async () => {
    const { u } = await unit(cap20Budget);
    const planA = await h.planOf(
      await h.subscription(10, 'K2', { monthlyPrice: String(15 * M), startDate: `${w.year}-01-05` }),
    );
    const planB = await h.planOf(
      await h.subscription(10, 'K2', { monthlyPrice: String(15 * M), startDate: `${w.year}-01-05` }),
    );
    const {
      items: [{ requestId: first }, { requestId: second }],
    } = await submitTicket(h, u.head, [h.form(planA, { termMonths: 1 }), h.form(planB, { termMonths: 1 })]);

    expect(await h.state(first)).toBe('AWAITING_SPEND_DECISION');
    expect(await h.state(second)).toBe('AWAITING_REQUESTER_REVISION');
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(30 * M),
    });

    await h.decideSpend(first, { decision: 'RETURN', reason: 'Làm rõ thêm nhu cầu' }, h.deciderOf()).expect(200);
    expect(await h.state(first)).toBe('AWAITING_REQUESTER_REVISION');

    await request(h.server())
      .post(`/api/v1/access-requests/${second}/resubmission`)
      .set(h.as(u.head.account))
      .send({})
      .expect(200);

    expect(await h.state(second)).toBe('AWAITING_REQUESTER_REVISION');
    expect(await checks(second)).toHaveLength(2);
    expect(await lastCheck(second)).toMatchObject({
      trigger: 'SUBMISSION',
      outcome: 'BLOCKED',
      block_reasons: ['RESERVE_DRAW_OVER_CAP'],
      reserve_draw_minor: String(30 * M),
    });
  });

  it('VD-S6l: item 1 checked and supplemented in prior year still counts when item 2 is submitted in current year (draw 30M)', async () => {
    const { u, first, second } = await ticketOfTwo([16 * M, 15 * M], { ...cap20Budget, year: h.year }, [2, 1]);
    await h.budgetFor(u, { ...cap20Budget, year: h.next });

    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    await h.setPayments(first, { amount: 15 * M, year: h.year });
    await h.addSupplement(first, { termMonths: 1, reason: 'Rút xuống 1 tháng cuối năm' }, u.head.account).expect(201);
    await h.setPayments(second, { amount: 15 * M, year: h.next });

    const priorMeta = await h.ctx.sql.query<{ budget_year: number; check_year: number }>(
      `SELECT r.budget_year, y.year AS check_year
         FROM access_requests r
         JOIN request_budget_checks c ON c.request_id = r.id
         JOIN request_budget_check_years y ON y.check_id = c.id
        WHERE r.id = $1`,
      [first],
    );
    expect(priorMeta.rows).toEqual([{ budget_year: h.year, check_year: h.year }]);

    pretendBusinessToday(h.ctx.app, `${h.next}-01-15`);
    try {
      expect(await send([second], u)).toEqual([
        expect.objectContaining({ requestId: second, outcome: 'STOPPED', stopReason: 'RESERVE_DRAW_OVER_CAP' }),
      ]);
      expect(await lastCheck(second)).toMatchObject({
        outcome: 'BLOCKED',
        block_reasons: ['RESERVE_DRAW_OVER_CAP'],
        reserve_draw_minor: String(30 * M),
      });
    } finally {
      pretendBusinessToday(h.ctx.app, w.today);
    }
  });

  it('VD-S6m: approved item booked to prior year does not count toward current year 20% reserve draw cap (draw 15M)', async () => {
    const { u, first, second } = await ticketOfTwo([15 * M, 15 * M], { ...cap20Budget, year: h.year }, [1, 1]);
    // SPEC 0.8 VD-S6m: current year remaining base is -15M (total 200M, spent 215M, reserve 100M, cap 20M); prior-year approved item 1 does not count (D01-13, D01-16).
    await h.budgetFor(u, { total: 200 * M, reserve: 100 * M, spent: 215 * M, year: h.next });

    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    await h.confirmReserve(first, { reason: 'The reserve covers it' }, u.head.account).expect(200);
    await h.decideSpend(first, { decision: 'APPROVE' }, h.deciderOf()).expect(200);
    expect(await h.state(first)).toBe('AWAITING_EXECUTION');
    await h.setPayments(second, { amount: 15 * M, year: h.next });

    pretendBusinessToday(h.ctx.app, `${h.next}-01-15`);
    try {
      expect(await send([second], u)).toEqual([
        expect.objectContaining({ requestId: second, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
      ]);
      expect(await lastCheck(second)).toMatchObject({
        outcome: 'USES_RESERVE',
        reserve_draw_minor: String(15 * M),
      });
    } finally {
      pretendBusinessToday(h.ctx.app, w.today);
    }
  });

  it('VD-S6n: prior-year item still AWAITING_SPEND_DECISION counts (blocked, draw 30M); prior-year COMPLETED item does not (draw 15M)', async () => {
    const pendingTicket = await ticketOfTwo([15 * M, 15 * M], { ...cap20Budget, year: h.year }, [1, 1]);
    await h.budgetFor(pendingTicket.u, { total: 200 * M, reserve: 100 * M, spent: 215 * M, year: h.next });
    expect(await send([pendingTicket.first], pendingTicket.u)).toEqual([
      expect.objectContaining({ requestId: pendingTicket.first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    await h
      .confirmReserve(pendingTicket.first, { reason: 'The reserve covers it' }, pendingTicket.u.head.account)
      .expect(200);
    expect(await h.state(pendingTicket.first)).toBe('AWAITING_SPEND_DECISION');
    await h.setPayments(pendingTicket.second, { amount: 15 * M, year: h.next });

    const doneTicket = await ticketOfTwo([15 * M, 15 * M], { ...cap20Budget, year: h.year }, [1, 1]);
    await h.budgetFor(doneTicket.u, { total: 200 * M, reserve: 100 * M, spent: 215 * M, year: h.next });
    expect(await send([doneTicket.first], doneTicket.u)).toEqual([
      expect.objectContaining({ requestId: doneTicket.first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    await h
      .confirmReserve(doneTicket.first, { reason: 'The reserve covers it' }, doneTicket.u.head.account)
      .expect(200);
    await h.decideSpend(doneTicket.first, { decision: 'APPROVE' }, h.deciderOf()).expect(200);
    await h.ctx.sql.query(
      `UPDATE access_requests SET state = 'COMPLETED', granted_on = $2::date, grant_completed_at = ($2 || 'T03:00:00Z')::timestamptz WHERE id = $1`,
      [doneTicket.first, `${h.year}-11-20`],
    );
    expect(await h.state(doneTicket.first)).toBe('COMPLETED');
    await h.setPayments(doneTicket.second, { amount: 15 * M, year: h.next });

    pretendBusinessToday(h.ctx.app, `${h.next}-01-15`);
    try {
      expect(await send([pendingTicket.second], pendingTicket.u)).toEqual([
        expect.objectContaining({
          requestId: pendingTicket.second,
          outcome: 'STOPPED',
          stopReason: 'RESERVE_DRAW_OVER_CAP',
        }),
      ]);
      expect(await lastCheck(pendingTicket.second)).toMatchObject({
        outcome: 'BLOCKED',
        block_reasons: ['RESERVE_DRAW_OVER_CAP'],
        reserve_draw_minor: String(30 * M),
      });

      expect(await send([doneTicket.second], doneTicket.u)).toEqual([
        expect.objectContaining({ requestId: doneTicket.second, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
      ]);
      expect(await lastCheck(doneTicket.second)).toMatchObject({
        outcome: 'USES_RESERVE',
        reserve_draw_minor: String(15 * M),
      });
    } finally {
      pretendBusinessToday(h.ctx.app, w.today);
    }
  });

  it('filters otherTicketItemsCost by Cost Center when department switches Cost Center between submissions (S6)', async () => {
    const { u, first, second } = await ticketOfTwo([15 * M, 15 * M], cap20Budget);
    // Keep item 1 unconfirmed (exempted = 15M under old CC): dropping CC filter would push item 2 draw to 30M.
    expect(await send([first], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);

    counter += 1;
    await h.ctx.sql.query(`UPDATE cost_centers SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1`, [
      u.department.unitId,
    ]);
    const nextCcId = (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO cost_centers (id, organization_id, code, name, kind, status, department_id, linked_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, 'UNIT'::"CostCenterKind", 'ACTIVE'::"CostCenterStatus", $4, now(), now())
         RETURNING id`,
        [h.seed.organizationId, `CC-SW-${counter}`, `Switched CC ${counter}`, u.department.id],
      )
    ).rows[0].id;
    await h.budgetFor({ ...u, department: { ...u.department, unitId: nextCcId } }, cap20Budget);
    await h.ctx.sql.query(`UPDATE access_requests SET cost_center_id = $2 WHERE id = $1`, [second, nextCcId]);

    expect(await send([second], u)).toEqual([
      expect.objectContaining({ requestId: second, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
    ]);
    expect(await lastCheck(second)).toMatchObject({
      outcome: 'USES_RESERVE',
      reserve_draw_minor: String(15 * M),
    });
  });

  it('AC-8: the database keeps the cap on a first check only, with its draw, and never with OVER_RESERVE', async () => {
    const { u } = await unit();
    const id = await h.paidRequest(u, plan, { amount: 15 * M });
    await send([id], u);
    let number = 100;
    const insert = async (trigger: string, reasons: string[], overBy: number | null, draw: number | null) => {
      number += 1;
      try {
        await h.ctx.sql.query(
          `INSERT INTO request_budget_checks
             (id, organization_id, request_id, number, trigger, route, stale_cost_evidence, plan_line_overdue, period_closed, off_plan,
              outcome, block_reasons, over_base_by_minor, over_by_minor, reserve_draw_minor, cost_center_id, currency,
              binding_total_minor, ran_by_employee_id, ran_at)
           SELECT gen_random_uuid(), organization_id, request_id, $2, $3::"BudgetCheckTrigger", 'BLOCKED', false, false, false, false,
                  'BLOCKED', $4::text[], 1, $5, $6, cost_center_id, currency, binding_total_minor, ran_by_employee_id, now()
             FROM request_budget_checks WHERE request_id = $1 AND number = 1`,
          [id, number, trigger, reasons, overBy, draw],
        );

        return null;
      } catch (error) {
        return (error as { code?: string }).code ?? 'unknown';
      }
    };

    expect(await insert('SUBMISSION', ['RESERVE_DRAW_OVER_CAP'], null, 1)).toBeNull();
    expect(await insert('SUBMISSION', ['OVER_RESERVE', 'RESERVE_DRAW_OVER_CAP'], 1, 1)).toBe('23514');
    expect(await insert('SUBMISSION', ['RESERVE_DRAW_OVER_CAP'], null, null)).toBe('23514');
    expect(await insert('SPEND_DECISION', ['RESERVE_DRAW_OVER_CAP'], null, 1)).toBe('23514');
    expect(await insert('SPEND_DECISION', ['OVER_RESERVE'], 1, 1)).toBe('23514');
  });

  it('AC-19: a one-step request of a head over the cap is blocked as it is sent, with no spend step', async () => {
    counter += 1;
    const u = await h.departmentWithHead(`P-CAP${counter}`);
    await h.budgetFor(u, { total: M / 2, reserve: M });

    const sent = await h.sent(u.head, plan, { termMonths: 1 });

    expect(sent.state).toBe('AWAITING_REQUESTER_REVISION');
    expect(await checks(sent.id)).toEqual([
      expect.objectContaining({ outcome: 'BLOCKED', block_reasons: ['RESERVE_DRAW_OVER_CAP'] }),
    ]);
    expect(await h.steps(sent.id, 'SPEND_APPROVAL')).toEqual([]);
  });

  it('AC-20: two requests sent at once are judged one after the other, so never both within the cap', async () => {
    for (let round = 0; round < 10; round += 1) {
      const { u } = await unit();
      const ids = [await h.paidRequest(u, plan, { amount: 12 * M }), await h.paidRequest(u, plan, { amount: 12 * M })];

      await Promise.all(ids.map((id) => route(id, u)));

      const rows = [await lastCheck(ids[0]), await lastCheck(ids[1])]
        .map((row) => [row?.outcome, row?.reserve_draw_minor])
        .sort();
      expect(rows).toEqual([
        ['BLOCKED', String(12 * M)],
        ['USES_RESERVE', String(2 * M)],
      ]);
    }
  }, 240000);
});
