import { createCostCenter, createDepartment } from '../../support/builders/organization.builder';
import { approvedBudget } from '../../support/builders/budget.builder';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness, type Unit } from '../../support/spend-harness';
import type { VersionWire } from '../../support/budget-harness';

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

  const unit = async (): Promise<{ u: Unit; versionId: string }> => {
    counter += 1;
    const u = await h.departmentWithHead(`P-CAP${counter}`);
    const version = await h.budgetFor(u, { total: 200 * M, reserve: 20 * M, spent: 190 * M });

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

    await h.decideSpend(a, { decision: 'APPROVE' }, h.deciderOf()).expect(200);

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

  /** A department of its own with base 200, reserve 20 and 190 spent, and a ticket of two items approved by its head. */
  const ticketOfTwo = async () => {
    counter += 1;
    const code = `P-CAPT${counter}`;
    const department = await createDepartment(h.ctx, h.admin, {
      code,
      name: code,
      itAdminEmployeeId: h.it1.employeeId,
    });
    const costCenter = await createCostCenter(h.ctx, h.finance.accessToken, {
      code: `CC-${code}`,
      name: code,
      kind: 'UNIT',
      departmentId: department.id,
    });
    const place = { ...department, unitId: costCenter.id };
    const member = await h.staff(place, `${code}-E`);
    const head = await h.staff(place, `${code}-H`);
    await h.makeHead(place, head);
    await h.setItAdminInCharge(place, { employeeId: h.it1.employeeId, account: h.it1 });
    const version = await approvedBudget<VersionWire>(h.ctx, {
      headToken: head.account.accessToken,
      financeToken: h.finance.accessToken,
      deciderToken: h.deciderOf().accessToken,
      proposal: { year: h.year, requestedAmount: { amount: String(220 * M) } },
      version: {
        base: { amount: String(200 * M) },
        reserve: { amount: String(20 * M) },
        reserveReason: 'Fixture reserve for the cap',
      },
    });
    const u: Unit = { department: place, head, member };
    await h.commit(u, version.id, h.year, 190 * M, 'EXPENSED');
    const {
      items: [{ requestId: first }, { requestId: second }],
    } = await submitTicket(h, member, [
      h.form(w.plans.miro, { termMonths: 1 }),
      h.form(w.plans.notion, { termMonths: 1 }),
    ]);
    for (const [id, amount] of [
      [first, 13 * M],
      [second, 2 * M],
    ] as const) {
      await h.decide(id, { decision: 'APPROVE' }, head.account).expect(200);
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

  it('AC-6 case j: an earlier item not confirmed yet does not count, and confirming it later never judges the cap', async () => {
    const { u, first, second } = await ticketOfTwo();

    expect(await send([first, second], u)).toEqual([
      expect.objectContaining({ requestId: first, outcome: 'AWAITING_RESERVE_CONFIRMATION' }),
      expect.objectContaining({ requestId: second, outcome: 'SENT_TO_APPROVER' }),
    ]);
    await h.confirmReserve(first, { reason: 'The reserve covers it' }, u.head.account).expect(200);

    expect(await lastCheck(first)).toEqual({
      trigger: 'RESERVE_CONFIRMATION',
      outcome: 'USES_RESERVE',
      block_reasons: [],
      reserve_draw_minor: null,
    });
    expect(await h.state(first)).toBe('AWAITING_SPEND_DECISION');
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
