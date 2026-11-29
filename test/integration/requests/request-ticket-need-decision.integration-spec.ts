import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { AccessRequestRepo } from '../../../src/modules/requests/access-request/access-request.repo';
import type { NewAccessRequest } from '../../../src/modules/requests/access-request/access-request.types';
import type { TicketNeedResultWire } from '../../../src/modules/requests/request-ticket/request-ticket.dto';
import { RequestTicketRepo } from '../../../src/modules/requests/request-ticket/request-ticket.repo';
import { bodyOf } from '../../support/api-body';
import { Barrier } from '../../support/concurrency-harness';
import { buildTicketWorld, submitTicket, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

describe('ticket need decisions (integration, real PostgreSQL)', () => {
  let world: TicketWorld;
  let runner: TransactionRunner;
  let tickets: RequestTicketRepo;
  let requests: AccessRequestRepo;
  let db: PrismaService;

  beforeAll(async () => {
    await h.start();
    await h.enforceRequestLimits();
    world = await buildTicketWorld(h);
    runner = h.ctx.app.get(TransactionRunner);
    tickets = h.ctx.app.get(RequestTicketRepo);
    requests = h.ctx.app.get(AccessRequestRepo);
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

  // Temporary fixture for case G until the head-change scenario is covered by the next task.
  const legacyNonAssignee = (assigneeEmployeeId = world.h1.employeeId) =>
    runner.run(async (tx) => {
      const now = new Date(`${world.today}T08:00:00.000Z`);
      const ticket = await tickets.insert(tx, {
        organizationId: h.seed.organizationId,
        requesterEmployeeId: world.e1.employeeId,
        departmentId: world.pDes.id,
        submittedAt: now,
      });
      const records = [];
      const plans = [
        { planId: world.plans.figmaFull, monthly: 600_000n, amount: 3_600_000n },
        { planId: world.plans.figmaDev, monthly: 400_000n, amount: 2_400_000n },
        { planId: world.plans.miro, monthly: 500_000n, amount: 3_000_000n },
      ];
      for (const [index, price] of plans.entries()) {
        const input: NewAccessRequest = {
          organizationId: h.seed.organizationId,
          type: 'GRANT',
          branch: 'PAID_IN_CATALOG',
          state: 'PENDING',
          planId: price.planId,
          requesterEmployeeId: world.e1.employeeId,
          beneficiaryEmployeeIds: [world.e1.employeeId],
          departmentId: world.pDes.id,
          costCenterId: world.pDes.unitId,
          businessReason: 'Design project license',
          termMonths: 6,
          pricing: {
            status: 'PRICED',
            missingReason: null,
            kind: 'RECURRING',
            budgetYear: world.year,
            expectedEndDate: null,
            amountMonths: 6,
            amount: { amountMinor: price.amount, currency: 'VND' },
            unitPrice: { amountMinor: price.monthly, currency: 'VND' },
            monthlyPriceMinor: price.monthly,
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
            assigneeEmployeeId,
            routingRow: assigneeEmployeeId === world.c1.employeeId ? 2 : 1,
            waitingReason: null,
            slaWorkingDays: 3,
          },
          ticket: { id: ticket.id, position: index + 1 },
        };
        records.push(await requests.insert(tx, input));
      }
      return { id: ticket.id, records, requester: world.e1 };
    });

  let requesterNumber = 0;
  const fixture = async () => {
    const requester = await h.staff(world.pDes, 'NEED-E-' + ++requesterNumber);
    const ticket = await submitTicket(
      h,
      requester,
      [world.plans.figmaFull, world.plans.figmaDev, world.plans.miro].map((planId) =>
        h.form(planId, { termMonths: 6 }),
      ),
    );
    const records = await Promise.all(
      ticket.items.map(async ({ requestId: id }) => ({
        id,
        needStepId: (
          await db.accessRequestStep.findFirstOrThrow({ where: { requestId: id, kind: 'NEED' }, select: { id: true } })
        ).id,
      })),
    );
    return { id: ticket.id, records, requester };
  };

  const decide = (id: string, requestIds: string[], extra: object = {}, account = world.h1.account) =>
    request(h.server())
      .post(`/api/v1/request-tickets/${id}/need-decisions`)
      .set(h.as(account))
      .send({ requestIds, decision: 'APPROVE', checklist: h.checklists.yes('1.2'), ...extra });
  const resultsOf = (response: request.Response) => h.dataOf<{ results: TicketNeedResultWire[] }>(response).results;
  const checklistRows = (ids: string[]) =>
    db.decisionChecklist.findMany({
      where: { subjectId: { in: ids } },
      orderBy: { subjectId: 'asc' },
      select: { subjectId: true, answers: true },
    });

  // SPEC §7.5 A–H. The fixture is fresh for every row; nothing depends on Jest's test order.
  it.each(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const)('case %s', async (caseId) => {
    const ticket = caseId === 'G' ? await legacyNonAssignee(world.c1.employeeId) : await fixture();
    const [r1, r2, r3] = ticket.records.map((r) => r.id);
    if (caseId === 'B' || caseId === 'C') {
      await decide(ticket.id, [r1, r2]).expect(200);
      const checklist = h.checklists.answer('1.2', [h.checklists.questionsOf('1.2')[0]]);
      const response = await decide(ticket.id, [r3], {
        decision: caseId === 'B' ? 'APPROVE' : 'RETURN',
        checklist,
      }).expect(caseId === 'B' ? 422 : 200);
      if (caseId === 'B') {
        expect(bodyOf(response).error?.code).toBe('POLICY.CHECKLIST_HAS_NO');
        expect(await h.state(r3)).toBe('PENDING');
        expect(await checklistRows([r3])).toEqual([]);
      } else {
        expect(resultsOf(response)).toEqual([{ requestId: r3, outcome: 'RETURNED', reason: null }]);
        expect(await h.state(r3)).toBe('AWAITING_REQUESTER_REVISION');
      }
      expect(await h.state(r1)).toBe('AWAITING_SPEND_SUBMISSION');
      expect(await h.state(r2)).toBe('AWAITING_SPEND_SUBMISSION');
      return;
    }
    if (caseId === 'D') await decide(ticket.id, [r1, r2]).expect(200);
    if (caseId === 'E')
      await request(h.server())
        .post(`/api/v1/access-requests/${r2}/withdraw`)
        .set(h.as(ticket.requester.account))
        .send({})
        .expect(200);
    const outside = caseId === 'F' ? (await fixture()).records[0].id : null;
    const ids = caseId === 'F' ? [outside!, r1] : caseId === 'H' ? [r2, r1] : caseId === 'G' ? [r1] : [r1, r2];
    const response = await decide(ticket.id, ids).expect(200);
    const expected: TicketNeedResultWire[] =
      caseId === 'G'
        ? [{ requestId: r1, outcome: 'SKIPPED', reason: 'NOT_THE_ASSIGNEE' }]
        : caseId === 'F'
          ? [
              { requestId: r1, outcome: 'APPROVED', reason: null },
              { requestId: outside!, outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
            ]
          : [
              { requestId: r1, outcome: 'APPROVED', reason: caseId === 'D' ? 'ALREADY_DECIDED' : null },
              {
                requestId: r2,
                outcome: caseId === 'E' ? 'SKIPPED' : 'APPROVED',
                reason: caseId === 'E' ? 'STEP_NOT_PENDING' : caseId === 'D' ? 'ALREADY_DECIDED' : null,
              },
            ];
    expect(resultsOf(response)).toEqual(expected);
    expect(await h.state(r3)).toBe('PENDING');
    if (caseId === 'A' || caseId === 'D' || caseId === 'H') {
      expect(await h.state(r1)).toBe('AWAITING_SPEND_SUBMISSION');
      expect(await h.state(r2)).toBe('AWAITING_SPEND_SUBMISSION');
      const saved = await checklistRows([r1, r2]);
      expect(saved).toHaveLength(2);
      expect(saved[0].answers).toEqual(saved[1].answers);
      expect(await db.approvalRecord.count({ where: { requestId: { in: [r1, r2] } } })).toBe(2);
    }
    if (caseId === 'G') expect(await checklistRows([r1])).toEqual([]);
    if (caseId === 'E') expect(await h.state(r2)).toBe('WITHDRAWN');
    if (outside) expect(await h.state(outside)).toBe('PENDING');
  });

  // SPEC §7.9 C: replies attach to the individual returned steps, never to the whole ticket.
  it('resubmits two returned items with their own reply notes', async () => {
    const ticket = await fixture();
    const [r1, r2, r3] = ticket.records.map((r) => r.id);
    expect(
      resultsOf(await decide(ticket.id, [r1, r2], { decision: 'RETURN', reason: 'Explain each project' }).expect(200)),
    ).toEqual([
      { requestId: r1, outcome: 'RETURNED', reason: null },
      { requestId: r2, outcome: 'RETURNED', reason: null },
    ]);
    for (const [id, note] of [
      [r1, 'Project A needs design'],
      [r2, 'Project B needs review'],
    ]) {
      const missing = await request(h.server())
        .post(`/api/v1/access-requests/${id}/resubmission`)
        .set(h.as(ticket.requester.account))
        .send({})
        .expect(422);
      expect(bodyOf(missing).error?.code).toBe('ACCESS_REQUEST.REPLY_NOTE_REQUIRED');
      await request(h.server())
        .post(`/api/v1/access-requests/${id}/resubmission`)
        .set(h.as(ticket.requester.account))
        .send({ replyNote: note })
        .expect(200);
      expect(await h.state(id)).toBe('PENDING');
    }
    const saved = await db.accessRequestReply.findMany({
      where: { requestId: { in: [r1, r2] } },
      select: { requestId: true, returnedStepId: true, note: true },
    });
    expect(saved).toEqual(
      expect.arrayContaining([
        { requestId: r1, returnedStepId: ticket.records[0].needStepId, note: 'Project A needs design' },
        { requestId: r2, returnedStepId: ticket.records[1].needStepId, note: 'Project B needs review' },
      ]),
    );
    expect(saved).toHaveLength(2);
    expect(await h.state(r3)).toBe('PENDING');
  });

  it.each([
    { ids: [] },
    { ids: [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()] },
    { ids: ['duplicate'] },
  ])('rejects invalid selections $ids without writes', async ({ ids }) => {
    const ticket = await fixture();
    const chosen = ids[0] === 'duplicate' ? [ticket.records[0].id, ticket.records[0].id] : ids;
    const response = await decide(ticket.id, chosen).expect(422);
    expect(bodyOf(response).error?.code).toBe('VALIDATION_ERROR');
    expect(await checklistRows(ticket.records.map((r) => r.id))).toEqual([]);
  });

  it('conceals a nonexistent ticket when the checklist is valid', async () => {
    const response = await decide(randomUUID(), [randomUUID()]).expect(404);
    expect(bodyOf(response).error?.code).toBe('REQUEST_TICKET.NOT_FOUND');
  });

  // SPEC §11.3 #2: two real HTTP transactions contend for the same request, twenty fresh barriers.
  it('races selected need decisions with item withdrawal without partial writes', async () => {
    for (let repeat = 0; repeat < 20; repeat += 1) {
      const ticket = await fixture();
      const [r1, r2] = ticket.records.map((r) => r.id);
      const barrier = new Barrier(2);
      const participants = new Set<DbTx>();
      const realLock = requests.lockById.bind(requests);
      const lock = jest.spyOn(requests, 'lockById').mockImplementation(async (tx, id) => {
        if (id === r2) {
          participants.add(tx);
          await barrier.wait();
        }
        return realLock(tx, id);
      });
      let decision: request.Response;
      let withdrawal: request.Response;
      try {
        [decision, withdrawal] = await Promise.all([
          (async () => {
            return decide(ticket.id, [r1, r2]).expect(200);
          })(),
          (async () => {
            return request(h.server())
              .post(`/api/v1/access-requests/${r2}/withdraw`)
              .set(h.as(ticket.requester.account))
              .send({});
          })(),
        ]);
      } finally {
        lock.mockRestore();
      }
      expect(participants.size).toBe(2);
      const results = resultsOf(decision);
      expect(results[0]).toEqual({ requestId: r1, outcome: 'APPROVED', reason: null });
      const state = await h.state(r2);
      if (state === 'WITHDRAWN') {
        expect(withdrawal.status).toBe(200);
        expect(results[1]).toEqual({ requestId: r2, outcome: 'SKIPPED', reason: 'STEP_NOT_PENDING' });
        expect(await checklistRows([r2])).toEqual([]);
      } else {
        expect(state).toBe('AWAITING_SPEND_SUBMISSION');
        expect(withdrawal.status).toBe(409);
        expect(bodyOf(withdrawal).error?.code).toBe('ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION');
        expect(results[1]).toEqual({ requestId: r2, outcome: 'APPROVED', reason: null });
        expect(await checklistRows([r2])).toHaveLength(1);
      }
      const decisions = await db.approvalRecord.count({ where: { requestId: r2 } });
      expect(decisions).toBe(state === 'WITHDRAWN' ? 0 : 1);
    }
  }, 240000);
});
