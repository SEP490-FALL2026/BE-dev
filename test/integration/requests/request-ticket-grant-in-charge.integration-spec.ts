import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { bodyOf } from '../../support/api-body';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

describe('ticket items keep the acting IT Admin grant boundary (integration, real PostgreSQL)', () => {
  let world: TicketWorld;
  let db: PrismaService;

  beforeAll(async () => {
    await h.start();
    world = await buildTicketWorld(h);
    db = h.ctx.app.get(PrismaService);
    const summary = h.dataOf<{ budget: { costCenter: { id: string }; runningUncommitted: { amount: string } } }>(
      await request(h.server())
        .get('/api/v1/budgets/mine')
        .query({ year: world.year })
        .set(h.as(world.h1.account))
        .expect(200),
    );
    expect(summary.budget.costCenter.id).toBe(world.ccDes?.id);
    expect(summary.budget.runningUncommitted.amount).toBe('0');
  }, 240000);
  afterAll(() => h.stop());

  // SPEC §7.14 IT: ticket membership gives neither a new grant route nor permission to an IT Admin of another department.
  it('refuses IT2 with NOT_IN_CHARGE and lets IT1 complete just the approved item', async () => {
    const { items } = await submitTicket(h, world.e1, [
      h.form(world.plans.figmaFull, { termMonths: 1 }),
      h.form(world.plans.figmaDev, { termMonths: 1 }),
    ]);
    const ids = items.map((item) => item.requestId);
    await h.decide(ids[0], { decision: 'APPROVE' }, world.h1.account).expect(200);
    await h.sendOn([ids[0]], world.h1.account).expect(201);
    await h.decideSpend(ids[0], { decision: 'APPROVE' }, world.c1.account).expect(200);
    const subscription = (
      await db.subscriptionLine.findFirstOrThrow({
        where: { planId: world.plans.figmaFull },
        select: { subscriptionId: true },
      })
    ).subscriptionId;
    const body = { requestId: ids[0], subscriptionId: subscription };
    const denied = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(world.it2))
      .send(body)
      .expect(403);
    expect(bodyOf(denied).error?.code).toBe('PROVISIONING.NOT_IN_CHARGE');
    expect(await db.provisioningTask.count({ where: { requestId: ids[0] } })).toBe(0);
    // Existing task creation answers 201; the successful grant completion answers 200.
    const task = h.dataOf<{ task: { id: string } }>(
      await request(h.server()).post('/api/v1/provisioning-tasks').set(h.as(world.it1)).send(body).expect(201),
    ).task;
    const wrongCompletion = await request(h.server())
      .post(`/api/v1/provisioning-tasks/${task.id}/complete`)
      .set(h.as(world.it2))
      .send({ evidence: 'Invited by work email' })
      .expect(403);
    expect(bodyOf(wrongCompletion).error?.code).toBe('PROVISIONING.NOT_IN_CHARGE');
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${task.id}/complete`)
      .set(h.as(world.it1))
      .send({ evidence: 'Invited by work email' })
      .expect(200);
    expect(await h.state(ids[0])).toBe('COMPLETED');
    expect(await h.state(ids[1])).toBe('PENDING');
    expect(await db.provisioningTask.count({ where: { requestId: ids[1] } })).toBe(0);
  });
});
