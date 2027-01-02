import { createCostCenter, createDepartment } from '../../support/builders/organization.builder';
import { approvedBudget } from '../../support/builders/budget.builder';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';
import { BudgetCheckRepo } from '../../../src/modules/requests/spend/budget-check.repo';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

// W4-07
describe('ticket order in spend batches (integration, real PostgreSQL)', () => {
  let w: TicketWorld;

  beforeAll(async () => {
    await h.start();
    w = await buildTicketWorld(h, { budget: { baseMinor: 3_000_000n, reserveMinor: 0n } });
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('§7.7 (a): processes same-ticket items in ticket position order while keeping body order in results, batch items, and audit', async () => {
    const summary = h.dataOf<{ totals: Record<string, { runningUncommitted: { amount: string; currency: string } }> }>(
      await h.summary(h.finance, { year: h.year }).expect(200),
    );
    expect(summary.totals[h.reporting].runningUncommitted).toEqual({ amount: '0', currency: h.reporting });

    const {
      items: [{ requestId: miroId }, { requestId: notionId }],
    } = await submitTicket(h, w.e1, [
      h.form(w.plans.miro, { termMonths: 4 }),
      h.form(w.plans.notion, { termMonths: 5 }),
    ]);

    await h.decide(miroId, { decision: 'APPROVE' }, w.h1.account).expect(200);
    await h.decide(notionId, { decision: 'APPROVE' }, w.h1.account).expect(200);

    // Body sends #2 Notion (1.5M) before #1 Miro (2.0M) against 3.0M base / 0 reserve.
    // Ticket order processes #1 Miro first -> SENT_TO_APPROVER (2.0M), leaving 1.0M -> #2 Notion STOPPED (OVER_RESERVE).
    const submitted = h.dataOf<{
      batch: { id: string };
      results: Array<{ requestId: string; outcome: string; stopReason: string | null }>;
    }>(await h.sendOn([notionId, miroId], w.h1.account).expect(201));

    expect(submitted.results).toEqual([
      { requestId: notionId, outcome: 'STOPPED', stopReason: 'OVER_RESERVE', reserveConfirmation: 'NOT_GIVEN' },
      { requestId: miroId, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'NOT_GIVEN' },
    ]);

    const batchItems = h.dataOf<{
      items: Array<{ requestId: string; position: number; outcome: string; stopReason: string | null }>;
    }>(await h.batchItems(submitted.batch.id, w.h1.account).expect(200)).items;
    expect(batchItems.map((item) => [item.position, item.requestId, item.outcome, item.stopReason])).toEqual([
      [1, notionId, 'STOPPED', 'OVER_RESERVE'],
      [2, miroId, 'SENT_TO_APPROVER', null],
    ]);

    const events = await h.ctx.sql.query<{ after: { requestIds: string; sentToApprover: number; stopped: number } }>(
      `SELECT after FROM audit_events WHERE resource_id = $1 AND action = 'SPEND_BATCH.SUBMITTED'`,
      [submitted.batch.id],
    );
    expect(events.rows).toHaveLength(1);
    expect(events.rows[0].after).toMatchObject({
      requestIds: `${notionId},${miroId}`,
      sentToApprover: 1,
      stopped: 1,
    });
    expect(await h.state(miroId)).toBe('AWAITING_SPEND_DECISION');
    expect(await h.state(notionId)).toBe('AWAITING_SPEND_SUBMISSION');
  });

  it('§7.7 (b): unconfirmed item awaiting reserve confirmation does not consume base for the next ticket item', async () => {
    const depB = await createDepartment(h.ctx, h.admin, {
      code: 'P-ORD-B',
      name: 'Order Reserve',
      itAdminEmployeeId: h.it1.employeeId,
    });
    const ccB = await createCostCenter(h.ctx, h.finance.accessToken, {
      code: 'CC-ORD-B',
      name: 'Order Reserve',
      kind: 'UNIT',
      departmentId: depB.id,
    });
    const unitB = { ...depB, unitId: ccB.id };
    const reqB = await h.staff(unitB, 'ORD-E2');
    const headB = await h.staff(unitB, 'ORD-H2');
    await h.makeHead(unitB, headB);
    await h.setItAdminInCharge(unitB, { employeeId: h.it1.employeeId, account: h.it1 });
    await approvedBudget(h.ctx, {
      headToken: headB.account.accessToken,
      financeToken: h.finance.accessToken,
      deciderToken: w.c1.account.accessToken,
      proposal: { year: h.year, requestedAmount: { amount: '3000000' } },
      version: {
        base: { amount: '2300000' },
        // SPEC S6 (D31-29): 20% cap counts unconfirmed ticket items (1.7M total draw); 10M reserve (2M cap) keeps §7.7(b) under cap.
        reserve: { amount: '10000000' },
        reserveReason: 'Fixture reserve for order test',
      },
    });

    const summary = h.dataOf<{ totals: Record<string, { runningUncommitted: { amount: string; currency: string } }> }>(
      await h.summary(h.finance, { year: h.year }).expect(200),
    );
    expect(summary.totals[h.reporting].runningUncommitted).toEqual({ amount: '0', currency: h.reporting });

    const {
      id: ticketId,
      items: [{ requestId: miroId }, { requestId: notionId }],
    } = await submitTicket(h, reqB, [
      h.form(w.plans.miro, { termMonths: 5 }),
      h.form(w.plans.notion, { termMonths: 5 }),
    ]);

    await h.decide(miroId, { decision: 'APPROVE' }, headB.account).expect(200);
    await h.decide(notionId, { decision: 'APPROVE' }, headB.account).expect(200);

    // #1 Miro (2.5M) uses reserve without confirmation -> AWAITING_RESERVE_CONFIRMATION (does not deduct base).
    // #2 Notion (1.5M) fits in 2.3M base -> SENT_TO_APPROVER.
    const submitted = h.dataOf<{
      results: Array<{ requestId: string; outcome: string; stopReason: string | null }>;
    }>(await h.sendOn([miroId, notionId], headB.account).expect(201));

    expect(submitted.results).toEqual([
      {
        requestId: miroId,
        outcome: 'AWAITING_RESERVE_CONFIRMATION',
        stopReason: null,
        reserveConfirmation: 'NOT_GIVEN',
      },
      { requestId: notionId, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'NOT_GIVEN' },
    ]);
    expect(await h.state(miroId)).toBe('AWAITING_SPEND_SUBMISSION');
    expect(await h.state(notionId)).toBe('AWAITING_SPEND_DECISION');

    // Scope matrix on pendingForItem (Miro #1 2.5M is still AWAITING_RESERVE_CONFIRMATION; exclude Notion #2):
    const checkRepo = h.ctx.app.get(BudgetCheckRepo, { strict: false });
    expect(
      await checkRepo.pendingForItem(
        ccB.id,
        h.year,
        {
          id: notionId,
          ticket: { id: ticketId, position: 2 },
        },
        h.year,
      ),
    ).toBe(0n);
    expect(
      await checkRepo.pendingForItem(
        ccB.id,
        h.year,
        {
          id: notionId,
          ticket: { id: ticketId, position: 1 },
        },
        h.year,
      ),
    ).toBe(2_500_000n);
    expect(
      await checkRepo.pendingForItem(
        ccB.id,
        h.year,
        {
          id: notionId,
          ticket: { id: '00000000-0000-4000-8000-0000000000dd', position: 2 },
        },
        h.year,
      ),
    ).toBe(2_500_000n);
    expect(
      await checkRepo.pendingForItem(
        ccB.id,
        h.year,
        {
          id: notionId,
          ticket: null,
        },
        h.year,
      ),
    ).toBe(2_500_000n);
  });

  // U1: QĐ-117k(1) only exempts earlier unconfirmed items within the SAME ticket; another standalone request still sees them.
  it('U1: pendingForItem of a standalone request includes another standalone USES_RESERVE unconfirmed request in the same CC', async () => {
    const depU1 = await createDepartment(h.ctx, h.admin, {
      code: 'ORD-U1',
      name: 'Order U1',
      itAdminEmployeeId: h.it1.employeeId,
    });
    const ccU1 = await createCostCenter(h.ctx, h.finance.accessToken, {
      code: 'CC-ORD-U1',
      name: 'Order U1',
      kind: 'UNIT',
      departmentId: depU1.id,
    });
    const unitU1 = { ...depU1, unitId: ccU1.id };
    const reqUser = await h.staff(unitU1, 'ORD-U1-E');
    const headU1 = await h.staff(unitU1, 'ORD-U1-H');
    await h.makeHead(unitU1, headU1);
    await h.setItAdminInCharge(unitU1, { employeeId: h.it1.employeeId, account: h.it1 });
    await approvedBudget(h.ctx, {
      headToken: headU1.account.accessToken,
      financeToken: h.finance.accessToken,
      deciderToken: w.c1.account.accessToken,
      proposal: { year: h.year, requestedAmount: { amount: '3000000' } },
      version: {
        base: { amount: '1700000' },
        reserve: { amount: '1500000' },
        reserveReason: 'Fixture reserve for U1 standalone pending test',
      },
    });

    const reqB = (await h.sent(reqUser, w.plans.miro, { termMonths: 4 })).id;
    await h.decide(reqB, { decision: 'APPROVE' }, headU1.account).expect(200);
    const routedB = h.dataOf<{ results: Array<{ requestId: string; outcome: string }> }>(
      await h.sendOn([reqB], headU1.account).expect(201),
    );
    expect(routedB.results[0]).toMatchObject({ requestId: reqB, outcome: 'AWAITING_RESERVE_CONFIRMATION' });

    const reqA = (await h.sent(reqUser, w.plans.notion, { termMonths: 1 })).id;
    await h.decide(reqA, { decision: 'APPROVE' }, headU1.account).expect(200);
    const checkRepo = h.ctx.app.get(BudgetCheckRepo, { strict: false });
    expect(await checkRepo.pendingForItem(ccU1.id, h.year, { id: reqA, ticket: null }, h.year)).toBe(2_000_000n);
  });
});
