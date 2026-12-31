import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionRenewalRepo } from '../../../src/modules/licensing/subscription-renewal/subscription-renewal.repo';
import { SeatReleaseService } from '../../../src/modules/requests/grant/seat-release.service';
import { YearStartCatchUpListener } from '../../../src/modules/requests/grant/year-start-catch-up.listener';
import { YearStartCommitmentsService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { BudgetHarness } from '../../support/budget-harness';
import { insertPendingEvidence } from '../../support/evidence-file';
import { waitForLockWaiters } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { Department, Person } from '../../support/request-harness';

interface SwitchYearStartFixture {
  planCollab: string;
  planFull: string;
  subId: string;
  lineCollabId: string;
  lineFullId: string;
  holder: Person;
  reqAId: string;
  asgLId: string;
  reqBId: string;
}

describe('year-start commitments catch-up for completed in-place plan switches (SPEC-S 2.0 §5.10)', () => {
  const h = new BudgetHarness();
  let dept: Department;
  let head: Person;
  let seq = 0;
  const nextCode = (prefix: string) => `${prefix}${++seq}`;
  const setDay = (d: string) => {
    jest.restoreAllMocks();
    pretendBusinessToday(h.ctx.app, d);
  };
  const q = async <T extends Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await h.ctx.sql.query<T>(sql, params)).rows;
  const q1 = async <T extends Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await q<T>(sql, params))[0];

  beforeAll(async () => {
    await h.start();
    dept = await h.departmentWithUnit('P-D4-YS');
    head = await h.staff(dept, 'YS-HEAD');
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });
  }, 240000);

  afterEach(async () => {
    jest.restoreAllMocks();
    await h.ctx.sql.query(`DELETE FROM year_start_commitment_runs WHERE year = 2027`);
  });

  afterAll(async () => h.stop());

  const evidenceFor = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });

  async function makeFixture(reqAId = randomUUID(), lateGrant = false): Promise<SwitchYearStartFixture> {
    const originalPrice = lateGrant ? 300_000 : 310_000;
    const originalMonths = lateGrant ? 3 : 7;
    const originalStart = lateGrant ? '2026-11-01' : '2026-12-01';
    const originalGrant = lateGrant ? '2026-12-10' : '2026-12-01';
    const originalEnd = lateGrant ? '2027-03-09' : '2027-06-30';
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('FigmaYS'),
      kind: 'SAAS',
      vendorName: h.unique('FigmaYSVendor'),
      dataSensitivity: 'LOW',
      communication: { kind: 'NO_COMMUNICATION' },
    });
    const mkPlan = (n: string) =>
      declarePlan(h.ctx, h.it1.accessToken, {
        applicationId: appId,
        name: h.unique(n),
        provisioningType: 'K2',
        pricingModel: 'PER_SEAT',
        controlLevel: 'FULL',
      });
    const [planCollab, planFull] = [await mkPlan('Collab'), await mkPlan('Full')];
    const subId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send({
          kind: 'TERM',
          billingCycle: 'ANNUAL',
          commitmentTermMonths: 12,
          startDate: '2026-07-01',
          endDate: '2027-06-30',
          lines: [
            { planId: planCollab, monthlyUnitPrice: { amount: String(originalPrice), currency: 'VND' }, quantity: 2 },
            { planId: planFull, monthlyUnitPrice: { amount: '620000', currency: 'VND' }, quantity: 2 },
          ],
        })
        .expect(201),
    ).id;
    const lines = await q<{ id: string; plan_id: string }>(
      `SELECT id, plan_id FROM subscription_lines WHERE subscription_id = $1`,
      [subId],
    );
    const holder = await h.staff(dept, nextCode('D4YS'));
    const account = `${nextCode('ysfig').toLowerCase()}@acme.vn`;
    const asgLId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind, budget_year, amount_months,
        amount_minor, next_year_amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
       VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Collab seat', $8, '{"version":1}'::jsonb, $7,
        $9::date, 'PRICED', 'RECURRING', 2026, $10, $11, $12, 'VND', $13, $13, 'MONTHLY')`,
      [
        reqAId,
        h.seed.organizationId,
        planCollab,
        holder.employeeId,
        dept.id,
        dept.unitId,
        h.it1.appUserId,
        originalMonths,
        originalStart,
        lateGrant ? 2 : 1,
        originalPrice * (lateGrant ? 2 : 1),
        originalPrice * (lateGrant ? 1 : 6),
        originalPrice,
      ],
    );
    await h.ctx.sql.query(
      `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
      [reqAId, holder.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
        normalized_account_identifier, valid_from, valid_from_basis, granted_on, expected_end_date, created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), $8, 'ACTUAL', $8, $9, $7)`,
      [
        asgLId,
        h.seed.organizationId,
        planCollab,
        subId,
        holder.employeeId,
        account,
        h.it1.appUserId,
        originalGrant,
        originalEnd,
      ],
    );
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id, max_attempts,
        claimed_at, claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, 'GRANT', 'MANUAL', 'COMPLETED', $3, 3, now(), $4, now(), $4, 'Done', $4)`,
      [h.seed.organizationId, asgLId, reqAId, h.it1.appUserId],
    );

    const resB = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(holder.account))
      .send({ planId: planFull, businessReason: 'Switch', switchFromAssignmentId: asgLId })
      .expect(201);
    const reqBId = h.dataOf<{ request: { id: string } }>(resB).request.id;
    await h.ctx.sql.query(
      `UPDATE access_requests SET branch = 'PAID_IN_CATALOG', state = 'AWAITING_EXECUTION',
        term_months = NULL, expected_end_date = NULL, term_until_year_end = false,
        submitted_at = '2026-12-20T00:00:00Z', pricing_status = 'PRICED',
        price_kind = 'RECURRING', budget_year = 2026, amount_months = 1, amount_minor = 620000, next_year_amount_minor = 7440000,
        amount_currency = 'VND', unit_price_minor = 620000, monthly_price_minor = 620000, billing_cycle = 'MONTHLY'
       WHERE id = $1`,
      [reqBId],
    );
    return {
      planCollab,
      planFull,
      subId,
      lineCollabId: lines.find((l) => l.plan_id === planCollab)!.id,
      lineFullId: lines.find((l) => l.plan_id === planFull)!.id,
      holder,
      reqAId,
      asgLId,
      reqBId,
    };
  }

  const openGrant = (reqId: string, subId: string) =>
    request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: reqId, subscriptionId: subId });

  async function completeGrant(taskId: string) {
    return request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/complete`)
      .set(h.as(h.it1))
      .send({ evidence: 'Done', evidenceDocumentIds: [await evidenceFor()] })
      .expect(200);
  }

  const runYearStart = (now = new Date('2027-01-05T01:00:00Z')) =>
    h.ctx.app.get(YearStartCommitmentsService, { strict: false }).run(now);

  it('VD-F9e locks the three covered requests together before applying the switch and independent revocation', async () => {
    const r1 = '00000000-0000-4000-8000-000000000001';
    const r2 = '00000000-0000-4000-8000-000000000002';
    setDay('2026-12-30');
    const switching = await makeFixture(r1);
    const revoking = await makeFixture(r2);
    const switchTask = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(switching.reqBId, switching.subId).expect(201),
    ).task;
    setDay('2027-01-05');
    await completeGrant(switchTask.id);

    const revocation = randomUUID();
    await q(
      `INSERT INTO provisioning_tasks (
          id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
          default_responsible_employee_id, revocation_source
        ) VALUES ($1, $2, $3, 'REVOKE', 'MANUAL', 3, true, $4, 'RETURN')`,
      [revocation, h.seed.organizationId, revoking.asgLId, h.it1.employeeId],
    );
    await q(
      "INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role) VALUES (gen_random_uuid(), $1, 'RETURN', 'SYSTEM')",
      [revocation],
    );
    await request(h.server()).post(`/api/v1/provisioning-tasks/${revocation}/claim`).set(h.as(h.it1)).expect(200);
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${revocation}/revocation-completion`)
      .set(h.as(h.it1))
      .send({ completion: 'ACCOUNT_REMOVED', evidence: 'Removed', evidenceDocumentIds: [await evidenceFor()] })
      .expect(200);

    await q('BEGIN');
    try {
      await q('ALTER TABLE provisioning_tasks DISABLE TRIGGER USER');
      await q("UPDATE provisioning_tasks SET completed_at = '2027-01-05T01:00:00Z' WHERE id = $1", [revocation]);
      await q('ALTER TABLE provisioning_tasks ENABLE TRIGGER USER');
      await q('COMMIT');
    } catch (error) {
      await q('ROLLBACK');
      throw error;
    }

    const listener = h.ctx.app.get(YearStartCatchUpListener, { strict: false });
    const skipOnce = jest.spyOn(listener, 'handle').mockResolvedValueOnce(undefined);
    try {
      expect((await runYearStart()).status).toBe('COMPLETED');
      expect(skipOnce).toHaveBeenCalledTimes(1);
    } finally {
      skipOnce.mockRestore();
    }
    const orgId = h.seed.organizationId;
    const r3 = switching.reqBId;
    expect([r1, r2, r3].sort()).toEqual([r1, r2, r3]);
    const releaseService = h.ctx.app.get(SeatReleaseService, { strict: false });
    const lock = jest.spyOn(releaseService, 'lockForYearStartCatchUp');
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    let running: Promise<void> | undefined;
    try {
      await holder.query('BEGIN');
      await holder.query("SET LOCAL lock_timeout = '4s'");
      await holder.query('SELECT id FROM budget_commitments WHERE request_id = $1 AND year = 2027 FOR UPDATE', [r1]);
      running = h.ctx.app
        .get(TransactionRunner)
        .run((tx) => listener.handle(tx, { organizationId: orgId, year: 2027, now: new Date('2027-01-05T02:00:00Z') }));
      void running.catch(() => undefined);
      await waitForLockWaiters(h.ctx.sql, 1);
      await holder.query('SELECT id FROM budget_commitments WHERE request_id = $1 AND year = 2027 FOR UPDATE', [r2]);
      await holder.query('COMMIT');
      await running;
      expect(lock).toHaveBeenCalledTimes(1);
      expect(lock).toHaveBeenCalledWith(expect.anything(), [r1, r2, r3], 2027);
    } finally {
      lock.mockRestore();
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
      await running?.catch(() => undefined);
    }

    const releases = await q(
      `SELECT c.request_id, r.reason_text AS reference
         FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id
        WHERE c.request_id = ANY($1::uuid[]) AND c.year = 2027 ORDER BY c.request_id`,
      [[r1, r2, r3]],
    );
    expect(releases).toEqual([
      { request_id: r1, reference: `planSwitchInPlace:${switchTask.id}` },
      { request_id: r2, reference: `revocationTask:${revocation}` },
      { request_id: r3, reference: `grantAssignment:${switchTask.assignmentId}` },
    ]);
  }, 120_000);

  it('VD-39: catches up REVOKED (270000) on RQ-A and LATE_GRANT (80000) on RQ-B when switch completes on 05/01 before year-start pass, and is idempotent', async () => {
    setDay('2026-12-30');
    const f = await makeFixture();
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;

    setDay('2027-01-05');
    await completeGrant(taskId);
    expect(
      await q(`SELECT id FROM budget_commitments WHERE request_id IN ($1, $2) AND year = 2027`, [f.reqAId, f.reqBId]),
    ).toHaveLength(0);

    const run1 = await runYearStart(new Date('2027-01-05T02:00:00Z'));
    expect(run1.status).toBe('COMPLETED');

    const commA = await q1<{ amount_minor: string; remaining: string }>(
      `SELECT c.amount_minor::text, (c.amount_minor - COALESCE((SELECT SUM(r.amount_minor) FROM budget_commitment_releases r WHERE r.commitment_id = c.id), 0))::text AS remaining
         FROM budget_commitments c WHERE c.request_id = $1 AND c.year = 2027`,
      [f.reqAId],
    );
    expect(commA.amount_minor).toBe('310000');
    expect(commA.remaining).toBe('40000');
    expect(
      await q<{ reason: string; reason_text: string; amount_minor: string }>(
        `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
        [f.reqAId],
      ),
    ).toEqual([{ reason: 'REVOKED', reason_text: `planSwitchInPlace:${taskId}`, amount_minor: '270000' }]);

    expect(
      await q<{ reason: string; reason_text: string; amount_minor: string }>(
        `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
        [f.reqBId],
      ),
    ).toEqual([{ reason: 'LATE_GRANT', reason_text: `grantAssignment:${asgNId}`, amount_minor: '80000' }]);

    // Idempotency: re-running pass and manual listener invocation add no extra releases
    expect((await runYearStart(new Date('2027-01-05T03:00:00Z'))).status).toBe('ALREADY_DONE');
    await h.ctx.app
      .get(TransactionRunner)
      .run((tx) =>
        h.ctx.app
          .get(YearStartCatchUpListener, { strict: false })
          .handle(tx, { organizationId: h.seed.organizationId, year: 2027, now: new Date('2027-01-05T03:00:00Z') }),
      );
    expect(
      await q(
        `SELECT r.id FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id IN ($1, $2) AND c.year = 2027`,
        [f.reqAId, f.reqBId],
      ),
    ).toHaveLength(2);
  });

  it('VD-41(a): case (ii) (L revoked before N completes) writes no trace row and year-start pass does not add planSwitchInPlace release', async () => {
    setDay('2026-12-30');
    const f = await makeFixture();
    const taskId = h.dataOf<{ task: { id: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task.id;

    setDay('2027-01-05');
    await request(h.server())
      .post('/api/v1/return-requests')
      .set(h.as(f.holder.account))
      .send({ assignmentId: f.asgLId, reason: 'Return' })
      .expect(201);
    const revId = (
      await q1<{ id: string }>(
        `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' LIMIT 1`,
        [f.asgLId],
      )
    ).id;
    await request(h.server()).post(`/api/v1/provisioning-tasks/${revId}/claim`).set(h.as(h.it1)).expect(200);
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${revId}/revocation-completion`)
      .set(h.as(h.it1))
      .send({ completion: 'ACCOUNT_REMOVED', evidence: 'Removed', evidenceDocumentIds: [await evidenceFor()] })
      .expect(200);

    await completeGrant(taskId);
    expect(
      await q(`SELECT grant_task_id FROM license_assignment_in_place_switches WHERE grant_task_id = $1`, [taskId]),
    ).toHaveLength(0);

    const run = await runYearStart(new Date('2027-01-05T02:00:00Z'));
    expect(run.status).toBe('COMPLETED');
    const commA = await q1<{ amount_minor: string }>(
      `SELECT amount_minor::text FROM budget_commitments WHERE request_id = $1 AND year = 2027`,
      [f.reqAId],
    );
    expect(commA.amount_minor).toBe('310000');
    const relA = await q<{ reason_text: string }>(
      `SELECT r.reason_text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
      [f.reqAId],
    );
    expect(relA.some((r) => r.reason_text.startsWith('planSwitchInPlace:'))).toBe(false);
  });

  it('VD-41(b): retroactive next-period carry shifting L.valid_until back to 03/01 still catches up 270000 via persistent trace row', async () => {
    setDay('2027-01-03');
    const f = await makeFixture();
    const taskId = h.dataOf<{ task: { id: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task.id;

    setDay('2027-01-05');
    await completeGrant(taskId);

    // Record retroactive renewal starting 2027-01-03 via legacy DECIDED outcome route
    const renewalRepo = h.ctx.app.get(SubscriptionRenewalRepo, { strict: false });
    const renewalCaseId = await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      const proposed = await renewalRepo.insert(tx, {
        organizationId: h.seed.organizationId,
        subscriptionId: f.subId,
        noticeBasis: 'DECLARED',
        noticeBaseDate: '2027-01-03',
        proposedChoice: 'RENEW',
        proposedQuantity: 4,
        proposalNote: null,
        seatsNeeded: null,
        proposedByEmployeeId: h.it1.employeeId,
        proposedByAppUserId: h.it1.appUserId,
      });
      if (!proposed) throw new Error('failed to insert renewal case');
      await renewalRepo.recordDecision(tx, proposed.id, {
        choice: 'RENEW',
        quantity: 4,
        reason: null,
        decidedByEmployeeId: head.employeeId,
        decidedByAppUserId: head.account.appUserId,
        deciderRole: 'OWNER_DEPARTMENT_HEAD',
        decidedAt: new Date('2027-01-02T00:00:00Z'),
        decidedOn: '2027-01-02',
        decidedAfterDeadline: false,
        executionPoint: 'AS_PLANNED',
        activeSeatsAtDecision: 1,
        snapshot: { source: 'NOT_CONNECTED', takenAt: '2027-01-02T00:00:00Z' },
      });
      return proposed.id;
    });

    await request(h.server())
      .post(`/api/v1/subscription-renewals/${renewalCaseId}/outcome`)
      .set(h.as(h.it1))
      .send({
        outcome: 'AS_DECIDED',
        nextPeriod: {
          billingCycle: 'ANNUAL',
          startDate: '2027-01-03',
          endDate: '2027-12-31',
          noticeDeadline: '2027-12-01',
          autoRenew: true,
          allowsMidTermReduction: false,
          lines: [
            {
              subscriptionLineId: f.lineCollabId,
              quantity: 2,
              monthlyUnitPrice: { amount: '310000', currency: 'VND' },
            },
            { subscriptionLineId: f.lineFullId, quantity: 2, monthlyUnitPrice: { amount: '620000', currency: 'VND' } },
          ],
        },
      })
      .expect(200);

    const carriedL = await q1<{ valid_from: string; valid_until: string | null }>(
      `SELECT valid_from::text, valid_until::text FROM license_assignments WHERE predecessor_id = $1 AND source = 'RENEWAL_CARRY'`,
      [f.asgLId],
    );
    const shiftedL = await q1<{ valid_until: string | null }>(
      `SELECT valid_until::text FROM license_assignments WHERE id = $1`,
      [f.asgLId],
    );
    expect(carriedL).toEqual({ valid_from: '2027-01-03', valid_until: '2027-01-05' });
    expect(shiftedL.valid_until).toBe('2027-01-03');

    const run = await runYearStart(new Date('2027-01-05T02:00:00Z'));
    expect(run.status).toBe('COMPLETED');
    expect(
      await q(`SELECT grant_task_id FROM license_assignment_in_place_switches WHERE grant_task_id = $1`, [taskId]),
    ).toHaveLength(1);
    const commA = await q1<{ remaining: string }>(
      `SELECT (c.amount_minor - COALESCE((SELECT SUM(r.amount_minor) FROM budget_commitment_releases r WHERE r.commitment_id = c.id), 0))::text AS remaining
         FROM budget_commitments c WHERE c.request_id = $1 AND c.year = 2027`,
      [f.reqAId],
    );
    expect(commA.remaining).toBe('40000');
    expect(
      await q<{ reason: string; reason_text: string; amount_minor: string }>(
        `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
        [f.reqAId],
      ),
    ).toEqual([{ reason: 'REVOKED', reason_text: `planSwitchInPlace:${taskId}`, amount_minor: '270000' }]);
  });

  it('VD-R1c removes the old request from late grant carries after an in-place switch', async () => {
    await h.openedCycle(2027);
    setDay('2026-12-30');
    const f = await makeFixture(undefined, true);
    const carriesOfOriginal = async () => {
      const response = await request(h.server())
        .get(`/api/v1/budget-cycles/2027/carried-over?costCenterId=${dept.unitId}`)
        .set(h.as(h.finance))
        .expect(200);
      return h
        .dataOf<{ lateGrantCarries: { requestId: string }[] }>(response)
        .lateGrantCarries.filter(({ requestId }) => requestId === f.reqAId);
    };
    setDay('2027-01-01');
    expect((await runYearStart(new Date('2027-01-01T03:00:00Z'))).status).toBe('COMPLETED');
    expect(await carriesOfOriginal()).toHaveLength(1);

    setDay('2027-01-15');
    const taskId = h.dataOf<{ task: { id: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task.id;
    await completeGrant(taskId);

    expect(await carriesOfOriginal()).toEqual([]);
  });
});
