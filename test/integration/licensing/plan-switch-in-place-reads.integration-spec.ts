import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AssignmentRepo } from '../../../src/modules/licensing/assignment/assignment.repo';
import { RuleSeatsRepo } from '../../../src/modules/licensing/assignment/rule-seats.repo';
import { ExpiryQueueRepo } from '../../../src/modules/licensing/expiry/expiry-queue.repo';
import { ExpiryReminderRepo } from '../../../src/modules/licensing/expiry/expiry-reminder.repo';
import { ExpiryRenewalWindowRepo } from '../../../src/modules/licensing/expiry/expiry-renewal-window.repo';
import { ExpiryRevocationRepo } from '../../../src/modules/licensing/expiry/expiry-revocation.repo';
import { RevocationReadRepo } from '../../../src/modules/licensing/provisioning/revocation-read.repo';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { AssignmentNotOpenError } from '../../../src/modules/licensing/public/licensing.errors';
import { SubscriptionRenewalSeatRepo } from '../../../src/modules/licensing/subscription-renewal/subscription-renewal-seat.repo';
import { PlanSwitchFactsService } from '../../../src/modules/requests/plan-switch/plan-switch-facts.service';
import { YearStartCommitmentsBatchService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments-batch.service';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { pretendBusinessToday } from '../../support/pretend-today';
import { Department, Person, RequestHarness } from '../../support/request-harness';

interface SubFixture {
  planCollab: string;
  planFull: string;
  planThird: string;
  subId: string;
  lineCollabId: string;
  lineFullId: string;
  holder: Person;
  reqAId: string;
  asgLId: string;
  reqBId: string;
}

describe('in-place plan switch read-path exclusion, refusals, and year-start (SPEC-S 2.0 S3)', () => {
  const h = new RequestHarness();
  let dept: Department;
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
    dept = await h.departmentWithUnit('P-D4-S3');
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });
  }, 240000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const evidenceFor = (
    purpose: 'PROVISIONING_EVIDENCE' | 'ACCOUNT_LOCK_EVIDENCE' | 'CANCELLATION_EVIDENCE',
    appUserId = h.it1.appUserId,
  ) => insertPendingEvidence(h.ctx.sql, { organizationId: h.seed.organizationId, appUserId, purpose });

  async function makeFixture(
    opts: {
      startDate?: string;
      endDate?: string;
      priceCollab?: string;
      priceFull?: string;
      lExpectedEnd?: string | null;
      bExpectedEnd?: string | null;
      holder?: Person;
      bTermMonths?: number | null;
    } = {},
  ): Promise<SubFixture> {
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('FigmaS3'),
      kind: 'SAAS',
      vendorName: h.unique('FigmaS3Vendor'),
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
    const [planCollab, planFull, planThird] = [await mkPlan('Collab'), await mkPlan('Full'), await mkPlan('Dev')];
    const pC = opts.priceCollab ?? '310000';
    const pF = opts.priceFull ?? '310000';
    const subId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send({
          kind: 'TERM',
          billingCycle: 'ANNUAL',
          commitmentTermMonths: 12,
          startDate: opts.startDate ?? '2026-01-01',
          endDate: opts.endDate ?? '2026-12-31',
          lines: [
            { planId: planCollab, monthlyUnitPrice: { amount: pC, currency: 'VND' }, quantity: 2 },
            { planId: planFull, monthlyUnitPrice: { amount: pF, currency: 'VND' }, quantity: 2 },
            { planId: planThird, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 },
          ],
        })
        .expect(201),
    ).id;
    const lines = await q<{ id: string; plan_id: string }>(
      `SELECT id, plan_id FROM subscription_lines WHERE subscription_id = $1`,
      [subId],
    );
    const holder = opts.holder ?? (await h.staff(dept, nextCode('D4S3')));
    const account = `${nextCode('s3fig').toLowerCase()}@acme.vn`;
    const asgLId = randomUUID();
    const reqAId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, pricing_status, price_kind, budget_year, amount_months, amount_minor,
        amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
       VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Collab seat', 7, '{"version":1}'::jsonb, $7, 'PRICED', 'RECURRING',
        2026, 1, $8, 'VND', $8, $8, 'MONTHLY')`,
      [reqAId, h.seed.organizationId, planCollab, holder.employeeId, dept.id, dept.unitId, h.it1.appUserId, pC],
    );
    await h.ctx.sql.query(
      `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
      [reqAId, holder.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
        normalized_account_identifier, valid_from, valid_from_basis, granted_on, expected_end_date, created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), '2026-12-01', 'ACTUAL', '2026-12-01', $7::date, $8)`,
      [
        asgLId,
        h.seed.organizationId,
        planCollab,
        subId,
        holder.employeeId,
        account,
        opts.lExpectedEnd ?? null,
        h.it1.appUserId,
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
      .send({
        planId: planFull,
        businessReason: 'Switch',
        ...(opts.bTermMonths === null ? {} : { termMonths: opts.bTermMonths ?? 1 }),
        switchFromAssignmentId: asgLId,
      })
      .expect(201);
    const reqBId = h.dataOf<{ request: { id: string } }>(resB).request.id;
    await h.ctx.sql.query(
      `UPDATE access_requests SET branch = 'PAID_IN_CATALOG', state = 'AWAITING_EXECUTION', submitted_at = '2026-12-20T00:00:00Z',
        term_months = NULL, expected_end_date = $4::date, term_until_year_end = false,
        pricing_status = 'PRICED', price_kind = 'RECURRING', budget_year = 2026,
        amount_months = 1, amount_minor = $2, next_year_amount_minor = $3, amount_currency = 'VND', unit_price_minor = $2, monthly_price_minor = $2, billing_cycle = 'MONTHLY'
       WHERE id = $1`,
      [reqBId, pF, (BigInt(pF) * 12n).toString(), opts.bExpectedEnd ?? null],
    );
    return {
      planCollab,
      planFull,
      planThird,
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

  async function completeGrant(taskId: string, expectedStatus = 200) {
    return request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/seat-completion`)
      .set(h.as(h.it1))
      .send({ evidence: 'Done', evidenceDocumentIds: [await evidenceFor('PROVISIONING_EVIDENCE')] })
      .expect(expectedStatus);
  }

  async function freeSeatsOfLine(subId: string, lineId: string): Promise<number> {
    const res = await request(h.server()).get(`/api/v1/subscriptions/${subId}`).set(h.as(h.it1)).expect(200);
    return h.dataOf<{ lines: { id: string; freeToday: number }[] }>(res).lines.find((l) => l.id === lineId)!.freeToday;
  }

  it('VD-15: offboarding /rights excludes pending N, revokes only L, and departure cancellation cancels N freeing target seat', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const freeFullBefore = await freeSeatsOfLine(f.subId, f.lineFullId);
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task
      .assignmentId;
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(freeFullBefore - 1);

    setDay('2026-12-18');
    const depRes = await request(h.server())
      .post('/api/v1/offboarding-cases')
      .set('Authorization', `Bearer ${h.admin}`)
      .send({ employeeId: f.holder.employeeId, accessBlockMode: 'BLOCK_NOW', groundsNote: 'VD-15 departure' })
      .expect(201);
    const caseId = h.dataOf<{ id: string }>(depRes).id;

    const rightsRes = await request(h.server())
      .get(`/api/v1/offboarding-cases/${caseId}/rights`)
      .set(h.as(h.it1))
      .expect(200);
    const rightIds = h.dataOf<{ items: { assignmentId: string }[] }>(rightsRes).items.map((r) => r.assignmentId);
    expect(rightIds).toEqual([f.asgLId]);

    await request(h.server())
      .post(`/api/v1/offboarding-cases/${caseId}/revocations`)
      .set(h.as(h.it1))
      .send({
        assignmentIds: [f.asgLId],
        accountLock: { note: 'Locked', evidenceDocumentIds: [await evidenceFor('ACCOUNT_LOCK_EVIDENCE')] },
      })
      .expect(200);
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [f.asgLId]),
    ).toHaveLength(1);
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [asgNId]),
    ).toHaveLength(0);
    expect(
      (await q1<{ state: string }>(`SELECT state::text FROM access_requests WHERE id = $1`, [f.reqBId])).state,
    ).toBe('EXECUTING');
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(freeFullBefore - 1);

    await request(h.server())
      .post(`/api/v1/access-requests/${f.reqBId}/cancellation`)
      .set(h.as(h.it1))
      .send({
        cause: 'BENEFICIARY_LEFT',
        evidence: 'Cancelled',
        evidenceDocumentIds: [await evidenceFor('CANCELLATION_EVIDENCE')],
      })
      .expect(200);
    expect(
      (
        await q1<{ cancelled_at: string | null }>(`SELECT cancelled_at FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).cancelled_at,
    ).not.toBeNull();
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(freeFullBefore);
  });

  it('VD-25: countHoldingByHolder and seatsNeededFacts count only L while target line freeToday decreases by 1', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const freeFullBefore = await freeSeatsOfLine(f.subId, f.lineFullId);
    await openGrant(f.reqBId, f.subId).expect(201);

    const holding = await h.ctx.app.get(AssignmentRepo).countHoldingByHolder([f.subId], '2026-12-17');
    expect(holding).toEqual([
      { subscriptionId: f.subId, planId: f.planCollab, employeeId: f.holder.employeeId, seats: 1, roleRight: false },
    ]);
    const needed = await h.ctx.app
      .get(SubscriptionRenewalSeatRepo)
      .seatsNeededFacts(f.subId, { today: '2026-12-17', renewalOn: '2026-12-31' });
    expect(needed.activeSeatsToday).toBe(1);
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(freeFullBefore - 1);
  });

  it('VD-26: openRevocation on pending N throws AssignmentNotOpenError and creates no REVOKE task', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task
      .assignmentId;

    await expect(
      h.ctx.app
        .get(TransactionRunner)
        .run((tx) =>
          h.ctx.app
            .get(LicensingApi)
            .openRevocation(
              tx,
              { kind: 'SYSTEM', correlationId: 'vd-26' },
              { assignmentId: asgNId, source: 'RETURN', decision: { decidedRole: 'MANAGER' } },
            ),
        ),
    ).rejects.toBeInstanceOf(AssignmentNotOpenError);
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [asgNId]),
    ).toHaveLength(0);
  });

  it('VD-31: getSeatsHeldInPlans, pageHeldSoftwareOf, and openHolders exclude pending N before completion and show N after completion', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;

    const licensing = h.ctx.app.get(LicensingApi);
    const heldFullBefore = await licensing.getSeatsHeldInPlans(f.holder.employeeId, [f.planFull], {
      skip: 0,
      take: 10,
    });
    expect(heldFullBefore).toEqual({ items: [], total: 0 });
    const heldSoftBefore = await licensing.pageHeldSoftwareOf(f.holder.employeeId, '2026-12-17', { skip: 0, take: 10 });
    expect(heldSoftBefore.items.map((i) => i.assignmentId)).toEqual([f.asgLId]);
    expect(heldSoftBefore.total).toBe(1);
    const holdersBefore = await h.ctx.app.get(AssignmentRepo).openHolders('2026-12-17');
    expect(holdersBefore.find((x) => x.employeeId === f.holder.employeeId)?.seats).toBe(1);

    setDay('2026-12-20');
    await completeGrant(taskId, 200);
    const heldFullAfter = await licensing.getSeatsHeldInPlans(f.holder.employeeId, [f.planFull], { skip: 0, take: 10 });
    expect(heldFullAfter.items.map((i) => i.id)).toEqual([asgNId]);
    expect(heldFullAfter.total).toBe(1);
    const heldSoftAfter = await licensing.pageHeldSoftwareOf(f.holder.employeeId, '2026-12-20', { skip: 0, take: 10 });
    expect(heldSoftAfter.items.map((i) => i.assignmentId)).toEqual([asgNId]);
    expect(heldSoftAfter.total).toBe(1);
    const holdersAfter = await h.ctx.app.get(AssignmentRepo).openHolders('2026-12-20');
    expect(holdersAfter.find((x) => x.employeeId === f.holder.employeeId)?.seats).toBe(1);
  });

  it('VD-40: switch request naming pending N returns 409 OTHER_PLAN_REQUEST_OPEN for holder (with otherPlanFacts invalidSource=NOT_GRANTED) and 422 NOT_HELD for another employee', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task
      .assignmentId;
    const reqCountBefore = Number(
      (await q1<{ c: string }>(`SELECT count(*)::text AS c FROM access_requests WHERE plan_id = $1`, [f.planThird])).c,
    );

    // VD-40(a): HTTP 409 OTHER_PLAN_REQUEST_OPEN pointing to RQ-B
    const res40a = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(f.holder.account))
      .send({ planId: f.planThird, businessReason: 'Bad switch', termMonths: 1, switchFromAssignmentId: asgNId })
      .expect(409);
    expect(h.codeOf(res40a)).toBe('ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN');
    expect((res40a.body as { error: { details: { requestId: string } } }).error.details.requestId).toBe(f.reqBId);

    // Direct service check: PlanSwitchFactsService.otherPlanFacts reports invalidSource = NOT_GRANTED and openOtherPlanRequest = RQ-B
    const factsResult = await h.ctx.app.get(TransactionRunner).run((tx) =>
      h.ctx.app.get(PlanSwitchFactsService, { strict: false }).otherPlanFacts(tx, {
        employeeId: f.holder.employeeId,
        planId: f.planThird,
        today: '2026-12-17',
        switchFromAssignmentId: asgNId,
      }),
    );
    expect(factsResult.invalidSource).toBe('NOT_GRANTED');
    expect(factsResult.facts.openOtherPlanRequest?.requestId).toBe(f.reqBId);

    // VD-40(b): another employee gets 422 SWITCH_SOURCE_INVALID NOT_HELD
    const otherEmp = await h.staff(dept, nextCode('OTH40'));
    const res40b = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(otherEmp.account))
      .send({ planId: f.planThird, businessReason: 'Other switch', termMonths: 1, switchFromAssignmentId: asgNId })
      .expect(422);
    expect(h.codeOf(res40b)).toBe('ACCESS_REQUEST.SWITCH_SOURCE_INVALID');
    expect((res40b.body as { error: { details: { reason: string } } }).error.details.reason).toBe('NOT_HELD');

    const reqCountAfter = Number(
      (await q1<{ c: string }>(`SELECT count(*)::text AS c FROM access_requests WHERE plan_id = $1`, [f.planThird])).c,
    );
    expect(reqCountAfter).toBe(reqCountBefore);
  });

  it('VD-33: machine-account returns 409 NOT_OPEN on pending N, then 200 true after completion', async () => {
    setDay('2026-12-17');
    const itHolder = await h.staff(dept, nextCode('IT33'), 'IT_ADMIN');
    const f = await makeFixture({ holder: itHolder });
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;

    const refused = await request(h.server())
      .post(`/api/v1/license-assignments/${asgNId}/machine-account`)
      .set(h.as(h.it1))
      .send({ isMachineAccount: true, note: 'Pipeline bot' })
      .expect(409);
    expect(h.codeOf(refused)).toBe('LICENSE_ASSIGNMENT.NOT_OPEN');
    expect(
      (
        await q1<{ is_machine_account: boolean }>(`SELECT is_machine_account FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).is_machine_account,
    ).toBe(false);

    setDay('2026-12-20');
    await completeGrant(taskId, 200);
    const ok = await request(h.server())
      .post(`/api/v1/license-assignments/${asgNId}/machine-account`)
      .set(h.as(h.it1))
      .send({ isMachineAccount: true, note: 'Pipeline bot' })
      .expect(200);
    expect(h.dataOf<{ assignment: { isMachineAccount: boolean } }>(ok).assignment.isMachineAccount).toBe(true);
    expect(
      (
        await q1<{ is_machine_account: boolean }>(`SELECT is_machine_account FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).is_machine_account,
    ).toBe(true);
  });

  it('VD-30(a)-(b): year-start batch creates 2027 commitments for RQ-A (6 months) and RQ-B, then 05/01 completion releases 1820000 REVOKED and 80000 LATE_GRANT', async () => {
    setDay('2026-12-30');
    const f = await makeFixture({
      startDate: '2026-07-01',
      endDate: '2027-06-30',
      priceCollab: '310000',
      priceFull: '620000',
      lExpectedEnd: '2027-06-30',
      bTermMonths: null,
    });
    const { id: taskId } = h.dataOf<{ task: { id: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task;

    // RQ-A was approved for December and six months of 2027. The shared fixture only seeds its December amount.
    await h.ctx.sql.query('UPDATE access_requests SET next_year_amount_minor = $2 WHERE id = $1', [
      f.reqAId,
      1_860_000,
    ]);

    // (a) Run year-start commitment batch for 2027
    setDay('2027-01-05');
    await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      const batches = h.ctx.app.get(YearStartCommitmentsBatchService, { strict: false });
      const pass = {
        organizationId: h.seed.organizationId,
        year: 2027,
        now: new Date('2027-01-05T01:00:00Z'),
        today: '2027-01-05',
      };
      let cursor: string | null = null;
      do {
        const res = await batches.commitBatch(tx, pass, cursor);
        cursor = res.lastId;
      } while (cursor !== null);
    });

    const monthsA = (
      await q<{ month: string }>(
        `SELECT to_char(m.month, 'YYYY-MM') AS month FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id WHERE c.request_id = $1 AND c.year = 2027 ORDER BY m.month`,
        [f.reqAId],
      )
    ).map((r) => r.month);
    expect(monthsA).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06']);
    expect(await q(`SELECT id FROM budget_commitments WHERE request_id = $1 AND year = 2027`, [f.reqBId])).toHaveLength(
      1,
    );

    // (b) Complete on 05/01/2027
    await completeGrant(taskId, 200);

    const relA = await q<{ reason: string; reason_text: string; amount_minor: string }>(
      `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
      [f.reqAId],
    );
    expect(relA).toEqual([{ reason: 'REVOKED', reason_text: `planSwitchInPlace:${taskId}`, amount_minor: '1820000' }]);

    const relB = await q<{ reason: string; amount_minor: string }>(
      `SELECT r.reason::text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
      [f.reqBId],
    );
    expect(relB).toEqual([{ reason: 'LATE_GRANT', amount_minor: '80000' }]);
  });

  it('VD-43: RuleSeatsRepo, four expiry repos, and RevocationReadRepo seat counts exclude pending N', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ bExpectedEnd: '2026-12-31' });
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task
      .assignmentId;
    const nEnd = (
      await q1<{ expected_end_date: string | null }>(
        `SELECT expected_end_date::text FROM license_assignments WHERE id = $1`,
        [asgNId],
      )
    ).expected_end_date;
    expect(nEnd).toBe('2026-12-31');

    const openSeats = await h.ctx.app
      .get(RuleSeatsRepo, { strict: false })
      .listOpen({ asOf: '2026-12-17', employeeIds: [f.holder.employeeId] });
    expect(openSeats.map((s) => s.assignmentId)).toEqual([f.asgLId]);

    const rightsToAsk = await h.ctx.app
      .get(ExpiryRevocationRepo, { strict: false })
      .rightsToAsk('2027-01-01', null, 500);
    expect(rightsToAsk.some((r) => r.assignmentId === asgNId)).toBe(false);

    const expired = await h.ctx.app.get(ExpiryQueueRepo, { strict: false }).expired('2027-01-01');
    expect(expired.some((r) => r.assignmentId === asgNId)).toBe(false);

    const reminders = await h.ctx.app
      .get(ExpiryReminderRepo, { strict: false })
      .candidates({ from: '2026-12-20', to: '2027-01-05' }, 500);
    expect(reminders.some((r) => r.assignmentId === asgNId)).toBe(false);

    const renewalWindows = await h.ctx.app
      .get(ExpiryRenewalWindowRepo, { strict: false })
      .candidates('2026-12-25', 14, 500);
    expect(renewalWindows.some((r) => r.assignmentId === asgNId)).toBe(false);

    const revRead = h.ctx.app.get(RevocationReadRepo, { strict: false });
    expect((await revRead.countPersonalSeats([f.holder.employeeId], '2026-12-17')).get(f.holder.employeeId)).toBe(1);
    expect(
      (await revRead.countPersonalSeatsWithoutCompletedTask([f.holder.employeeId], '2026-12-17')).get(
        f.holder.employeeId,
      ),
    ).toBe(1);
  });
});
