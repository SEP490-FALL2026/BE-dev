import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import type {
  TicketNeedResultWire,
  TicketSpendResultWire,
} from '../../../src/modules/requests/request-ticket/request-ticket.dto';
import {
  buildFundedTicketHead,
  buildTicketWorld,
  submitTicket,
  type TicketWorld,
} from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

describe('request ticket decisions across submission boundaries (integration, real PostgreSQL)', () => {
  let world: TicketWorld;
  let db: PrismaService;

  beforeAll(async () => {
    await h.start();
    world = await buildTicketWorld(h);
    db = h.ctx.app.get(PrismaService);
  }, 240000);

  afterAll(() => h.stop());

  it('skips spend decisions for a head ticket item blocked on submission before a spend step opens', async () => {
    const { head } = await buildFundedTicketHead(h, world, 'P-BLOCKED-TICKET', 3_000_000n);
    const ticket = await submitTicket(h, head, [
      h.form(world.plans.miro, { termMonths: 4 }),
      h.form(world.plans.notion, { termMonths: 5 }),
    ]);
    const [awaitingDecision, blocked] = ticket.items;
    expect(awaitingDecision.state).toBe('AWAITING_SPEND_DECISION');
    expect(blocked.routingMode).toBe('ONE_STEP');
    expect(blocked.state).toBe('AWAITING_REQUESTER_REVISION');
    const check = await db.requestBudgetCheck.findFirstOrThrow({
      where: { requestId: blocked.requestId, trigger: 'SUBMISSION' },
      select: { outcome: true },
    });
    expect(check.outcome).toBe('BLOCKED');
    expect(await db.accessRequestStep.count({ where: { requestId: blocked.requestId, kind: 'SPEND_APPROVAL' } })).toBe(
      0,
    );

    // Use the requester, who can read the blocked item even though it never reached the approver.
    const response = await request(h.server())
      .post('/api/v1/request-tickets/' + ticket.id + '/spend-decisions')
      .set(h.as(head.account))
      .send({ requestIds: [blocked.requestId], decision: 'APPROVE', checklist: h.checklists.yes('1.7') })
      .expect(200);
    expect(h.dataOf<{ results: TicketSpendResultWire[] }>(response).results).toEqual([
      { requestId: blocked.requestId, outcome: 'SKIPPED', reason: 'NO_SPEND_STEP' },
    ]);
  });

  it('skips a waiting need step without an assignee in a department with no head', async () => {
    const department = await h.departmentWithUnit('P-TICKET-NO-HEAD');
    await h.setItAdminInCharge(department, { employeeId: world.it1.employeeId, account: world.it1 });
    const employee = await h.staff(department, 'TICKET-WAITING-EE');
    const ticket = await submitTicket(h, employee, [h.form(world.plans.miro, { termMonths: 1 })]);
    const [waiting] = ticket.items;
    expect(waiting.state).toBe('WAITING_CONTROLLED');
    const needStep = await db.accessRequestStep.findFirstOrThrow({
      where: { requestId: waiting.requestId, kind: 'NEED' },
      select: { state: true, assigneeEmployeeId: true },
    });
    expect(needStep).toEqual({ state: 'WAITING', assigneeEmployeeId: null });

    const response = await request(h.server())
      .post('/api/v1/request-tickets/' + ticket.id + '/need-decisions')
      .set(h.as(world.it1))
      .send({ requestIds: [waiting.requestId], decision: 'APPROVE', checklist: h.checklists.yes('1.2') })
      .expect(200);
    expect(h.dataOf<{ results: TicketNeedResultWire[] }>(response).results).toEqual([
      { requestId: waiting.requestId, outcome: 'SKIPPED', reason: 'NOT_THE_ASSIGNEE' },
    ]);
  });

  it('refuses a head deciding the need of their own ticket item', async () => {
    const ticket = await submitTicket(h, world.h1, [h.form(world.plans.miro, { termMonths: 1 })]);
    const [item] = ticket.items;
    expect(item.routingMode).toBe('ONE_STEP');

    const response = await request(h.server())
      .post('/api/v1/request-tickets/' + ticket.id + '/need-decisions')
      .set(h.as(world.h1.account))
      .send({ requestIds: [item.requestId], decision: 'APPROVE', checklist: h.checklists.yes('1.2') })
      .expect(200);
    expect(h.dataOf<{ results: TicketNeedResultWire[] }>(response).results).toEqual([
      { requestId: item.requestId, outcome: 'SKIPPED', reason: 'OWN_REQUEST' },
    ]);
  });
});
