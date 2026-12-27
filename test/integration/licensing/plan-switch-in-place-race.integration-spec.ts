import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { compareSeatLockOrder } from '../../../src/core/seat-lock-order';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../../src/modules/budgets/public/budgets.api';
import { YearStartCommitmentsBatchService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments-batch.service';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { DecisionChecklists } from '../../support/decision-checklist';
import { insertPendingEvidence } from '../../support/evidence-file';
import { seedUsageColumns, seedUsageEvidence } from '../../support/ghost-seat-usage-evidence';
import { waitForLockShape } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { Department, Person, RequestHarness } from '../../support/request-harness';

interface RaceFixture {
  planCollab: string;
  planFull: string;
  subId: string;
  holderEmp: Person;
  reqAId: string;
  asgLId: string;
  reqBId: string;
  taskId: string;
  asgNId: string;
}

describe('in-place plan switch two-connection concurrency races (SPEC-S 2.0 S4)', () => {
  const h = new RequestHarness();
  const checklists = new DecisionChecklists();
  let dept: Department;
  let deptHead: Person;
  let holder: Client;
  let observer: Client;
  let holderPid = 0;
  let observerPid = 0;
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
    await checklists.load(h.ctx.sql, h.seed.organizationId);
    dept = await h.departmentWithUnit('P-D4-S4');
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });
    deptHead = await h.staff(dept, 'S4-HEAD', 'MANAGER');
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2025-01-01'::date WHERE employee_id = $1`, [
      deptHead.employeeId,
    ]);
    await h.ctx.sql.query(
      `INSERT INTO department_head_periods (id, organization_id, department_id, employee_id, valid_from)
       VALUES (gen_random_uuid(), $1, $2, $3, '2025-01-01'::date)`,
      [h.seed.organizationId, dept.id, deptHead.employeeId],
    );
    holder = new Client({ connectionString: h.ctx.database.url });
    observer = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    await observer.connect();
    holderPid = (await holder.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    observerPid = (await observer.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  }, 240000);

  afterEach(async () => {
    jest.restoreAllMocks();
    await holder?.query('ROLLBACK').catch(() => undefined);
    await observer?.query('ROLLBACK').catch(() => undefined);
  });

  afterAll(async () => {
    await holder?.end().catch(() => undefined);
    await observer?.end().catch(() => undefined);
    await h.stop();
  });

  const evidenceFor = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });

  async function makeRaceFixture(
    opts: {
      startDate?: string;
      endDate?: string;
      priceCollab?: string;
      priceFull?: string;
      lExpectedEnd?: string | null;
      reqAId?: string;
      reqBId?: string;
      asgLId?: string;
      openDay?: string;
    } = {},
  ): Promise<RaceFixture> {
    const openDay = opts.openDay ?? '2026-12-17';
    setDay(openDay);
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('FigmaS4'),
      kind: 'SAAS',
      vendorName: h.unique('FigmaS4V'),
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
            { planId: planCollab, monthlyUnitPrice: { amount: pC, currency: 'VND' }, quantity: 5 },
            { planId: planFull, monthlyUnitPrice: { amount: pF, currency: 'VND' }, quantity: 5 },
          ],
        })
        .expect(201),
    ).id;
    const holderEmp = await h.staff(dept, nextCode('D4R'));
    const account = `${nextCode('rfig').toLowerCase()}@acme.vn`;
    const asgLId = opts.asgLId ?? randomUUID();
    const reqAId = opts.reqAId ?? randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind, budget_year, amount_months,
        amount_minor, next_year_amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
       VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Collab', 7, '{"version":1}'::jsonb, $7,
        '2026-12-01T00:00:00Z', 'PRICED', 'RECURRING', 2026, 1, $8, $9, 'VND', $8, $8, 'MONTHLY')`,
      [
        reqAId,
        h.seed.organizationId,
        planCollab,
        holderEmp.employeeId,
        dept.id,
        dept.unitId,
        h.it1.appUserId,
        pC,
        (BigInt(pC) * 6n).toString(),
      ],
    );
    await h.ctx.sql.query(
      `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
      [reqAId, holderEmp.employeeId],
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
        holderEmp.employeeId,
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
      .set(h.as(holderEmp.account))
      .send({ planId: planFull, businessReason: 'Switch', switchFromAssignmentId: asgLId })
      .expect(201);
    let reqBId = h.dataOf<{ request: { id: string } }>(resB).request.id;
    if (opts.reqBId) {
      const targetId = opts.reqBId;
      await h.ctx.sql.query(
        `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
          business_reason, term_months, expected_end_date, term_until_year_end, policy, created_by_app_user_id, submitted_at,
          switch_from_assignment_id, pricing_status, price_kind, budget_year, amount_months, amount_minor, next_year_amount_minor,
          amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
         SELECT $1, organization_id, type, 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', plan_id, requester_employee_id, department_id, cost_center_id,
           business_reason, NULL, NULL, false, policy, created_by_app_user_id, '2026-12-20T00:00:00Z',
           switch_from_assignment_id, 'PRICED', 'RECURRING', 2026, 1, $3, $4, 'VND', $3, $3, 'MONTHLY'
           FROM access_requests WHERE id = $2`,
        [targetId, reqBId, pF, (BigInt(pF) * 12n).toString()],
      );
      await h.ctx.sql.query(
        `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
        [targetId, holderEmp.employeeId],
      );
      await h.ctx.sql.query(
        `INSERT INTO access_request_steps (id, kind, request_id, sequence, state, routing_row, sla_working_days, assignee_employee_id, assigned_at, decided_at)
         VALUES (gen_random_uuid(), 'NEED', $1, 1, 'APPROVED', 1, 2, $2, now(), now())`,
        [targetId, h.it1.employeeId],
      );
      await h.ctx.sql.query(`UPDATE access_requests SET state = 'REJECTED' WHERE id = $1`, [reqBId]);
      reqBId = targetId;
    } else {
      await h.ctx.sql.query(
        `UPDATE access_requests SET branch = 'PAID_IN_CATALOG', state = 'AWAITING_EXECUTION', term_months = NULL, expected_end_date = NULL,
          term_until_year_end = false, submitted_at = '2026-12-20T00:00:00Z', pricing_status = 'PRICED', price_kind = 'RECURRING',
          budget_year = 2026, amount_months = 1, amount_minor = $2, next_year_amount_minor = $3, amount_currency = 'VND',
          unit_price_minor = $2, monthly_price_minor = $2, billing_cycle = 'MONTHLY'
         WHERE id = $1`,
        [reqBId, pF, (BigInt(pF) * 12n).toString()],
      );
    }

    const openRes = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: reqBId, subscriptionId: subId })
      .expect(201);
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(openRes).task;
    return { planCollab, planFull, subId, holderEmp, reqAId, asgLId, reqBId, taskId, asgNId };
  }

  /** Runs two HTTP calls serialized behind a real row lock held by `holder` (`SPEC-S 2.0 §9.1`). */
  async function runOrderedRace(
    lockSql: string,
    lockParams: unknown[],
    sendFirst: () => Promise<request.Response>,
    sendSecond: () => Promise<request.Response>,
  ): Promise<[request.Response, request.Response]> {
    await holder.query('BEGIN');
    await holder.query(lockSql, lockParams);
    let p1: Promise<request.Response> | null = null;
    let p2: Promise<request.Response> | null = null;
    try {
      const deadline = Date.now() + 2500;
      p1 = sendFirst().then((r) => r);
      const w1 = await waitForLockShape(
        observer,
        [observerPid, holderPid],
        null,
        (w) => w.blockedBy.includes(holderPid),
        deadline,
        'first request waiting on holder',
      );
      p2 = sendSecond().then((r) => r);
      await waitForLockShape(
        observer,
        [observerPid, holderPid, w1.pid],
        null,
        (w) => w.blockedBy.includes(holderPid) || w.blockedBy.includes(w1.pid),
        deadline,
        'second request waiting on holder or first',
      );
      await holder.query('ROLLBACK');
      const [r1, r2] = await Promise.all([p1, p2]);
      return [r1, r2];
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await Promise.allSettled([p1, p2].filter((p): p is Promise<request.Response> => p !== null));
    }
  }

  async function seedGhostRec(assignmentId: string): Promise<string> {
    const runId = (
      await q1<{ id: string }>(
        `INSERT INTO ghost_seat_rule_runs (organization_id, rule_set, period_key, status, finished_at)
         VALUES ($1, 'G3_G4', 'seeded', 'COMPLETED', now())
         ON CONFLICT (organization_id, rule_set, period_key) DO UPDATE SET status = 'COMPLETED' RETURNING id`,
        [h.seed.organizationId],
      )
    ).id;
    const seat = await q1<{ employee_id: string; plan_id: string; application_id: string; subscription_id: string }>(
      `SELECT a.employee_id, a.plan_id, p.application_id, a.subscription_id
         FROM license_assignments a JOIN plans p ON p.id = a.plan_id WHERE a.id = $1`,
      [assignmentId],
    );
    const id = randomUUID();
    const [confidence, activityStatus] = seedUsageColumns('G3');
    const evidence = JSON.stringify(seedUsageEvidence('G3', seat.employee_id, seat.plan_id));
    await h.ctx.sql.query(
      `INSERT INTO ghost_seat_recommendations (id, organization_id, "group", state, tier, application_id, plan_id,
         subscription_id, assignment_id, seat_chain_id, employee_id, evidence, created_run_id, created_at,
         decider_department_id, routed_at, decision_due_on, return_count, confidence, activity_status)
       VALUES ($1, $2, 'G3', 'AWAITING_DECISION', 'ACTION', $3, $4, $5, $6, $6, $7, $10::jsonb,
         $8, now(), $9, now(), '2026-12-25'::date, 0, $11::"GhostSeatConfidence", $12::"GhostSeatActivityStatus")`,
      [
        id,
        h.seed.organizationId,
        seat.application_id,
        seat.plan_id,
        seat.subscription_id,
        assignmentId,
        seat.employee_id,
        runId,
        dept.id,
        evidence,
        confidence,
        activityStatus,
      ],
    );
    return id;
  }

  it('VD-17(a): complete vs RETURN on L behind subscription lock yields deterministic winner/loser in both orders', async () => {
    // Round 1: complete first -> 200, RETURN -> 409 NOT_OPEN
    const f1 = await makeRaceFixture();
    setDay('2026-12-20');
    const ev1 = await evidenceFor();
    const [r1Complete, r1Return] = await runOrderedRace(
      `SELECT 1 FROM subscriptions WHERE id = $1 FOR UPDATE`,
      [f1.subId],
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${f1.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev1] }),
      () =>
        request(h.server())
          .post('/api/v1/return-requests')
          .set(h.as(f1.holderEmp.account))
          .send({ assignmentId: f1.asgLId, reason: 'Return' }),
    );
    expect(r1Complete.status).toBe(200);
    expect(r1Return.status).toBe(409);
    expect(h.codeOf(r1Return)).toBe('RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE');
    expect((r1Return.body as { error: { details: { reason: string } } }).error.details.reason).toBe('NOT_OPEN');

    // Round 2: RETURN first -> 201, complete -> 409 SWITCH_SOURCE_BUSY REVOCATION_OPEN
    const f2 = await makeRaceFixture();
    setDay('2026-12-20');
    const ev2 = await evidenceFor();
    const [r2Return, r2Complete] = await runOrderedRace(
      `SELECT 1 FROM subscriptions WHERE id = $1 FOR UPDATE`,
      [f2.subId],
      () =>
        request(h.server())
          .post('/api/v1/return-requests')
          .set(h.as(f2.holderEmp.account))
          .send({ assignmentId: f2.asgLId, reason: 'Return' }),
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${f2.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev2] }),
    );
    expect(r2Return.status).toBe(201);
    expect(r2Complete.status).toBe(409);
    expect(h.codeOf(r2Complete)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');
    expect((r2Complete.body as { error: { details: { reason: string } } }).error.details.reason).toBe(
      'REVOCATION_OPEN',
    );
  });

  it('VD-17(b): complete vs requester withdrawal of RQ-B behind grant task lock yields deterministic outcome in both orders', async () => {
    // Round 1: withdraw first -> 409 WITHDRAWAL_AFTER_DECISION, complete -> 200
    const f1 = await makeRaceFixture();
    setDay('2026-12-20');
    const ev1 = await evidenceFor();
    const [r1Withdraw, r1Complete] = await runOrderedRace(
      `SELECT 1 FROM provisioning_tasks WHERE id = $1 FOR UPDATE`,
      [f1.taskId],
      () =>
        request(h.server())
          .post(`/api/v1/access-requests/${f1.reqBId}/withdraw`)
          .set(h.as(f1.holderEmp.account))
          .send({}),
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${f1.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev1] }),
    );
    expect(r1Withdraw.status).toBe(409);
    expect(h.codeOf(r1Withdraw)).toBe('ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION');
    expect(r1Complete.status).toBe(200);
    expect(
      await q(`SELECT grant_task_id FROM license_assignment_in_place_switches WHERE grant_task_id = $1`, [f1.taskId]),
    ).toHaveLength(1);

    // Round 2: complete first -> 200, withdraw -> 409 GRANT_COMPLETED
    const f2 = await makeRaceFixture();
    setDay('2026-12-20');
    const ev2 = await evidenceFor();
    const [r2Complete, r2Withdraw] = await runOrderedRace(
      `SELECT 1 FROM provisioning_tasks WHERE id = $1 FOR UPDATE`,
      [f2.taskId],
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${f2.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev2] }),
      () =>
        request(h.server())
          .post(`/api/v1/access-requests/${f2.reqBId}/withdraw`)
          .set(h.as(f2.holderEmp.account))
          .send({}),
    );
    expect(r2Complete.status).toBe(200);
    expect(r2Withdraw.status).toBe(409);
    expect(h.codeOf(r2Withdraw)).toBe('ACCESS_REQUEST.GRANT_COMPLETED');
    expect(
      await q(`SELECT grant_task_id FROM license_assignment_in_place_switches WHERE grant_task_id = $1`, [f2.taskId]),
    ).toHaveLength(1);
  });

  it('VD-17(c): complete vs ghost-seat reclaim batch (A < L) never deadlocks across rounds 1, 2 (MUT-14), and 3', async () => {
    const setupBatch = async (withReturnOnL: boolean) => {
      const [idA, idL] = [randomUUID(), randomUUID()].sort();
      const f = await makeRaceFixture({ asgLId: idL });
      expect(
        compareSeatLockOrder(
          { subscriptionId: f.subId, assignmentId: idA },
          { subscriptionId: f.subId, assignmentId: idL },
        ),
      ).toBeLessThan(0);
      const empA = await h.staff(dept, nextCode('GSA'));
      const accA = `${nextCode('gsa').toLowerCase()}@acme.vn`;
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), '2026-12-01', 'ACTUAL', '2026-12-01', $7)`,
        [idA, h.seed.organizationId, f.planCollab, f.subId, empA.employeeId, accA, h.it1.appUserId],
      );
      if (withReturnOnL) {
        await request(h.server())
          .post('/api/v1/return-requests')
          .set(h.as(f.holderEmp.account))
          .send({ assignmentId: f.asgLId, reason: 'Return' })
          .expect(201);
      }
      const recA = await seedGhostRec(idA);
      const recL = await seedGhostRec(f.asgLId);
      const batchBody = checklists.withYes('5.4', {
        items: [{ recommendationId: recA }, { recommendationId: recL }],
        choice: 'RECLAIM',
        reason: 'Unused seats',
      });
      return { f, idA, batchBody };
    };

    // Round 1: batch first, no prior REVOKE(L) -> batch 201, complete 409 SWITCH_SOURCE_BUSY REVOCATION_OPEN
    const r1 = await setupBatch(false);
    setDay('2026-12-20');
    const ev1 = await evidenceFor();
    const [b1, c1] = await runOrderedRace(
      `SELECT 1 FROM subscriptions WHERE id = $1 FOR UPDATE`,
      [r1.f.subId],
      () => request(h.server()).post('/api/v1/ghost-seat-decisions').set(h.as(deptHead.account)).send(r1.batchBody),
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${r1.f.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev1] }),
    );
    expect(b1.status).toBe(201);
    expect(c1.status).toBe(409);
    expect(h.codeOf(c1)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [r1.idA]),
    ).toHaveLength(1);
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [r1.f.asgLId]),
    ).toHaveLength(1);

    // Round 2 (MUT-14): L already has QUEUED RETURN revocation -> batch first, then complete -> no deadlock, batch 201, complete 409 BUSY
    const r2 = await setupBatch(true);
    setDay('2026-12-20');
    const ev2 = await evidenceFor();
    const [b2, c2] = await runOrderedRace(
      `SELECT 1 FROM subscriptions WHERE id = $1 FOR UPDATE`,
      [r2.f.subId],
      () => request(h.server()).post('/api/v1/ghost-seat-decisions').set(h.as(deptHead.account)).send(r2.batchBody),
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${r2.f.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev2] }),
    );
    expect(b2.status).toBe(201);
    expect(c2.status).toBe(409);
    expect(h.codeOf(c2)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');

    // Round 3: complete first -> complete 200, batch 409 GHOST_SEAT.SEAT_NOT_REVOCABLE and rolled back (no REVOKE on A)
    const r3 = await setupBatch(false);
    setDay('2026-12-20');
    const ev3 = await evidenceFor();
    const [c3, b3] = await runOrderedRace(
      `SELECT 1 FROM subscriptions WHERE id = $1 FOR UPDATE`,
      [r3.f.subId],
      () =>
        request(h.server())
          .post(`/api/v1/provisioning-tasks/${r3.f.taskId}/seat-completion`)
          .set(h.as(h.it1))
          .send({ evidence: 'Done', evidenceDocumentIds: [ev3] }),
      () => request(h.server()).post('/api/v1/ghost-seat-decisions').set(h.as(deptHead.account)).send(r3.batchBody),
    );
    expect(c3.status).toBe(200);
    expect(b3.status).toBe(409);
    expect(h.codeOf(b3)).toBe('GHOST_SEAT.SEAT_NOT_REVOCABLE');
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [r3.idA]),
    ).toHaveLength(0);
  });

  it('VD-30(c): complete waits at tier 4 behind year-start batch holding RQ-A and releases 1820000 leaving 40000 (MUT-19)', async () => {
    const reqBId = 'fffffffe-0000-4000-8000-000000000001';
    const reqAId = 'ffffffff-0000-4000-8000-000000000002';
    const f = await makeRaceFixture({
      startDate: '2026-07-01',
      endDate: '2027-06-30',
      priceCollab: '310000',
      priceFull: '620000',
      lExpectedEnd: '2027-06-30',
      reqAId,
      reqBId,
      openDay: '2026-12-30',
    });
    expect(f.reqBId < f.reqAId).toBe(true);
    const extraAboveB = await q<{ id: string }>(
      `SELECT id FROM access_requests WHERE organization_id = $1 AND id > $2::uuid AND id <> $3::uuid AND branch = 'PAID_IN_CATALOG' AND state IN ('AWAITING_EXECUTION', 'EXECUTING', 'COMPLETED')`,
      [h.seed.organizationId, f.reqBId, f.reqAId],
    );
    expect(extraAboveB).toEqual([]);

    setDay('2027-01-05');
    const ev = await evidenceFor();

    let reachedResolve!: (items: { requestId: string }[]) => void;
    const reachedBarrier = new Promise<{ requestId: string }[]>((res) => {
      reachedResolve = res;
    });
    let releaseBarrier!: () => void;
    const barrierGate = new Promise<void>((res) => {
      releaseBarrier = res;
    });

    const budgetsApi = h.ctx.app.get(BudgetsApi, { strict: false });
    const origHoldYearStart = budgetsApi.holdYearStart.bind(budgetsApi);
    jest.spyOn(budgetsApi, 'holdYearStart').mockImplementation(async (tx, input) => {
      reachedResolve(input.items.map((i) => ({ requestId: i.requestId })));
      await barrierGate;
      return origHoldYearStart(tx, input);
    });

    let batchPid = 0;
    let completePromise: Promise<request.Response> | null = null;
    const runner = h.ctx.app.get(TransactionRunner, { strict: false });
    const batchSvc = h.ctx.app.get(YearStartCommitmentsBatchService, { strict: false });
    const batchPromise = runner.run(async (tx) => {
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      batchPid = pid;
      return batchSvc.commitBatch(
        tx,
        {
          organizationId: h.seed.organizationId,
          year: 2027,
          now: new Date('2027-01-05T01:00:00Z'),
          today: '2027-01-05',
        },
        f.reqBId,
      );
    });

    let completeRes: request.Response;
    let barrierTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      const barrierOutcome = await Promise.race([
        reachedBarrier.then((items) => ({ kind: 'barrier' as const, items })),
        batchPromise.then(() => ({ kind: 'batch_ended_early' as const })),
        new Promise<{ kind: 'timeout' }>((res) => {
          barrierTimer = setTimeout(() => res({ kind: 'timeout' }), 2000);
        }),
      ]);
      clearTimeout(barrierTimer);
      expect(barrierOutcome.kind).toBe('barrier');
      if (barrierOutcome.kind !== 'barrier') throw new Error('Batch did not reach holdYearStart barrier');
      expect(barrierOutcome.items.some((i) => i.requestId === f.reqAId)).toBe(true);
      expect(barrierOutcome.items.some((i) => i.requestId === f.reqBId)).toBe(false);

      // Verify NOWAIT locks on observer: RQ-A locked (55P03), RQ-B unlocked
      await observer.query('BEGIN');
      await expect(
        observer.query(`SELECT 1 FROM access_requests WHERE id = $1 FOR UPDATE NOWAIT`, [f.reqAId]),
      ).rejects.toMatchObject({ code: '55P03' });
      await observer.query('ROLLBACK');
      await observer.query('BEGIN');
      await expect(
        observer.query(`SELECT 1 FROM access_requests WHERE id = $1 FOR UPDATE NOWAIT`, [f.reqBId]),
      ).resolves.toBeDefined();
      await observer.query('ROLLBACK');

      const sendDeadline = Date.now() + 2000;
      completePromise = request(h.server())
        .post(`/api/v1/provisioning-tasks/${f.taskId}/seat-completion`)
        .set(h.as(h.it1))
        .send({ evidence: 'Done', evidenceDocumentIds: [ev] })
        .then((r) => r);

      await Promise.race([
        waitForLockShape(
          observer,
          [observerPid, batchPid],
          null,
          (w) => w.blockedBy.includes(batchPid),
          sendDeadline,
          'complete waiting on batchPid',
        ).catch(() => undefined),
        completePromise,
      ]);
      releaseBarrier();
      await batchPromise;
      completeRes = await completePromise;
    } finally {
      releaseBarrier();
      await observer.query('ROLLBACK').catch(() => undefined);
      await Promise.allSettled([batchPromise, ...(completePromise ? [completePromise] : [])]);
    }

    // Assert 200 first, then balance 40000, held 1860000, REVOKED 1820000 (SPEC §9.2 step 5)
    expect(completeRes.status).toBe(200);
    const commA = await q1<{ amount_minor: string; remaining: string }>(
      `SELECT c.amount_minor::text, (c.amount_minor - COALESCE((SELECT SUM(r.amount_minor) FROM budget_commitment_releases r WHERE r.commitment_id = c.id), 0))::text AS remaining
         FROM budget_commitments c WHERE c.request_id = $1 AND c.year = 2027`,
      [f.reqAId],
    );
    expect(commA.remaining).toBe('40000');
    expect(commA.amount_minor).toBe('1860000');
    expect(
      await q<{ reason: string; reason_text: string; amount_minor: string }>(
        `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2027`,
        [f.reqAId],
      ),
    ).toEqual([{ reason: 'REVOKED', reason_text: `planSwitchInPlace:${f.taskId}`, amount_minor: '1820000' }]);
  });
});
