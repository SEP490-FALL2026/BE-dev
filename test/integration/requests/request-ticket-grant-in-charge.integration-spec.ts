import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AccessRequestRepo } from '../../../src/modules/requests/access-request/access-request.repo';
import { RequestTicketRepo } from '../../../src/modules/requests/request-ticket/request-ticket.repo';
import { bodyOf } from '../../support/api-body';
import { buildTicketWorld, type TicketWorld } from '../../support/request-ticket-harness';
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
    expect(summary.budget.costCenter.id).toBe(world.pDes.unitId);
    expect(summary.budget.runningUncommitted.amount).toBe('0');
  }, 240000);
  afterAll(() => h.stop());

  // SPEC §7.14 IT: ticket membership gives neither a new grant route nor permission to an IT Admin of another department.
  it('refuses IT2 with NOT_IN_CHARGE and lets IT1 complete just the approved item', async () => {
    const runner = h.ctx.app.get(TransactionRunner);
    const tickets = h.ctx.app.get(RequestTicketRepo);
    const requests = h.ctx.app.get(AccessRequestRepo);
    const ids = await runner.run(async (tx) => {
      const now = new Date(`${world.today}T08:00:00.000Z`);
      const ticket = await tickets.insert(tx, {
        organizationId: h.seed.organizationId,
        requesterEmployeeId: world.e1.employeeId,
        departmentId: world.pDes.id,
        submittedAt: now,
      });
      const made: string[] = [];
      for (const [index, planId] of [world.plans.figmaFull, world.plans.figmaDev].entries()) {
        const monthly = index === 0 ? 600_000n : 400_000n;
        made.push(
          (
            await requests.insert(tx, {
              organizationId: h.seed.organizationId,
              type: 'GRANT',
              branch: 'PAID_IN_CATALOG',
              state: 'PENDING',
              planId,
              requesterEmployeeId: world.e1.employeeId,
              beneficiaryEmployeeIds: [world.e1.employeeId],
              departmentId: world.pDes.id,
              costCenterId: world.pDes.unitId,
              businessReason: 'Design access',
              termMonths: 1,
              pricing: {
                status: 'PRICED',
                missingReason: null,
                kind: 'RECURRING',
                budgetYear: world.year,
                expectedEndDate: null,
                amountMonths: 1,
                amount: { amountMinor: monthly, currency: 'VND' },
                unitPrice: { amountMinor: monthly, currency: 'VND' },
                monthlyPriceMinor: monthly,
                billingCycle: 'MONTHLY',
                nextYearAmount: null,
              },
              policy: {
                version: 2,
                branch: 'PAID_IN_CATALOG',
                chain: ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
                slaWorkingDays: 3,
              },
              createdByAppUserId: world.e1.account.appUserId,
              now,
              needStep: {
                state: 'PENDING',
                assigneeEmployeeId: world.h1.employeeId,
                routingRow: 1,
                waitingReason: null,
                slaWorkingDays: 3,
              },
              ticket: { id: ticket.id, position: index + 1 },
            })
          ).id,
        );
      }
      return made;
    });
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
