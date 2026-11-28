import request from 'supertest';
import { approvedBudget } from '../../support/builders/budget.builder';
import { Barrier } from '../../support/concurrency-harness';
import { type Person } from '../../support/request-harness';
import { buildTicketWorld, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

interface TicketWireItem {
  position: number;
  requestId: string;
  plan: { id: string; name: string };
  state: string;
  termMonths: number | null;
  routingMode: string;
}

interface TicketWire {
  id: string;
  items: TicketWireItem[];
}

describe('POST /api/v1/request-tickets head one-step routing (§7.3 & §11.3 #4, real PostgreSQL)', () => {
  let world: TicketWorld;
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    world = await buildTicketWorld(h, { budget: { baseMinor: 3_000_000n, reserveMinor: 0n } });
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  const postTicket = (account: Person['account'], items: unknown[]) =>
    request(h.server()).post('/api/v1/request-tickets').set(h.as(account)).send({ items });

  const assertZeroRunningUncommitted = async (head: Person) => {
    const mine = h.dataOf<{ budget: { runningUncommitted: { amount: string } } }>(
      await request(h.server())
        .get('/api/v1/budgets/mine')
        .query({ year: world.year })
        .set(h.as(head.account))
        .expect(200),
    );
    expect(mine.budget.runningUncommitted.amount).toBe('0');
  };

  const fundedHeadUnit = async (baseMinor: bigint, reserveMinor: bigint) => {
    seq += 1;
    const dept = await h.departmentWithUnit(`P-TH${seq}`);
    const head = await h.staff(dept, `TH-H${seq}`);
    await h.makeHead(dept, head);
    await h.setItAdminInCharge(dept, { employeeId: world.it1.employeeId, account: world.it1 });
    await approvedBudget(h.ctx, {
      headToken: head.account.accessToken,
      financeToken: h.finance.accessToken,
      deciderToken: world.c1.account.accessToken,
      proposal: { year: world.year, requestedAmount: { amount: (baseMinor + reserveMinor).toString() } },
      version: {
        base: { amount: baseMinor.toString() },
        reserve: { amount: reserveMinor.toString() },
        reserveReason: 'Fixture reserve for head ticket tests',
      },
    });
    await assertZeroRunningUncommitted(head);
    return { dept, head };
  };

  it('§7.3 A, E, G: routes #1 Miro (2M) to spend decision and #2 Notion (1.5M) to revision; C1 rejection keeps #2 un-rechecked; resubmission needs no replyNote', async () => {
    await assertZeroRunningUncommitted(world.h1);

    // Case A: base 3M, reserve 0 -> #1 passes (2M), #2 blocked (1.5M).
    const resA = await postTicket(world.h1.account, [
      { planId: world.plans.miro, businessReason: 'Miro 4m', termMonths: 4 },
      { planId: world.plans.notion, businessReason: 'Notion 5m', termMonths: 5 },
    ]).expect(201);
    const ticketA = h.dataOf<{ ticket: TicketWire }>(resA).ticket;
    const [r1, r2] = ticketA.items.map((item) => item.requestId);
    expect(ticketA.items.map((item) => item.state)).toEqual(['AWAITING_SPEND_DECISION', 'AWAITING_REQUESTER_REVISION']);

    // Case E: C1 rejects #1 -> #2 remains AWAITING_REQUESTER_REVISION (no auto-recheck).
    await h.decideSpend(r1, { decision: 'REJECT', reason: 'Too expensive' }, world.c1.account).expect(200);
    expect(await h.state(r2)).toBe('AWAITING_REQUESTER_REVISION');

    // Case G: H1 resubmits #2 without replyNote -> 200 and rechecks (now fits in 3M base).
    await request(h.server())
      .post(`/api/v1/access-requests/${r2}/resubmission`)
      .set(h.as(world.h1.account))
      .send({})
      .expect(200);
    expect(await h.state(r2)).toBe('AWAITING_SPEND_DECISION');
    await h.decideSpend(r2, { decision: 'REJECT', reason: 'Cleanup case G' }, world.c1.account).expect(200);
  });

  it('§7.3 B: reversed order (#1 Notion 1.5M, #2 Miro 2M) passes #1 and blocks #2 (kills drop-position-sort mutation)', async () => {
    const { head } = await fundedHeadUnit(3_000_000n, 0n);

    const resB = await postTicket(head.account, [
      { planId: world.plans.notion, businessReason: 'Notion first', termMonths: 5 },
      { planId: world.plans.miro, businessReason: 'Miro second', termMonths: 4 },
    ]).expect(201);
    const ticketB = h.dataOf<{ ticket: TicketWire }>(resB).ticket;
    expect(ticketB.items.map((item) => item.state)).toEqual(['AWAITING_SPEND_DECISION', 'AWAITING_REQUESTER_REVISION']);
  });

  it('§7.3 C: base 3.5M allows both Miro (2M) and Notion (1.5M) at exact remaining boundary', async () => {
    const { head } = await fundedHeadUnit(3_500_000n, 0n);

    const resC = await postTicket(head.account, [
      { planId: world.plans.miro, businessReason: 'Miro 2M', termMonths: 4 },
      { planId: world.plans.notion, businessReason: 'Notion 1.5M', termMonths: 5 },
    ]).expect(201);
    const ticketC = h.dataOf<{ ticket: TicketWire }>(resC).ticket;
    expect(ticketC.items.map((item) => item.state)).toEqual(['AWAITING_SPEND_DECISION', 'AWAITING_SPEND_DECISION']);
  });

  it('§7.3 D: invalid #3 item returns 422 VALIDATION_ERROR and writes 0 requests despite budget capacity', async () => {
    const { head } = await fundedHeadUnit(3_000_000n, 0n);

    const resD = await postTicket(head.account, [
      { planId: world.plans.miro, businessReason: 'Miro 2M', termMonths: 4 },
      { planId: world.plans.notion, businessReason: 'Notion 1.5M', termMonths: 5 },
      { planId: world.plans.slack, businessReason: '   ', termMonths: 2 },
    ]).expect(422);
    expect(h.codeOf(resD)).toBe('VALIDATION_ERROR');

    const { rows } = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM access_requests WHERE requester_employee_id = $1`,
      [head.employeeId],
    );
    expect(Number(rows[0].count)).toBe(0);
  });

  it('§7.3 F: base 2M + reserve 1.5M passes #1 in base, #2 using reserve, and blocks #3 Slack (500k)', async () => {
    const { head } = await fundedHeadUnit(2_000_000n, 1_500_000n);

    const resF = await postTicket(head.account, [
      { planId: world.plans.miro, businessReason: 'Miro 2M base', termMonths: 4 },
      { planId: world.plans.notion, businessReason: 'Notion 1.5M reserve', termMonths: 5 },
      { planId: world.plans.slack, businessReason: 'Slack 500k over', termMonths: 2 },
    ]).expect(201);
    const ticketF = h.dataOf<{ ticket: TicketWire }>(resF).ticket;
    expect(ticketF.items.map((item) => item.state)).toEqual([
      'AWAITING_SPEND_DECISION',
      'AWAITING_SPEND_DECISION',
      'AWAITING_REQUESTER_REVISION',
    ]);

    const { rows: checks } = await h.ctx.sql.query<{ ticket_position: number; outcome: string }>(
      `SELECT ar.ticket_position, bc.outcome::text
         FROM access_requests ar
         JOIN request_budget_checks bc ON bc.request_id = ar.id
        WHERE ar.ticket_id = $1
        ORDER BY ar.ticket_position`,
      [ticketF.id],
    );
    expect(checks).toEqual([
      { ticket_position: 1, outcome: 'WITHIN_BASE' },
      { ticket_position: 2, outcome: 'USES_RESERVE' },
      { ticket_position: 3, outcome: 'BLOCKED' },
    ]);
  });

  it('§11.3 #4 Barrier(2) x20 concurrency: concurrent head tickets against same 3M CC keep total passing <= 3M with zero 40P01', async () => {
    const { dept, head } = await fundedHeadUnit(3_000_000n, 0n);

    for (let round = 0; round < 20; round += 1) {
      const barrier = new Barrier(2);
      const first = (async () => {
        await barrier.wait();
        return postTicket(head.account, [
          { planId: world.plans.miro, businessReason: `Head A ${round}`, termMonths: 4 },
        ]);
      })();
      const second = (async () => {
        await barrier.wait();
        return postTicket(head.account, [
          { planId: world.plans.notion, businessReason: `Head B ${round}`, termMonths: 5 },
        ]);
      })();

      const [resA, resB] = await Promise.all([first, second]);
      expect(resA.status).toBe(201);
      expect(resB.status).toBe(201);

      const itemA = h.dataOf<{ ticket: TicketWire }>(resA).ticket.items[0];
      const itemB = h.dataOf<{ ticket: TicketWire }>(resB).ticket.items[0];
      expect([itemA.state, itemB.state].sort()).toEqual(['AWAITING_REQUESTER_REVISION', 'AWAITING_SPEND_DECISION']);

      const { rows: sumRows } = await h.ctx.sql.query<{ total_passing: string }>(
        `SELECT COALESCE(SUM(amount_minor), 0)::text AS total_passing
           FROM access_requests
          WHERE department_id = $1 AND state = 'AWAITING_SPEND_DECISION'`,
        [dept.id],
      );
      expect(BigInt(sumRows[0].total_passing)).toBeLessThanOrEqual(3_000_000n);

      for (const item of [itemA, itemB]) {
        if (item.state === 'AWAITING_SPEND_DECISION') {
          await h
            .decideSpend(item.requestId, { decision: 'REJECT', reason: `Cleanup ${round}` }, world.c1.account)
            .expect(200);
        } else {
          await h.withdrawRequest(item.requestId, {}, head.account).expect(200);
        }
      }
    }
  }, 180000);
});
