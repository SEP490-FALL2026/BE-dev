import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { SharedPoolService } from '../../../src/modules/licensing/shared-pool/shared-pool.service';
import type { ApiAccount } from '../../support/api-accounts';
import { buildActivatedAccount, principalOf } from '../../support/builders/account.builder';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { GroupHarness } from '../../support/group-harness';
import { withSubstitute } from '../../support/it-substitute';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';
import { liftWithdrawalAfterDecisionRefusal } from '../../support/withdrawal-after-decision';

const h = new GroupHarness();
const DAY = `${h.year}-07-15`;
const YESTERDAY = `${h.year}-07-14`;
const PERIOD_START = `${h.year}-07-01`;
const RENEWAL_SOON = `${h.year}-07-20`;
const PERIOD_END = `${h.year}-07-31`;
const NEXT_START = `${h.year}-08-01`;
const CLOSURE = { dataExported: true, adminsTransferred: true };

interface PurchaseWire {
  id: string;
  code: string;
  quantity: number;
  changes: Array<{ id: string; delta: number; requestId: string | null; beneficiaryEmployeeId: string | null }>;
  tasks: Array<{ requestId: string; beneficiaryEmployeeId: string; taskId: string; warnings: string[] }>;
}

/**
 * SPEC-D6-M M2 (`VD-M2a` → `VD-M2w`, `MUT-M2` → `MUT-M2j`), real PostgreSQL, real Request module gate (`GroupHarness` extends `SpendHarness`).
 */
