import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { AccessRequestRepo } from '../../../src/modules/requests/access-request/access-request.repo';
import type { NewAccessRequest } from '../../../src/modules/requests/access-request/access-request.types';
import type { TicketSpendResultWire } from '../../../src/modules/requests/request-ticket/request-ticket.dto';
import { RequestTicketRepo } from '../../../src/modules/requests/request-ticket/request-ticket.repo';
import { SpendRoutingService } from '../../../src/modules/requests/spend/spend-routing.service';
import { BudgetCheckRepo } from '../../../src/modules/requests/spend/budget-check.repo';
import { bodyOf } from '../../support/api-body';
import { approvedBudget } from '../../support/builders/budget.builder';
import { Barrier } from '../../support/concurrency-harness';
import type { Department, Person } from '../../support/request-harness';
import { buildTicketWorld, type TicketWorld } from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

describe('ticket spend decisions (integration, real PostgreSQL)', () => {
  let world: TicketWorld;
  let runner: TransactionRunner;
  let tickets: RequestTicketRepo;
  let requests: AccessRequestRepo;
  let routing: SpendRoutingService;
  let db: PrismaService;

  beforeAll(async () => {
    await h.start();
    world = await buildTicketWorld(h, { budget: { baseMinor: 100_000_000n, reserveMinor: 0n } });
    runner = h.ctx.app.get(TransactionRunner);
    tickets = h.ctx.app.get(RequestTicketRepo);
    requests = h.ctx.app.get(AccessRequestRepo);
    routing = h.ctx.app.get(SpendRoutingService);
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

  // Until the submit lane is joined, create membership with the repositories, then use the real routing/decision services.
  const fixture = async (oneStep = true, scope?: { department: Department; head: Person }) => {
    const requester = scope?.head ?? (oneStep ? world.h1 : world.e1);
    const department = scope?.department ?? world.pDes;
    const made = await runner.run(async (tx) => {
      const now = new Date(`${world.today}T08:00:00.000Z`);
      const ticket = await tickets.insert(tx, {
        organizationId: h.seed.organizationId,
        requesterEmployeeId: requester.employeeId,
        departmentId: department.id,
        submittedAt: now,
      });
      const records = [];
      const prices = [
        { planId: world.plans.figmaFull, monthly: 600_000n },
        { planId: world.plans.figmaDev, monthly: 400_000n },
        { planId: world.plans.miro, monthly: 500_000n },
      ];
      for (const [index, price] of (scope ? prices.slice(0, 2) : prices).entries()) {
        const input: NewAccessRequest = {
          organizationId: h.seed.organizationId,
          type: 'GRANT',
          branch: 'PAID_IN_CATALOG',
          state: 'PENDING',
          planId: price.planId,
          requesterEmployeeId: requester.employeeId,
          beneficiaryEmployeeIds: [requester.employeeId],
          departmentId: department.id,
          costCenterId: department.unitId,
          businessReason: 'Design project spend',
          termMonths: 1,
          pricing: {
            status: 'PRICED',
            missingReason: null,
            kind: 'RECURRING',
            budgetYear: world.year,
            expectedEndDate: null,
            amountMonths: 1,
            amount: { amountMinor: price.monthly, currency: 'VND' },
            unitPrice: { amountMinor: price.monthly, currency: 'VND' },
            monthlyPriceMinor: price.monthly,
            billingCycle: 'MONTHLY',
            nextYearAmount: null,
          },
          policy: {
            version: 2,
            branch: 'PAID_IN_CATALOG',
            chain: oneStep ? ['SPEND_APPROVAL', 'IT_EXECUTION'] : ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
            slaWorkingDays: 3,
          },
          createdByAppUserId: requester.account.appUserId,
          now,
          needStep: {
            state: oneStep ? 'NOT_REQUIRED' : 'PENDING',
            assigneeEmployeeId: oneStep ? null : world.h1.employeeId,
            routingRow: oneStep ? 2 : 1,
            waitingReason: null,
            slaWorkingDays: 3,
          },
          ticket: { id: ticket.id, position: index + 1 },
        };
        records.push(await requests.insert(tx, input));
      }
      for (const item of records)
        await routing.start(tx, h.principal(requester.account, oneStep ? ['MANAGER'] : ['EMPLOYEE']), item.id, now);
      return { id: ticket.id, ids: records.map((r) => r.id), batchId: null as string | null };
    });
    if (!oneStep) {
      for (const id of made.ids) await h.decide(id, { decision: 'APPROVE' }, world.h1.account).expect(200);
      made.batchId = h.dataOf<{ batch: { id: string } }>(
        await h.sendOn(made.ids, world.h1.account).expect(201),
      ).batch.id;
    }
    return made;
  };
  const decide = (ticketId: string, requestIds: string[], extra: object = {}) =>
    request(h.server())
      .post(`/api/v1/request-tickets/${ticketId}/spend-decisions`)
      .set(h.as(world.c1.account))
      .send({ requestIds, decision: 'APPROVE', checklist: h.checklists.yes('1.7'), ...extra });
  const resultsOf = (response: request.Response) => h.dataOf<{ results: TicketSpendResultWire[] }>(response).results;
  const checksOf = (ids: string[]) =>
    db.decisionChecklist.findMany({
      where: { subjectId: { in: ids }, stepCode: '1.7' },
      orderBy: { subjectId: 'asc' },
      select: { subjectId: true, answers: true },
    });
  const committed = (ids: string[]) =>
    db.budgetCommitment.findMany({
      where: { requestId: { in: ids } },
      orderBy: { requestId: 'asc' },
      select: { requestId: true, amountMinor: true },
    });
  const linePrice = async (planId: string, amount: string) => {
    const line = await db.subscriptionLine.findFirstOrThrow({
      where: { planId },
      select: { id: true, updatedAt: true },
    });
    return request(h.server())
      .patch(`/api/v1/subscription-lines/${line.id}`)
      .set(h.as(world.it1))
      .send({ monthlyUnitPrice: { amount, currency: 'VND' }, expectedUpdatedAt: line.updatedAt.toISOString() })
      .expect(200);
  };
  const devPrice = (amount: string) => linePrice(world.plans.figmaDev, amount);

  const moneyFixture = async (code: string, budget: string) => {
    const department = await h.departmentWithUnit(code);
    const head = await h.staff(department, `${code}-H`);
    await h.makeHead(department, head);
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    await approvedBudget(h.ctx, {
      headToken: head.account.accessToken,
      financeToken: h.finance.accessToken,
      deciderToken: world.c1.account.accessToken,
      proposal: { year: world.year, requestedAmount: { amount: budget } },
      version: { base: { amount: budget }, reserve: { amount: '0' }, reserveReason: 'Ticket decision budget' },
    });
    return { department, head };
  };
  const budgetOf = async (head: Person) =>
    h.dataOf<{
      budget: {
        committed: { amount: string };
        pendingSpend: { amount: string };
        runningUncommitted: { amount: string };
      };
    }>(
      await request(h.server())
        .get('/api/v1/budgets/mine')
        .query({ year: world.year })
        .set(h.as(head.account))
        .expect(200),
    ).budget;

  it('approves only the earlier ticket position when repriced items compete for one commitment', async () => {
    const scope = await moneyFixture('P-TICKET-ORDER', '1000000');
    expect((await budgetOf(scope.head)).runningUncommitted.amount).toBe('0');
    const pending = h.ctx.app.get(BudgetCheckRepo);
    try {
      await linePrice(world.plans.figmaFull, '200000');
      await devPrice('200000');
      const ticket = await fixture(true, scope);
      const [r1, r2] = ticket.ids;
      expect(await h.state(r1)).toBe('AWAITING_SPEND_DECISION');
      expect(await h.state(r2)).toBe('AWAITING_SPEND_DECISION');
      expect(await pending.pendingFor(scope.department.unitId, world.year, null)).toBe(400_000n);
      await linePrice(world.plans.figmaFull, '600000');
      await devPrice('600000');
      expect(resultsOf(await decide(ticket.id, [r2, r1]).expect(200))).toEqual([
        { requestId: r1, outcome: 'APPROVED', reason: null },
        { requestId: r2, outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_REQUESTER' },
      ]);
      expect(await committed(ticket.ids)).toEqual([{ requestId: r1, amountMinor: 600_000n }]);
      expect(await h.state(r1)).toBe('AWAITING_EXECUTION');
      expect(await h.state(r2)).toBe('AWAITING_REQUESTER_REVISION');
      expect(await pending.pendingFor(scope.department.unitId, world.year, null)).toBe(0n);
      expect(await budgetOf(scope.head)).toMatchObject({
        committed: { amount: '600000' },
        pendingSpend: { amount: '0' },
        runningUncommitted: { amount: '0' },
      });
    } finally {
      await linePrice(world.plans.figmaFull, '600000');
      await devPrice('400000');
    }
  });

  // QĐ-117k(2): a human return stops counting the old check immediately.
  it('frees pending spend on a ticket return so the next item fits its exact budget', async () => {
    const scope = await moneyFixture('P-TICKET-RETURN', '600000');
    expect((await budgetOf(scope.head)).runningUncommitted.amount).toBe('0');
    const pending = h.ctx.app.get(BudgetCheckRepo);
    try {
      await linePrice(world.plans.figmaFull, '200000');
      await devPrice('200000');
      const ticket = await fixture(true, scope);
      const [r1, r2] = ticket.ids;
      expect(await pending.pendingFor(scope.department.unitId, world.year, r2)).toBe(200_000n);
      await devPrice('600000');
      expect(
        resultsOf(await decide(ticket.id, [r1], { decision: 'RETURN', reason: 'Clarify this item' }).expect(200)),
      ).toEqual([{ requestId: r1, outcome: 'RETURNED', reason: null }]);
      expect(await pending.pendingFor(scope.department.unitId, world.year, r2)).toBe(0n);
      expect(await pending.pendingFor(scope.department.unitId, world.year, null)).toBe(200_000n);
      expect((await budgetOf(scope.head)).pendingSpend.amount).toBe('200000');
      expect(resultsOf(await decide(ticket.id, [r2]).expect(200))).toEqual([
        { requestId: r2, outcome: 'APPROVED', reason: null },
      ]);
      expect(await committed(ticket.ids)).toEqual([{ requestId: r2, amountMinor: 600_000n }]);
      expect(await h.state(r1)).toBe('AWAITING_REQUESTER_REVISION');
      expect(await h.state(r2)).toBe('AWAITING_EXECUTION');
      expect(await pending.pendingFor(scope.department.unitId, world.year, null)).toBe(0n);
      expect(await budgetOf(scope.head)).toMatchObject({
        committed: { amount: '600000' },
        pendingSpend: { amount: '0' },
        runningUncommitted: { amount: '0' },
      });
    } finally {
      await linePrice(world.plans.figmaFull, '600000');
      await devPrice('400000');
    }
  });

  // SPEC §7.6 A–G; changing the real line price after routing exercises the decision's real recheck.
  it.each(['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const)('case %s', async (caseId) => {
    const ticket = await fixture(caseId !== 'C' && caseId !== 'G');
    const [r1, r2, r3] = ticket.ids;
    if (caseId === 'C') {
      expect(resultsOf(await decide(ticket.id, [r1]).expect(200))).toEqual([
        { requestId: r1, outcome: 'SKIPPED', reason: 'USE_BATCH' },
      ]);
      expect(await h.state(r1)).toBe('AWAITING_SPEND_DECISION');
      expect(await checksOf([r1])).toEqual([]);
      expect(await committed([r1])).toEqual([]);
      return;
    }
    if (caseId === 'D') {
      expect(
        resultsOf(await decide(ticket.id, [r1], { decision: 'RETURN', reason: 'Explain the license' }).expect(200)),
      ).toEqual([{ requestId: r1, outcome: 'RETURNED', reason: null }]);
      expect(await h.state(r1)).toBe('AWAITING_REQUESTER_REVISION');
      expect(await h.state(r2)).toBe('AWAITING_SPEND_DECISION');
      expect(await h.state(r3)).toBe('AWAITING_SPEND_DECISION');
      expect(await committed(ticket.ids)).toEqual([]);
      return;
    }
    if (caseId === 'E' || caseId === 'G') {
      await devPrice('1000000000');
      try {
        if (caseId === 'E') {
          expect(resultsOf(await decide(ticket.id, [r1, r2]).expect(200))).toEqual([
            { requestId: r1, outcome: 'APPROVED', reason: null },
            { requestId: r2, outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_REQUESTER' },
          ]);
          expect(await h.state(r2)).toBe('AWAITING_REQUESTER_REVISION');
        } else {
          const batch = h.dataOf<{ results: { requestId: string; outcome: string; reason: string | null }[] }>(
            await h
              .decideBatch(ticket.batchId!, { requestIds: [r1, r2], decision: 'APPROVE' }, world.c1.account)
              .expect(200),
          );
          expect(batch.results).toEqual([
            { requestId: r1, outcome: 'APPROVED', reason: null },
            { requestId: r2, outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_HEAD' },
          ]);
          expect(await h.state(r2)).toBe('AWAITING_SPEND_SUBMISSION');
        }
        expect(await h.state(r1)).toBe('AWAITING_EXECUTION');
        expect(await checksOf([r2])).toEqual([]);
        expect(await committed([r2])).toEqual([]);
      } finally {
        await devPrice('400000');
      }
      return;
    }
    const outside = caseId === 'B' ? (await fixture()).ids[0] : null;
    const chosen = outside ? [outside, r1, r2] : [r2, r1];
    const expected: TicketSpendResultWire[] = [
      { requestId: r1, outcome: 'APPROVED', reason: null },
      { requestId: r2, outcome: 'APPROVED', reason: null },
      ...(outside ? [{ requestId: outside, outcome: 'SKIPPED' as const, reason: 'NOT_IN_TICKET' as const }] : []),
    ];
    expect(resultsOf(await decide(ticket.id, chosen).expect(200))).toEqual(expected);
    if (caseId === 'F')
      expect(resultsOf(await decide(ticket.id, [r1, r2]).expect(200))).toEqual([
        { requestId: r1, outcome: 'APPROVED', reason: 'ALREADY_DECIDED' },
        { requestId: r2, outcome: 'APPROVED', reason: 'ALREADY_DECIDED' },
      ]);
    const checklists = await checksOf([r1, r2]);
    expect(checklists).toHaveLength(2);
    expect(checklists[0].answers).toEqual(checklists[1].answers);
    expect(await committed([r1, r2])).toEqual(
      expect.arrayContaining([
        { requestId: r1, amountMinor: 600_000n },
        { requestId: r2, amountMinor: 400_000n },
      ]),
    );
    expect(await committed([r1, r2])).toHaveLength(2);
    expect(await h.state(r3)).toBe('AWAITING_SPEND_DECISION');
    if (outside) expect(await h.state(outside)).toBe('AWAITING_SPEND_DECISION');
  });

  it('refuses an approval with No before writing any item', async () => {
    const ticket = await fixture();
    const checklist = h.checklists.answer('1.7', [h.checklists.questionsOf('1.7')[0]]);
    const response = await decide(ticket.id, ticket.ids, { checklist }).expect(422);
    expect(bodyOf(response).error?.code).toBe('POLICY.CHECKLIST_HAS_NO');
    expect(await checksOf(ticket.ids)).toEqual([]);
    expect(await committed(ticket.ids)).toEqual([]);
  });

  it.each([{ ids: [] }, { ids: ['duplicate'] }, { ids: Array.from({ length: 7 }, () => randomUUID()) }])(
    'validates requestIds $ids before writing',
    async ({ ids }) => {
      const ticket = await fixture();
      const response = await decide(ticket.id, ids[0] === 'duplicate' ? [ticket.ids[0], ticket.ids[0]] : ids).expect(
        422,
      );
      expect(bodyOf(response).error?.code).toBe('VALIDATION_ERROR');
      expect(await checksOf(ticket.ids)).toEqual([]);
    },
  );

  // SPEC §11.3 #3: both endpoints execute their real transactions through separate HTTP requests.
  it('races ticket and single spend decisions twenty times with exactly one decision and commitment', async () => {
    for (let repeat = 0; repeat < 20; repeat += 1) {
      const ticket = await fixture();
      const id = ticket.ids[0];
      const barrier = new Barrier(2);
      const participants = new Set<DbTx>();
      const realLock = requests.lockById.bind(requests);
      const lock = jest.spyOn(requests, 'lockById').mockImplementation(async (tx, requestId) => {
        if (requestId === id) {
          participants.add(tx);
          await barrier.wait();
        }
        return realLock(tx, requestId);
      });
      let many: request.Response;
      let single: request.Response;
      try {
        [many, single] = await Promise.all([
          decide(ticket.id, [id]).expect(200),
          h.decideSpend(id, { decision: 'APPROVE' }, world.c1.account),
        ]);
      } finally {
        lock.mockRestore();
      }
      expect(participants.size).toBe(2);
      const result = resultsOf(many)[0];
      expect(result.requestId).toBe(id);
      if (single.status === 200) {
        expect(result).toEqual({ requestId: id, outcome: 'APPROVED', reason: 'ALREADY_DECIDED' });
      } else {
        expect(single.status).toBe(409);
        expect(bodyOf(single).error?.code).toBe('SPEND.NO_SPEND_STEP');
        expect(result).toEqual({ requestId: id, outcome: 'APPROVED', reason: null });
      }
      expect(await checksOf([id])).toHaveLength(1);
      expect(await committed([id])).toEqual([{ requestId: id, amountMinor: 600_000n }]);
      expect(await db.spendDecision.count({ where: { requestId: id } })).toBe(1);
      expect(await h.state(id)).toBe('AWAITING_EXECUTION');
    }
  }, 240000);
});