describe('Batch seat purchase for waiting approved requests (SPEC M2, real PostgreSQL)', () => {
  let uMain: Unit;
  let uOther: Unit;
  let it2: ApiAccount;

  const onDay = async <T>(day: string, run: () => Promise<T>): Promise<T> => {
    const clockSpy = pretendBusinessToday(h.ctx.app, day);
    const todaySpy = jest.spyOn(h, 'today').mockReturnValue(day);
    try {
      return await run();
    } finally {
      todaySpy.mockRestore();
      clockSpy.mockRestore();
    }
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    it2 = await buildActivatedAccount(h.ctx, h.seed, { code: 'E-IT-M2', email: 'it-m2@acme.vn', role: 'IT_ADMIN' });
    await onDay(PERIOD_START, async () => {
      uMain = await h.departmentWithHead('P-M2A');
      await h.setItAdminInCharge(uMain.department, { employeeId: h.it1.employeeId, account: h.it1 });
      await h.roomFor(uMain);
      uOther = await h.departmentWithHead('P-M2B');
      await h.setItAdminInCharge(uOther.department, { employeeId: it2.employeeId, account: it2 });
      await h.roomFor(uOther);
    });
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  });

  const makePerson = async (unit: Unit, prefix: string): Promise<Person> => {
    const person = await h.colleague(unit, prefix);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [person.employeeId, PERIOD_START]);
    return person;
  };

  const k2Line = async (
    seats: number,
    options: { startDate?: string; endDate?: string; minimumSeats?: number } = {},
  ): Promise<{ subscriptionId: string; planId: string; lineId: string }> => {
    const startDate = options.startDate ?? PERIOD_START;
    const subscriptionId = await h.subscription(seats, 'K2', {
      startDate,
      ...(options.endDate ? { endDate: options.endDate } : {}),
    });
    const planId = await h.planOf(subscriptionId);
    const { rows } = await h.ctx.sql.query<{ id: string; ledger_opened_on: string | null }>(
      `SELECT id, ledger_opened_on::text FROM subscription_lines WHERE subscription_id = $1 AND plan_id = $2`,
      [subscriptionId, planId],
    );
    const lineId = rows[0].id;
    if (rows[0].ledger_opened_on === null) {
      const ledger = h.ctx.app.get(SeatLedgerApi, { strict: false });
      await h.ctx.app
        .get(TransactionRunner)
        .run((tx) => ledger.openLines(tx, { lines: [{ lineId, quantity: seats, effectiveOn: startDate }] }));
    }
    if (options.minimumSeats !== undefined) {
      await h.ctx.sql.query(`UPDATE subscription_lines SET minimum_seats = $2 WHERE id = $1`, [
        lineId,
        options.minimumSeats,
      ]);
    }
    return { subscriptionId, planId, lineId };
  };

  const pendingSpend = async (
    unit: Unit,
    person: Person,
    planId: string,
    spec: { amount?: number; termMonths?: number } = {},
  ): Promise<string> => {
    const sent = await h.sent(person, planId, { termMonths: spec.termMonths ?? 1 });
    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.setPayments(sent.id, { amount: spec.amount ?? 1_000_000, year: h.year });
    await h.sendOn([sent.id], unit.head.account).expect(201);
    return sent.id;
  };

  const approvedFor = async (
    unit: Unit,
    person: Person,
    planId: string,
    spec: { amount?: number; termMonths?: number } = {},
  ): Promise<string> => {
    const id = await pendingSpend(unit, person, planId, spec);
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    return id;
  };

  const buy = async (
    lineId: string,
    items: Array<{ requestId: string; beneficiaryEmployeeId: string; taskId?: string }>,
    options: {
      account?: ApiAccount;
      purchasedOn?: string;
      reason?: string;
      tierStepSeats?: number;
      expectStatus?: number;
    } = {},
  ): Promise<request.Response> => {
    const account = options.account ?? h.it1;
    const evidenceId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: account.appUserId,
      purpose: 'SEAT_CHANGE_EVIDENCE',
    });
    const req = request(h.server())
      .post(`/api/v1/subscription-lines/${lineId}/purchases`)
      .set(h.as(account))
      .send({
        purchasedOn: options.purchasedOn ?? DAY,
        items,
        evidenceDocumentIds: [evidenceId],
        ...(options.reason !== undefined ? { reason: options.reason } : {}),
        ...(options.tierStepSeats !== undefined ? { tierStepSeats: options.tierStepSeats } : {}),
      });
    return options.expectStatus !== undefined ? req.expect(options.expectStatus) : req;
  };

  const freeOf = async (planId: string, subscriptionId: string, day = DAY): Promise<number> => {
    const pool = h.ctx.app.get(SharedPoolService, { strict: false });
    const stock = await h.ctx.app.get(TransactionRunner).run((tx) => pool.stockOf(tx, planId, day, 'K2'));
    return stock.freeBySubscription.get(subscriptionId) ?? 0;
  };

  const ledgerDeltaOf = async (lineId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ total: string }>(
          `SELECT COALESCE(sum(delta), 0)::text AS total FROM seat_changes WHERE subscription_line_id = $1`,
          [lineId],
        )
      ).rows[0].total,
    );

  const purchasesOf = async (lineId: string) =>
    (
      await h.ctx.sql.query<{ id: string; quantity: number }>(
        `SELECT id, quantity FROM seat_purchases WHERE subscription_line_id = $1 ORDER BY recorded_at, id`,
        [lineId],
      )
    ).rows;

  const grantAndComplete = async (requestId: string, subscriptionId: string, account = h.it1) => {
    const opened = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await h.grant({ requestId, subscriptionId }, account).expect(201),
    ).task;
    await h.claim(opened.id, account).expect(200);
    await h.complete(opened.id, { evidence: 'Provisioned' }, account).expect(200);
    return opened;
  };

  it('VD-M2a & VD-M2b: batch buys 3 seats for 3 waiting requests, opens 3 tasks, and 4th grant without purchase fails capacity', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(0);
      const [p1, p2, p3, p4] = await Promise.all([
        makePerson(uMain, 'M2A1'),
        makePerson(uMain, 'M2A2'),
        makePerson(uMain, 'M2A3'),
        makePerson(uMain, 'M2B4'),
      ]);
      const [r1, r2, r3, r4] = await Promise.all([
        approvedFor(uMain, p1, planId),
        approvedFor(uMain, p2, planId),
        approvedFor(uMain, p3, planId),
        approvedFor(uMain, p4, planId),
      ]);

      const res = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
          { requestId: r3, beneficiaryEmployeeId: p3.employeeId },
        ],
        { expectStatus: 201 },
      );
      const data = h.dataOf<PurchaseWire>(res);

      expect(data.quantity).toBe(3);
      expect(data.changes).toHaveLength(3);
      expect(data.tasks).toHaveLength(3);
      expect(await purchasesOf(lineId)).toHaveLength(1);
      expect(await ledgerDeltaOf(lineId)).toBe(3);
      expect(await freeOf(planId, subscriptionId)).toBe(0);
      for (const reqId of [r1, r2, r3]) expect(await h.state(reqId)).toBe('EXECUTING');
      const taskRows = await h.ctx.sql.query<{ status: string; claimed_by_app_user_id: string | null }>(
        `SELECT status::text, claimed_by_app_user_id FROM provisioning_tasks WHERE request_id = ANY($1::uuid[])`,
        [[r1, r2, r3]],
      );
      expect(taskRows.rows).toHaveLength(3);
      for (const row of taskRows.rows) {
        expect(row.status).toBe('IN_PROGRESS');
        expect(row.claimed_by_app_user_id).toBe(h.it1.appUserId);
      }

      // VD-M2b (MUT-M2): 4th request cannot be granted without buying because all 3 seats are held.
      const fourth = await h.grant({ requestId: r4, subscriptionId }).expect(409);
      expect(h.codeOf(fourth)).toBe('LICENSE_ASSIGNMENT.SEAT_CAPACITY');
    });
  });

  it('VD-M2c: 1 free seat and 3 waiting -> buying 3 returns 409 STOCK_AVAILABLE, then buying 2 returns 201', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(1);
      const [p1, p2, p3] = await Promise.all([
        makePerson(uMain, 'M2C1'),
        makePerson(uMain, 'M2C2'),
        makePerson(uMain, 'M2C3'),
      ]);
      const [r1, r2, r3] = await Promise.all([
        approvedFor(uMain, p1, planId),
        approvedFor(uMain, p2, planId),
        approvedFor(uMain, p3, planId),
      ]);

      const refused = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
          { requestId: r3, beneficiaryEmployeeId: p3.employeeId },
        ],
        { expectStatus: 409 },
      );
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.STOCK_AVAILABLE');

      const ok = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
        ],
        { expectStatus: 201 },
      );
      expect(h.dataOf<PurchaseWire>(ok).tasks).toHaveLength(2);
      expect(await h.state(r3)).toBe('AWAITING_EXECUTION');
    });
  });

  it('VD-M2e: group request of 3 people -> buying for 2 leaves the 3rd line waiting', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const [p1, p2, p3] = await Promise.all([
        makePerson(uMain, 'M2E1'),
        makePerson(uMain, 'M2E2'),
        makePerson(uMain, 'M2E3'),
      ]);
      const groupId = await h.groupApproved(uMain, planId, [p1, p2, p3]);

      const res = await buy(
        lineId,
        [
          { requestId: groupId, beneficiaryEmployeeId: p1.employeeId },
          { requestId: groupId, beneficiaryEmployeeId: p2.employeeId },
        ],
        { expectStatus: 201 },
      );
      expect(h.dataOf<PurchaseWire>(res).tasks).toHaveLength(2);
      const lines = await h.lineRows(groupId);
      const byEmp = new Map(lines.map((l) => [l.employee_id, l.state]));
      expect(byEmp.get(p1.employeeId)).toBe('EXECUTING');
      expect(byEmp.get(p2.employeeId)).toBe('EXECUTING');
      expect(byEmp.get(p3.employeeId)).toBe('APPROVED');
    });
  });

  it('VD-M2f: one of 3 requests not spend-approved -> 422 ITEM_NOT_PENDING naming only that item, nothing written', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const [p1, p2, p3] = await Promise.all([
        makePerson(uMain, 'M2F1'),
        makePerson(uMain, 'M2F2'),
        makePerson(uMain, 'M2F3'),
      ]);
      const r1 = await approvedFor(uMain, p1, planId);
      const r2 = await approvedFor(uMain, p2, planId);
      const r3 = await pendingSpend(uMain, p3, planId);

      const refused = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
          { requestId: r3, beneficiaryEmployeeId: p3.employeeId },
        ],
        { expectStatus: 422 },
      );
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.ITEM_NOT_PENDING');
      expect(h.detailsOf(refused)).toMatchObject({
        items: [{ requestId: r3, beneficiaryEmployeeId: p3.employeeId }],
      });
      expect(await purchasesOf(lineId)).toHaveLength(0);
      expect(await ledgerDeltaOf(lineId)).toBe(0);
    });
  });

  it('VD-M2g: after batch buy, failing one grant then requester withdrawing and IT cancelling frees 1 seat while ledger stays +3', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(0);
      const [p1, p2, p3] = await Promise.all([
        makePerson(uMain, 'M2G1'),
        makePerson(uMain, 'M2G2'),
        makePerson(uMain, 'M2G3'),
      ]);
      const [r1, r2, r3] = await Promise.all([
        approvedFor(uMain, p1, planId),
        approvedFor(uMain, p2, planId),
        approvedFor(uMain, p3, planId),
      ]);
      const bought = h.dataOf<PurchaseWire>(
        await buy(
          lineId,
          [
            { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
            { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
            { requestId: r3, beneficiaryEmployeeId: p3.employeeId },
          ],
          { expectStatus: 201 },
        ),
      );
      const task1 = bought.tasks.find((t) => t.requestId === r1)!.taskId;

      await request(h.server())
        .post(`/api/v1/provisioning-tasks/${task1}/report-failure`)
        .set(h.as(h.it1))
        .send({ reason: 'Vendor invite bounced' })
        .expect(200);
      liftWithdrawalAfterDecisionRefusal();
      await h.withdrawRequest(r1, { reason: 'No longer needed' }, p1.account).expect(200);
      await request(h.server()).post(`/api/v1/provisioning-tasks/${task1}/cancel`).set(h.as(h.it1)).expect(200);

      expect(await h.state(r1)).toBe('WITHDRAWN');
      expect(await freeOf(planId, subscriptionId)).toBe(1);
      expect(await ledgerDeltaOf(lineId)).toBe(3);
    });
  });

  it('VD-M2h: accepted service-account request is refused with 422 ITEM_NOT_PENDING', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const p1 = await makePerson(uMain, 'M2H1');
      const r1 = await approvedFor(uMain, p1, planId);
      await h.ctx.app.get(TransactionRunner).run(async (tx) => {
        await tx.$executeRawUnsafe(`UPDATE access_requests SET type = 'SERVICE_ACCOUNT' WHERE id = $1::uuid`, r1);
        await tx.$executeRawUnsafe(
          `INSERT INTO access_request_service_accounts
             (request_id, purpose, expected_identifier, responsible_employee_id, boundary_state, boundary_decided_by_employee_id, boundary_decided_at)
           VALUES ($1::uuid, 'CI bot', 'ci-bot@acme.vn', $2::uuid, 'ACCEPTED', $3::uuid, now())`,
          r1,
          p1.employeeId,
          h.it1.employeeId,
        );
      });

      const refused = await buy(lineId, [{ requestId: r1, beneficiaryEmployeeId: p1.employeeId }], {
        expectStatus: 422,
      });
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.ITEM_NOT_PENDING');
    });
  });

  it('VD-M2i: tier-step purchase of 5 seats on stock 0 adds +5 to ledger, opens 1 task, leaves 4 free', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(0, { minimumSeats: 5 });
      const p1 = await makePerson(uMain, 'M2I1');
      const r1 = await approvedFor(uMain, p1, planId);

      const ok = await buy(lineId, [{ requestId: r1, beneficiaryEmployeeId: p1.employeeId }], {
        tierStepSeats: 5,
        expectStatus: 201,
      });
      expect(h.dataOf<PurchaseWire>(ok).tasks).toHaveLength(1);
      expect(await ledgerDeltaOf(lineId)).toBe(5);
      expect(await freeOf(planId, subscriptionId)).toBe(4);
    });
  });

  it('VD-M2k: yesterday had 1 free seat that is granted today (today free=0) -> backdated buy yesterday returns 201', async () => {
    const { subscriptionId, planId, lineId } = await onDay(YESTERDAY, () => k2Line(1));
    await onDay(DAY, async () => {
      const [pA, pB] = await Promise.all([makePerson(uMain, 'M2K1'), makePerson(uMain, 'M2K2')]);
      const rA = await approvedFor(uMain, pA, planId);
      const rB = await approvedFor(uMain, pB, planId);
      await grantAndComplete(rA, subscriptionId);
      expect(await freeOf(planId, subscriptionId, DAY)).toBe(0);

      const res = await buy(lineId, [{ requestId: rB, beneficiaryEmployeeId: pB.employeeId }], {
        purchasedOn: YESTERDAY,
        expectStatus: 201,
      });
      expect(h.dataOf<PurchaseWire>(res).tasks).toHaveLength(1);
    });
  });

  it('VD-M2l: seat in revocation requires reason (422 PURCHASE_REASON_REQUIRED), succeeds 201 when reason is provided', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(1);
      const [pA, pB] = await Promise.all([makePerson(uMain, 'M2L1'), makePerson(uMain, 'M2L2')]);
      const [rA, rB] = await Promise.all([approvedFor(uMain, pA, planId), approvedFor(uMain, pB, planId)]);
      const grantedA = await grantAndComplete(rA, subscriptionId);
      await request(h.server())
        .post('/api/v1/return-requests')
        .set(h.as(pA.account))
        .send({ assignmentId: grantedA.assignmentId, reason: 'Moving teams' })
        .expect(201);

      const noReason = await buy(lineId, [{ requestId: rB, beneficiaryEmployeeId: pB.employeeId }], {
        expectStatus: 422,
      });
      expect(h.codeOf(noReason)).toBe('PROVISIONING.PURCHASE_REASON_REQUIRED');

      const withReason = await buy(lineId, [{ requestId: rB, beneficiaryEmployeeId: pB.employeeId }], {
        reason: 'Urgent launch',
        expectStatus: 201,
      });
      expect(h.dataOf<PurchaseWire>(withReason).tasks).toHaveLength(1);
    });
  });

  it('VD-M2m: 2 open grant tasks + 1 waiting + 1 free seat -> buying for waiting person returns 409 STOCK_AVAILABLE', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(3);
      const [p1, p2, p3] = await Promise.all([
        makePerson(uMain, 'M2M1'),
        makePerson(uMain, 'M2M2'),
        makePerson(uMain, 'M2M3'),
      ]);
      const [r1, r2, r3] = await Promise.all([
        approvedFor(uMain, p1, planId),
        approvedFor(uMain, p2, planId),
        approvedFor(uMain, p3, planId),
      ]);
      await h.grant({ requestId: r1, subscriptionId }).expect(201);
      await h.grant({ requestId: r2, subscriptionId }).expect(201);
      expect(await freeOf(planId, subscriptionId)).toBe(1);

      const refused = await buy(lineId, [{ requestId: r3, beneficiaryEmployeeId: p3.employeeId }], {
        expectStatus: 409,
      });
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.STOCK_AVAILABLE');
    });
  });

  it('VD-M2n: Lan waiting + Minh already has open grant task (no purchase yet), stock 0 -> buy both 201, ledger +2, only Lan gets new task', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(1);
      const [lan, minh] = await Promise.all([makePerson(uMain, 'M2N1'), makePerson(uMain, 'M2N2')]);
      const [reqLan, reqMinh] = await Promise.all([approvedFor(uMain, lan, planId), approvedFor(uMain, minh, planId)]);
      const minhTask = h.dataOf<{ task: { id: string } }>(
        await h.grant({ requestId: reqMinh, subscriptionId }).expect(201),
      ).task.id;
      expect(await freeOf(planId, subscriptionId)).toBe(0);

      const res = await buy(
        lineId,
        [
          { requestId: reqLan, beneficiaryEmployeeId: lan.employeeId },
          { requestId: reqMinh, beneficiaryEmployeeId: minh.employeeId, taskId: minhTask },
        ],
        { expectStatus: 201 },
      );
      const data = h.dataOf<PurchaseWire>(res);
      expect(await ledgerDeltaOf(lineId)).toBe(3); // initial 1 + bought 2
      expect(data.tasks).toHaveLength(1);
      expect(data.tasks[0]).toMatchObject({ requestId: reqLan, beneficiaryEmployeeId: lan.employeeId });
    });
  });

  it('VD-M2o: 1 of 3 items is in another IT dept AND unapproved -> 403 NOT_IN_CHARGE listing only that item', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const [p1, p2] = await Promise.all([makePerson(uMain, 'M2O1'), makePerson(uMain, 'M2O2')]);
      const pOther = await makePerson(uOther, 'M2O3');
      const r1 = await approvedFor(uMain, p1, planId);
      const r2 = await approvedFor(uMain, p2, planId);
      const rOther = await pendingSpend(uOther, pOther, planId);

      const refused = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
          { requestId: rOther, beneficiaryEmployeeId: pOther.employeeId },
        ],
        { expectStatus: 403 },
      );
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.NOT_IN_CHARGE');
      expect(h.detailsOf(refused)).toMatchObject({
        items: [{ requestId: rOther, beneficiaryEmployeeId: pOther.employeeId }],
      });
    });
  });

  it('VD-M2p: 3 waiting, 3rd already holds this plan -> returns grant error with item details, rolls back purchase for all 3', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(1);
      const [p1, p2, p3] = await Promise.all([
        makePerson(uMain, 'M2P1'),
        makePerson(uMain, 'M2P2'),
        makePerson(uMain, 'M2P3'),
      ]);
      const [r1, r2, r3First, r3Second] = await Promise.all([
        approvedFor(uMain, p1, planId),
        approvedFor(uMain, p2, planId),
        approvedFor(uMain, p3, planId),
        approvedFor(uMain, p3, planId),
      ]);
      await grantAndComplete(r3First, subscriptionId);

      const refused = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
          { requestId: r3Second, beneficiaryEmployeeId: p3.employeeId },
        ],
        { expectStatus: 422 },
      );
      expect(h.codeOf(refused)).toBe('LICENSE_ASSIGNMENT.OVERLAP');
      expect(h.detailsOf(refused)).toMatchObject({ requestId: r3Second, beneficiaryEmployeeId: p3.employeeId });
      expect(await purchasesOf(lineId)).toHaveLength(0);
      expect(await ledgerDeltaOf(lineId)).toBe(1);
      expect(await h.state(r1)).toBe('AWAITING_EXECUTION');
      expect(await h.state(r2)).toBe('AWAITING_EXECUTION');
    });
  });

  it('VD-M2q: subscription recorded as cancelled (still running) -> 422 SUBSCRIPTION_NOT_GRANTABLE, nothing written', async () => {
    await onDay(DAY, async () => {
      const planId = await h.plan('K2', 'PER_SEAT');
      const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
        planId,
        kind: 'TERM',
        purchasedQuantity: 1,
        unitPrice: { amount: '1000000', currency: 'VND' },
        billingCycle: 'MONTHLY',
        startDate: PERIOD_START,
        renewalDate: RENEWAL_SOON,
        autoRenew: true,
        allowsMidTermReduction: false,
      });
      const lineId = (
        await h.ctx.sql.query<{ id: string }>(`SELECT id FROM subscription_lines WHERE subscription_id = $1`, [
          subscriptionId,
        ])
      ).rows[0].id;
      await request(h.server())
        .post('/api/v1/subscription-renewals/cancellations')
        .set(h.as(h.it1))
        .send({ subscriptionId, outcome: 'AS_DECIDED', closure: CLOSURE })
        .expect(201);
      const p1 = await makePerson(uMain, 'M2Q1');
      const r1 = await approvedFor(uMain, p1, planId);

      const refused = await buy(lineId, [{ requestId: r1, beneficiaryEmployeeId: p1.employeeId }], {
        expectStatus: 422,
      });
      expect(h.codeOf(refused)).toBe('PROVISIONING.SUBSCRIPTION_NOT_GRANTABLE');
      expect(await purchasesOf(lineId)).toHaveLength(0);
      expect(await ledgerDeltaOf(lineId)).toBe(1);
    });
  });

  it('VD-M2r: substitute IT Admin buys for waiting request -> 201 and task audit records bySubstitute: true', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const p1 = await makePerson(uMain, 'M2R1');
      const r1 = await approvedFor(uMain, p1, planId);

      const taskId = await withSubstitute(h, uMain.department.id, it2.employeeId, 'Covering leave', async () => {
        const res = await buy(lineId, [{ requestId: r1, beneficiaryEmployeeId: p1.employeeId }], {
          account: it2,
          expectStatus: 201,
        });
        return h.dataOf<PurchaseWire>(res).tasks[0].taskId;
      });
      const events = await h.auditOf('ProvisioningTask', taskId);
      expect(events.some((e) => (e.after as { bySubstitute?: boolean } | null)?.bySubstitute === true)).toBe(true);
    });
  });

  it('VD-M2s: 1 waiting grant + 1 approved RENEWAL request + 1 free seat -> 409 STOCK_AVAILABLE (renewal excluded)', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(2);
      const [pGrant, pRenew] = await Promise.all([makePerson(uMain, 'M2S1'), makePerson(uMain, 'M2S2')]);
      const rGrant = await approvedFor(uMain, pGrant, planId);
      const rHold = await approvedFor(uMain, pRenew, planId);
      const rRenew = await approvedFor(uMain, pRenew, planId);
      const held = await grantAndComplete(rHold, subscriptionId);
      await h.ctx.app.get(TransactionRunner).run(async (tx) => {
        await tx.$executeRawUnsafe(`UPDATE access_requests SET type = 'RENEWAL' WHERE id = $1::uuid`, rRenew);
        await tx.$executeRawUnsafe(
          `INSERT INTO access_request_renewals
             (request_id, assignment_id, previous_expected_end_date, new_expected_end_date, consecutive_months)
           VALUES ($1::uuid, $2::uuid, $3::date, $4::date, 2)`,
          rRenew,
          held.assignmentId,
          `${h.year}-08-14`,
          `${h.year}-09-14`,
        );
      });

      const refused = await buy(lineId, [{ requestId: rGrant, beneficiaryEmployeeId: pGrant.employeeId }], {
        expectStatus: 409,
      });
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.STOCK_AVAILABLE');
    });
  });

  it('VD-M2t: unplaced beneficiary with no open task -> 403 NOT_IN_CHARGE', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const unplaced = await h.unplacedStaff('M2T-UNPL');
      const r1 = await approvedFor(uMain, await makePerson(uMain, 'M2T1'), planId);

      const refused = await buy(lineId, [{ requestId: r1, beneficiaryEmployeeId: unplaced.employeeId }], {
        expectStatus: 403,
      });
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.NOT_IN_CHARGE');
    });
  });

  it('VD-M2u: sending Lan requestId with Minh beneficiaryEmployeeId -> 422 ITEM_NOT_PENDING, Lan request still APPROVED', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const lan = await makePerson(uOther, 'M2U-LAN');
      const minh = await makePerson(uMain, 'M2U-MINH');
      const reqLan = await approvedFor(uOther, lan, planId);

      const refused = await buy(lineId, [{ requestId: reqLan, beneficiaryEmployeeId: minh.employeeId }], {
        expectStatus: 422,
      });
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.ITEM_NOT_PENDING');
      expect(await purchasesOf(lineId)).toHaveLength(0);
      expect(await h.state(reqLan)).toBe('AWAITING_EXECUTION');
    });
  });

  it('VD-M2v: yesterday stock=0, today a seat returned so today free=1 -> backdated buy yesterday returns 409 STOCK_AVAILABLE', async () => {
    const { subscriptionId, planId, lineId } = await onDay(YESTERDAY, () => k2Line(1));
    const pA = await onDay(YESTERDAY, () => makePerson(uMain, 'M2V1'));
    const grantedA = await onDay(YESTERDAY, async () => {
      const rA = await approvedFor(uMain, pA, planId);
      return grantAndComplete(rA, subscriptionId);
    });
    await onDay(DAY, async () => {
      await request(h.server())
        .post('/api/v1/return-requests')
        .set(h.as(pA.account))
        .send({ assignmentId: grantedA.assignmentId, reason: 'Done' })
        .expect(201);
      const revTaskId = (
        await h.ctx.sql.query<{ id: string }>(
          `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' LIMIT 1`,
          [grantedA.assignmentId],
        )
      ).rows[0].id;
      const revDoc = await insertPendingEvidence(h.ctx.sql, {
        organizationId: h.seed.organizationId,
        appUserId: h.it1.appUserId,
        purpose: 'PROVISIONING_EVIDENCE',
      });
      await h.claim(revTaskId).expect(200);
      await request(h.server())
        .post(`/api/v1/provisioning-tasks/${revTaskId}/seat-revocation`)
        .set(h.as(h.it1))
        .send({ outcome: 'ACCOUNT_REMOVED', evidence: 'Removed', evidenceDocumentIds: [revDoc] })
        .expect(200);
      expect(await freeOf(planId, subscriptionId, DAY)).toBe(1);

      const pB = await makePerson(uMain, 'M2V2');
      const rB = await approvedFor(uMain, pB, planId);
      const refused = await buy(lineId, [{ requestId: rB, beneficiaryEmployeeId: pB.employeeId }], {
        purchasedOn: YESTERDAY,
        expectStatus: 409,
      });
      expect(h.codeOf(refused)).toBe('SEAT_PURCHASE.STOCK_AVAILABLE');
    });
  });

  it('VD-M2w: next period already recorded & full, 2 waiting requests spanning renewal -> 1 buy of 2 on current, 2 buys of 1 on next', async () => {
    await onDay(DAY, async () => {
      const { subscriptionId, planId, lineId } = await k2Line(1, { endDate: PERIOD_END });
      const periods = h.ctx.app.get(SubscriptionPeriodApi);
      const actor = await principalOf(h.ctx, h.it1.accessToken);
      const next = await h.ctx.app.get(TransactionRunner).run((tx) =>
        periods.recordNextPeriod(tx, actor, {
          previousSubscriptionId: subscriptionId,
          lines: [{ previousLineId: lineId, quantity: 1 }],
          billingCycle: 'MONTHLY',
          startDate: NEXT_START,
          autoRenew: false,
          allowsMidTermReduction: false,
          carrySeats: [],
        }),
      );
      const nextLineId = (
        await h.ctx.sql.query<{ id: string }>(`SELECT id FROM subscription_lines WHERE subscription_id = $1`, [
          next.subscriptionId,
        ])
      ).rows[0].id;

      // Fill the 1 seat on both current and next period so both pools have 0 free seats.
      const p0 = await makePerson(uMain, 'M2W0');
      const r0 = await approvedFor(uMain, p0, planId, { termMonths: 3 });
      await grantAndComplete(r0, subscriptionId);
      expect(await freeOf(planId, subscriptionId)).toBe(0);

      const [p1, p2] = await Promise.all([makePerson(uMain, 'M2W1'), makePerson(uMain, 'M2W2')]);
      const [r1, r2] = await Promise.all([
        approvedFor(uMain, p1, planId, { termMonths: 3 }),
        approvedFor(uMain, p2, planId, { termMonths: 3 }),
      ]);

      const res = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
        ],
        { expectStatus: 201 },
      );
      expect(h.dataOf<PurchaseWire>(res).tasks).toHaveLength(2);
      expect((await purchasesOf(lineId)).map((p) => p.quantity)).toEqual([2]);
      expect((await purchasesOf(nextLineId)).map((p) => p.quantity)).toEqual([1, 1]);
    });
  });

  it('M2 extra check: one beneficiary just departed -> 409 BENEFICIARY_DEPARTED with item details, nothing purchased', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2Line(0);
      const [p1, p2] = await Promise.all([makePerson(uMain, 'M2DEP1'), makePerson(uMain, 'M2DEP2')]);
      const [r1, r2] = await Promise.all([approvedFor(uMain, p1, planId), approvedFor(uMain, p2, planId)]);
      await h.depart(p2);

      const refused = await buy(
        lineId,
        [
          { requestId: r1, beneficiaryEmployeeId: p1.employeeId },
          { requestId: r2, beneficiaryEmployeeId: p2.employeeId },
        ],
        { expectStatus: 409 },
      );
      expect(h.codeOf(refused)).toBe('PROVISIONING.BENEFICIARY_DEPARTED');
      expect(h.detailsOf(refused)).toMatchObject({ requestId: r2, beneficiaryEmployeeId: p2.employeeId });
      expect(await purchasesOf(lineId)).toHaveLength(0);
      expect(await ledgerDeltaOf(lineId)).toBe(0);
      expect(await h.state(r1)).toBe('AWAITING_EXECUTION');
    });
  });
});
