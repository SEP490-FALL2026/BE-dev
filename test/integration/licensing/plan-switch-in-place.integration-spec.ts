import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { LicensingSeatMonthApi } from '../../../src/modules/licensing/public/licensing-seat-month.api';
import { SeatReleaseService } from '../../../src/modules/requests/grant/seat-release.service';
import { subscriptionFixtureBody, declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { pretendBusinessToday } from '../../support/pretend-today';
import { Department, Person, RequestHarness } from '../../support/request-harness';

interface SubFixture {
  appId: string;
  planCollab: string;
  planFull: string;
  planThird: string;
  subId: string;
  lineCollabId: string;
  lineFullId: string;
  lineThirdId: string;
  holder: Person;
  reqAId: string;
  asgLId: string;
  reqBId: string;
}

describe('in-place plan switch within the same subscription (SPEC-S 2.0)', () => {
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
  const errDetails = <T = Record<string, unknown>>(res: request.Response) =>
    (res.body as { error: { details: T } }).error.details;

  beforeAll(async () => {
    await h.start();
    dept = await h.departmentWithUnit('P-D4-S2');
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });
  }, 240000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const evidenceFor = (
    purpose: 'PROVISIONING_EVIDENCE' | 'ROLE_RIGHT_EVIDENCE' | 'CANCELLATION_EVIDENCE',
    appUserId = h.it1.appUserId,
  ) => insertPendingEvidence(h.ctx.sql, { organizationId: h.seed.organizationId, appUserId, purpose });

  async function seedCommitment(
    requestId: string,
    year: number,
    monthlyMinor: bigint,
    months: number[] = [12],
  ): Promise<string> {
    const id = randomUUID();
    const total = (monthlyMinor * BigInt(months.length)).toString();
    await h.ctx.sql.query(
      `INSERT INTO budget_commitments (id, organization_id, cost_center_id, year, request_id, amount_minor, currency, state, unattached_reason, seat_monthly_minor)
       VALUES ($1, $2, $3, $4, $5, $6, 'VND', 'HELD', 'NO_BUDGET', $7)`,
      [id, h.seed.organizationId, dept.unitId, year, requestId, total, monthlyMinor.toString()],
    );
    for (const m of months) {
      await h.ctx.sql.query(
        `INSERT INTO budget_commitment_months (commitment_id, month, seat_count, share_minor) VALUES ($1, $2::date, 1, $3)`,
        [id, `${year}-${String(m).padStart(2, '0')}-01`, monthlyMinor.toString()],
      );
    }
    return id;
  }

  async function insertSwitchRequest(
    holder: Person,
    planId: string,
    switchFromAssignmentId: string,
    monthlyMinor = 310000n,
    expectedEndDate: string | null = null,
  ): Promise<string> {
    const res = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(holder.account))
      .send({ planId, businessReason: 'Switch plan', termMonths: 1, switchFromAssignmentId })
      .expect(201);
    const id = h.dataOf<{ request: { id: string } }>(res).request.id;
    await h.ctx.sql.query(
      `UPDATE access_requests SET state = 'AWAITING_EXECUTION', pricing_status = 'PRICED', price_kind = 'RECURRING', budget_year = 2026,
        expected_end_date = $3::date, amount_months = 1, amount_minor = $2, amount_currency = 'VND', unit_price_minor = $2, monthly_price_minor = $2, billing_cycle = 'MONTHLY'
       WHERE id = $1`,
      [id, monthlyMinor.toString(), expectedEndDate],
    );
    return id;
  }

  async function makeFixture(
    opts: {
      seatsCollab?: number;
      seatsFull?: number;
      priceCollab?: string;
      priceFull?: string;
      lGrantedOn?: string;
      lAccount?: string;
      holder?: Person;
      lRoleRight?: boolean;
      seatCounting?: 'FIXED' | 'MEMBERS';
      withCommitments?: boolean;
      lExpectedEnd?: string | null;
      bExpectedEnd?: string | null;
      noticeDeadline?: string;
      twoLinesOnly?: boolean;
    } = {},
  ): Promise<SubFixture> {
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('Figma'),
      kind: 'SAAS',
      vendorName: h.unique('FigmaVendor'),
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
    const [planCollab, planFull, planThird] = [
      await mkPlan('Org-Collab'),
      await mkPlan('Org-Full'),
      await mkPlan('Org-Dev'),
    ];
    const pC = opts.priceCollab ?? '310000';
    const pF = opts.priceFull ?? '310000';
    const subBody =
      opts.seatCounting === 'MEMBERS'
        ? {
            kind: 'TERM',
            billingCycle: 'MONTHLY',
            commitmentTermMonths: 1,
            seatCounting: 'MEMBERS',
            renewalDate: '2026-02-01',
            startDate: '2026-01-01',
            endDate: '2026-12-31',
            lines: [
              {
                planId: planCollab,
                monthlyUnitPrice: { amount: pC, currency: 'VND' },
                quantity: opts.seatsCollab ?? 2,
              },
              { planId: planFull, monthlyUnitPrice: { amount: pF, currency: 'VND' }, quantity: opts.seatsFull ?? 2 },
            ],
          }
        : {
            kind: 'TERM',
            billingCycle: 'ANNUAL',
            commitmentTermMonths: 12,
            startDate: '2026-01-01',
            endDate: '2026-12-31',
            ...(opts.noticeDeadline ? { noticeDeadline: opts.noticeDeadline } : {}),
            lines: [
              {
                planId: planCollab,
                monthlyUnitPrice: { amount: pC, currency: 'VND' },
                quantity: opts.seatsCollab ?? 2,
              },
              { planId: planFull, monthlyUnitPrice: { amount: pF, currency: 'VND' }, quantity: opts.seatsFull ?? 1 },
              ...(opts.twoLinesOnly
                ? []
                : [{ planId: planThird, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 }]),
            ],
          };
    const subId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send(subscriptionFixtureBody(subBody))
        .expect(201),
    ).id;
    const lines = await q<{ id: string; plan_id: string }>(
      `SELECT id, plan_id FROM subscription_lines WHERE subscription_id = $1`,
      [subId],
    );
    const lineCollabId = lines.find((l) => l.plan_id === planCollab)!.id;
    const lineFullId = lines.find((l) => l.plan_id === planFull)!.id;
    const lineThirdId = lines.find((l) => l.plan_id === planThird)?.id ?? '';

    const holder = opts.holder ?? (await h.staff(dept, nextCode('D4E')));
    const account = opts.lAccount ?? `${nextCode('efig').toLowerCase()}@acme.vn`;
    const lGrantedOn = opts.lGrantedOn ?? '2026-12-01';
    const asgLId = randomUUID();
    const reqAId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, pricing_status, price_kind, budget_year, amount_months, amount_minor,
        amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
       VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Collab seat', 1, '{"version":1}'::jsonb, $7, 'PRICED', 'RECURRING',
        2026, 1, $8, 'VND', $8, $8, 'MONTHLY')`,
      [reqAId, h.seed.organizationId, planCollab, holder.employeeId, dept.id, dept.unitId, h.it1.appUserId, pC],
    );
    await h.ctx.sql.query(
      `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
      [reqAId, holder.employeeId],
    );

    if (opts.lRoleRight) {
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, granted_on, expected_end_date, role_right, role_right_origin_id, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'ROLE_RIGHT', $3, $4, $5, $6, lower($6), $7::date, 'ACTUAL', $7::date, $8::date, true, $1, $9)`,
        [
          asgLId,
          h.seed.organizationId,
          planCollab,
          subId,
          holder.employeeId,
          account,
          lGrantedOn,
          opts.lExpectedEnd ?? null,
          h.it1.appUserId,
        ],
      );
    } else {
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, granted_on, expected_end_date, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), $7::date, 'ACTUAL', $7::date, $8::date, $9)`,
        [
          asgLId,
          h.seed.organizationId,
          planCollab,
          subId,
          holder.employeeId,
          account,
          lGrantedOn,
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
    }

    const reqBId = await insertSwitchRequest(holder, planFull, asgLId, BigInt(pF), opts.bExpectedEnd ?? null);
    if (opts.withCommitments) {
      await seedCommitment(reqAId, 2026, BigInt(pC), [12]);
      await seedCommitment(reqBId, 2026, BigInt(pF), [12]);
    }
    return {
      appId,
      planCollab,
      planFull,
      planThird,
      subId,
      lineCollabId,
      lineFullId,
      lineThirdId,
      holder,
      reqAId,
      asgLId,
      reqBId,
    };
  }

  const openGrant = (reqId: string, subId: string, extra: Record<string, unknown> = {}, caller = h.it1) =>
    request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(caller))
      .send({ requestId: reqId, subscriptionId: subId, ...extra });

  async function completeGrant(taskId: string, expectedStatus: number, caller = h.it1) {
    const docId = await evidenceFor('PROVISIONING_EVIDENCE', caller.appUserId);
    return request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/complete`)
      .set(h.as(caller))
      .send({ evidence: 'Done', evidenceDocumentIds: [docId] })
      .expect(expectedStatus);
  }

  async function freeSeatsOfLine(subId: string, lineId: string): Promise<number> {
    const res = await request(h.server()).get(`/api/v1/subscriptions/${subId}`).set(h.as(h.it1)).expect(200);
    return h.dataOf<{ lines: { id: string; freeToday: number }[] }>(res).lines.find((l) => l.id === lineId)!.freeToday;
  }

  async function openReturnOn(asgId: string, holder: Person): Promise<string> {
    await request(h.server())
      .post('/api/v1/return-requests')
      .set(h.as(holder.account))
      .send({ assignmentId: asgId, reason: 'Return old seat' })
      .expect(201);
    return (
      await q1<{ id: string }>(
        `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' AND status NOT IN ('CLOSED_FAILED', 'CANCELLED') ORDER BY id ASC LIMIT 1`,
        [asgId],
      )
    ).id;
  }

  async function completeRevocation(taskId: string) {
    const docId = await evidenceFor('PROVISIONING_EVIDENCE');
    await request(h.server()).post(`/api/v1/provisioning-tasks/${taskId}/claim`).set(h.as(h.it1)).expect(200);
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/revocation-completion`)
      .set(h.as(h.it1))
      .send({ completion: 'ACCOUNT_REMOVED', evidence: 'Removed', evidenceDocumentIds: [docId] })
      .expect(200);
  }

  async function insertDraftNextSub(planId: string, renewedFromId?: string): Promise<string> {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO subscriptions (id, organization_id, plan_id, kind, status, start_date, end_date, purchased_quantity, renewed_from_id)
       VALUES ($1, $2, $3, 'TERM', 'DRAFT', '2027-01-01', '2027-12-31', 5, $4)`,
      [id, h.seed.organizationId, planId, renewedFromId ?? null],
    );
    return id;
  }

  async function insertCarry(planId: string, subId: string, empId: string, predId: string) {
    const acc = `${nextCode('carry').toLowerCase()}@acme.vn`;
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
        normalized_account_identifier, valid_from, valid_from_basis, predecessor_id, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, 'PERSONAL', 'RENEWAL_CARRY', $2, $3, $4, $5, lower($5), '2027-01-01', 'ACTUAL', $6, $7)`,
      [h.seed.organizationId, planId, subId, empId, acc, predId, h.it1.appUserId],
    );
  }

  it('VD-1 & VD-2: opens in-place switch reserving target seat without touching L, then completes at 20/12 ending L and setting IN_PLACE', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ seatsCollab: 2, seatsFull: 1 });
    const [freeFullBefore, freeCollabBefore] = [
      await freeSeatsOfLine(f.subId, f.lineFullId),
      await freeSeatsOfLine(f.subId, f.lineCollabId),
    ];

    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;
    const rowN = await q1<{
      plan_id: string;
      valid_from: string;
      granted_on: string | null;
      switch_source_assignment_id: string | null;
      account_identifier: string;
    }>(
      `SELECT plan_id, valid_from::text, granted_on::text, switch_source_assignment_id, account_identifier FROM license_assignments WHERE id = $1`,
      [asgNId],
    );
    const rowL = await q1<{ valid_until: string | null; account_identifier: string }>(
      `SELECT valid_until::text, account_identifier FROM license_assignments WHERE id = $1`,
      [f.asgLId],
    );
    expect(rowN).toMatchObject({
      plan_id: f.planFull,
      valid_from: '2026-12-17',
      granted_on: null,
      switch_source_assignment_id: f.asgLId,
      account_identifier: rowL.account_identifier,
    });
    expect(rowL.valid_until).toBeNull();
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(freeFullBefore - 1);
    expect(await freeSeatsOfLine(f.subId, f.lineCollabId)).toBe(freeCollabBefore);

    const listRes = await request(h.server())
      .get('/api/v1/license-assignments')
      .query({ subscriptionId: f.subId })
      .set(h.as(h.it1))
      .expect(200);
    const wireN = h.dataOf<{ items: Record<string, unknown>[] }>(listRes).items.find((i) => i.id === asgNId)!;
    expect(wireN.grantedOn).toBeNull();
    expect('switchSourceAssignmentId' in wireN).toBe(false);

    const my1 = h
      .dataOf<{ items: { assignmentId: string; grantedOn: string | null }[] }>(
        await request(h.server()).get('/api/v1/me/software-rights').set(h.as(f.holder.account)).expect(200),
      )
      .items.find((i) => i.assignmentId === asgNId)!;
    expect(my1.grantedOn).toBeNull();

    setDay('2026-12-20');
    await completeGrant(taskId, 200);
    expect(
      (
        await q1<{ valid_until: string | null }>(`SELECT valid_until::text FROM license_assignments WHERE id = $1`, [
          f.asgLId,
        ])
      ).valid_until,
    ).toBe('2026-12-20');
    expect(
      (
        await q1<{ granted_on: string | null }>(`SELECT granted_on::text FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).granted_on,
    ).toBe('2026-12-20');
    expect(await freeSeatsOfLine(f.subId, f.lineCollabId)).toBe(freeCollabBefore + 1);
    expect(
      await q(`SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`, [f.asgLId]),
    ).toHaveLength(0);

    const endAudit = await q1<{ after: Record<string, unknown> }>(
      `SELECT after FROM audit_events WHERE action = 'LICENSE_ASSIGNMENT.ENDED' AND resource_id = $1 ORDER BY occurred_at DESC LIMIT 1`,
      [f.asgLId],
    );
    expect((endAudit.after.inPlaceSwitch as { grantTaskId: string }).grantTaskId).toBe(taskId);
    expect('revocationTaskId' in endAudit.after).toBe(false);

    const reqGet = await request(h.server()).get(`/api/v1/access-requests/${f.reqBId}`).set(h.as(h.it1)).expect(200);
    expect(h.dataOf<{ request: { planSwitch: { outcome: string } } }>(reqGet).request.planSwitch.outcome).toBe(
      'IN_PLACE',
    );
    const my2 = h
      .dataOf<{ items: { assignmentId: string; grantedOn: string | null }[] }>(
        await request(h.server()).get('/api/v1/me/software-rights').set(h.as(f.holder.account)).expect(200),
      )
      .items.find((i) => i.assignmentId === asgNId)!;
    expect(my2.grantedOn).toBe('2026-12-20');
  });

  it('VD-3: opens with purchase {} when target line has 0 free seats, recording one TOP_UP while keeping L open', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ seatsFull: 1 });
    const other = await h.staff(dept, nextCode('FILL'));
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier, normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4, 'fill@acme.vn', 'fill@acme.vn', '2026-12-01', 'ACTUAL', '2026-12-01', $5)`,
      [h.seed.organizationId, f.planFull, f.subId, other.employeeId, h.it1.appUserId],
    );
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(0);

    await openGrant(f.reqBId, f.subId, { purchase: {} }).expect(201);
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(0);
    expect(
      await q(`SELECT id FROM seat_purchases WHERE subscription_line_id = $1 AND kind = 'TOP_UP'`, [f.lineFullId]),
    ).toHaveLength(1);
    expect(
      (
        await q1<{ valid_until: string | null }>(`SELECT valid_until FROM license_assignments WHERE id = $1`, [
          f.asgLId,
        ])
      ).valid_until,
    ).toBeNull();
  });

  it('VD-4: refuses opening when L already has a live RETURN revocation with 409 SWITCH_SOURCE_BUSY REVOCATION_OPEN', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const revTaskId = await openReturnOn(f.asgLId, f.holder);
    const res = await openGrant(f.reqBId, f.subId).expect(409);
    expect(h.codeOf(res)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');
    expect(errDetails(res)).toEqual({
      sourceAssignmentId: f.asgLId,
      reason: 'REVOCATION_OPEN',
      revocationTaskId: revTaskId,
    });
  });

  it('VD-5(a)-(d): refuses opening with SWITCH_SAME_SUBSCRIPTION and exact reason for SOURCE_NOT_STARTED, ROLE_RIGHT, MEMBERS_COUNTING, ACCOUNT_DIFFERS', async () => {
    setDay('2026-12-17');
    const fa = await makeFixture({ lGrantedOn: '2026-12-17' });
    const resA = await openGrant(fa.reqBId, fa.subId).expect(409);
    expect(h.codeOf(resA)).toBe('PROVISIONING.SWITCH_SAME_SUBSCRIPTION');
    expect(errDetails<{ reason: string }>(resA).reason).toBe('SOURCE_NOT_STARTED');

    const fb = await makeFixture({ lRoleRight: true });
    expect(errDetails<{ reason: string }>(await openGrant(fb.reqBId, fb.subId).expect(409)).reason).toBe('ROLE_RIGHT');

    const fc = await makeFixture({ seatCounting: 'MEMBERS' });
    expect(errDetails<{ reason: string }>(await openGrant(fc.reqBId, fc.subId).expect(409)).reason).toBe(
      'MEMBERS_COUNTING',
    );

    const fd = await makeFixture({ lAccount: 'orig@acme.vn' });
    expect(
      errDetails<{ reason: string }>(
        await openGrant(fd.reqBId, fd.subId, { accountIdentifier: 'other@acme.vn' }).expect(409),
      ).reason,
    ).toBe('ACCOUNT_DIFFERS');
    expect(
      errDetails<{ reason: string }>(await openGrant(fd.reqBId, fd.subId, { accountIdentifier: '' }).expect(409))
        .reason,
    ).toBe('ACCOUNT_DIFFERS');
  });

  async function expectUnchanged(asgLId: string, asgNId: string, taskId: string, lValidUntil: string | null = null) {
    const [l, n, t] = await Promise.all([
      q1<{ valid_until: string | null }>(`SELECT valid_until::text FROM license_assignments WHERE id = $1`, [asgLId]),
      q1<{ granted_on: string | null }>(`SELECT granted_on::text FROM license_assignments WHERE id = $1`, [asgNId]),
      q1<{ status: string }>(`SELECT status::text FROM provisioning_tasks WHERE id = $1`, [taskId]),
    ]);
    expect([l.valid_until, n.granted_on, t.status]).toEqual([lValidUntil, null, 'IN_PROGRESS']);
  }

  it('VD-6 & VD-7: refuses completion while RETURN on L is open (409 BUSY), and completes as case (ii) NOTHING_TO_REVOKE once RETURN finished', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ withCommitments: true });
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;

    setDay('2026-12-18');
    const revTaskId = await openReturnOn(f.asgLId, f.holder);
    const res6 = await completeGrant(taskId, 409);
    expect(h.codeOf(res6)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');
    expect(errDetails<{ reason: string }>(res6).reason).toBe('REVOCATION_OPEN');
    await expectUnchanged(f.asgLId, asgNId, taskId);

    await completeRevocation(revTaskId);
    setDay('2026-12-19');
    await completeGrant(taskId, 200);

    const reqGet = await request(h.server()).get(`/api/v1/access-requests/${f.reqBId}`).set(h.as(h.it1)).expect(200);
    expect(h.dataOf<{ request: { planSwitch: { outcome: string } } }>(reqGet).request.planSwitch.outcome).toBe(
      'NOTHING_TO_REVOKE',
    );
    const releases = await q<{ reason_text: string }>(
      `SELECT r.reason_text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1`,
      [f.reqAId],
    );
    expect(releases.some((r) => r.reason_text.startsWith('revocationTask:'))).toBe(true);
    expect(releases.some((r) => r.reason_text.startsWith('planSwitchInPlace:'))).toBe(false);
  });

  it('VD-8: report-failure then close-failed voids N and frees target seat without touching L', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ seatsFull: 1 });
    const freeBefore = await freeSeatsOfLine(f.subId, f.lineFullId);
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;

    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/report-failure`)
      .set(h.as(h.it1))
      .send({ reason: 'Vendor error' })
      .expect(200);
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/close-failed`)
      .set(h.as(h.it1))
      .send({ reason: 'Give up' })
      .expect(200);

    const rowN = await q1<{ failed_at: string | null; valid_from: string; valid_until: string }>(
      `SELECT failed_at, valid_from::text, valid_until::text FROM license_assignments WHERE id = $1`,
      [asgNId],
    );
    expect(rowN.failed_at).not.toBeNull();
    expect(rowN.valid_until).toBe(rowN.valid_from);
    expect(await freeSeatsOfLine(f.subId, f.lineFullId)).toBe(freeBefore);
  });

  it('VD-10 & VD-11: seat-month splits 19d L + 12d N without overlap, releases 120000 VND on RQ-A once, and is idempotent', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ priceCollab: '310000', priceFull: '620000', withCommitments: true });
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;

    setDay('2026-12-20');
    await completeGrant(taskId, 200);

    setDay('2027-01-02');
    const seats = await h.ctx.app.get(LicensingSeatMonthApi).getSeatsOfMonth('2026-12-01', undefined, f.subId);
    expect(seats.find((s) => s.assignmentId === f.asgLId)).toMatchObject({
      heldFrom: '2026-12-01',
      heldUntil: '2026-12-20',
      planId: f.planCollab,
    });
    expect(seats.find((s) => s.assignmentId === asgNId)).toMatchObject({
      heldFrom: '2026-12-20',
      heldUntil: null,
      planId: f.planFull,
    });

    const relA = await q<{ reason: string; reason_text: string; amount_minor: string }>(
      `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1`,
      [f.reqAId],
    );
    expect(relA).toEqual([{ reason: 'REVOKED', reason_text: `planSwitchInPlace:${taskId}`, amount_minor: '120000' }]);
    expect(
      await q(
        `SELECT r.id FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND r.reason = 'REVOKED'`,
        [f.reqBId],
      ),
    ).toHaveLength(0);

    await h.ctx.app.get(TransactionRunner).run((tx) =>
      h.ctx.app.get(SeatReleaseService).afterInPlaceSwitch(
        tx,
        {
          grantTaskId: taskId,
          endedOn: '2026-12-20',
          source: {
            assignmentId: f.asgLId,
            grantRequestId: f.reqAId,
            chainAssignmentIds: [f.asgLId],
            grantedStartDate: '2026-12-01',
            grantedEndDate: null,
            personalCommitmentMonths: null,
          },
        },
        new Date('2026-12-20T00:00:00Z'),
      ),
    );
    expect(
      await q(
        `SELECT r.id FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1`,
        [f.reqAId],
      ),
    ).toHaveLength(1);
  });

  it('VD-12: cross-period switch keeps existing behavior (null switch_source_assignment_id and REVOKE PLAN_SWITCH)', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const vendor = await h.vendorOf(f.planFull);
    const wsId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name) VALUES ($1, $2, $3, $4, lower($4))`,
      [wsId, h.seed.organizationId, vendor.id, nextCode('WSOther')],
    );
    const otherSubId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send({
          billingCycle: 'MONTHLY',
          commitmentTermMonths: 1,
          workspaceId: wsId,
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          lines: [{ planId: f.planFull, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 }],
        })
        .expect(201),
    ).id;

    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, otherSubId).expect(201),
    ).task;
    expect(
      (
        await q1<{ switch_source_assignment_id: string | null }>(
          `SELECT switch_source_assignment_id FROM license_assignments WHERE id = $1`,
          [asgNId],
        )
      ).switch_source_assignment_id,
    ).toBeNull();

    await completeGrant(taskId, 200);
    const revs = await q<{ revocation_source: string }>(
      `SELECT revocation_source::text FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [f.asgLId],
    );
    expect(revs).toEqual([{ revocation_source: 'PLAN_SWITCH' }]);
  });

  it('VD-13 & VD-14(a)-(d): handles SOURCE_ON_OTHER_PERIOD, NEXT_PERIOD_RECORDED (open & complete), ENDS_LATER, and CARRIED', async () => {
    setDay('2026-12-17');
    const f13 = await makeFixture();
    await insertCarry(f13.planCollab, await insertDraftNextSub(f13.planCollab), f13.holder.employeeId, f13.asgLId);
    expect(errDetails<{ reason: string }>(await openGrant(f13.reqBId, f13.subId).expect(409)).reason).toBe(
      'SOURCE_ON_OTHER_PERIOD',
    );

    const f14a = await makeFixture();
    await insertDraftNextSub(f14a.planCollab, f14a.subId);
    expect(errDetails<{ reason: string }>(await openGrant(f14a.reqBId, f14a.subId).expect(409)).reason).toBe(
      'NEXT_PERIOD_RECORDED',
    );

    const f14b = await makeFixture({
      seatsCollab: 2,
      seatsFull: 2,
      lExpectedEnd: '2026-12-31',
      bExpectedEnd: '2026-12-31',
      noticeDeadline: '2026-12-25',
      twoLinesOnly: true,
    });
    const [empF, empG] = [await h.staff(dept, nextCode('VD14F')), await h.staff(dept, nextCode('VD14G'))];
    const [asgPId, asgQId] = [randomUUID(), randomUUID()];
    for (const [id, planId, empId, acc] of [
      [asgPId, f14b.planCollab, empF.employeeId, `${nextCode('p14').toLowerCase()}@acme.vn`],
      [asgQId, f14b.planFull, empG.employeeId, `${nextCode('q14').toLowerCase()}@acme.vn`],
    ] as const) {
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, granted_on, expected_end_date, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), '2026-12-01', 'ACTUAL', '2026-12-01', NULL, $7)`,
        [id, h.seed.organizationId, planId, f14b.subId, empId, acc, h.it1.appUserId],
      );
    }
    const { id: t14b, assignmentId: n14b } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f14b.reqBId, f14b.subId).expect(201),
    ).task;
    expect(
      (
        await q1<{ expected_end_date: string | null }>(
          `SELECT expected_end_date::text FROM license_assignments WHERE id = $1`,
          [n14b],
        )
      ).expected_end_date,
    ).toBe('2026-12-31');

    setDay('2026-12-19');
    await request(h.server())
      .post('/api/v1/subscription-renewals')
      .set(h.as(h.it1))
      .send({
        subscriptionId: f14b.subId,
        lines: [
          { subscriptionLineId: f14b.lineCollabId, quantity: 1 },
          { subscriptionLineId: f14b.lineFullId, quantity: 1 },
        ],
        outcome: 'AS_DECIDED',
        nextPeriod: {
          billingCycle: 'ANNUAL',
          startDate: '2027-01-01',
          endDate: '2027-12-31',
          autoRenew: false,
          allowsMidTermReduction: false,
          lines: [
            {
              subscriptionLineId: f14b.lineCollabId,
              quantity: 1,
              monthlyUnitPrice: { amount: '310000', currency: 'VND' },
            },
            {
              subscriptionLineId: f14b.lineFullId,
              quantity: 1,
              monthlyUnitPrice: { amount: '310000', currency: 'VND' },
            },
          ],
        },
      })
      .expect(201);
    const nextSubId = (
      await q1<{ id: string }>(`SELECT id FROM subscriptions WHERE renewed_from_id = $1`, [f14b.subId])
    )?.id;
    expect(nextSubId).toBeTruthy();
    const carriedPreds = (
      await q<{ predecessor_id: string }>(`SELECT predecessor_id FROM license_assignments WHERE subscription_id = $1`, [
        nextSubId,
      ])
    )
      .map((r) => r.predecessor_id)
      .sort();
    expect(carriedPreds).toEqual([asgPId, asgQId].sort());

    setDay('2026-12-20');
    const res14b = await completeGrant(t14b, 409);
    expect(h.codeOf(res14b)).toBe('PROVISIONING.SWITCH_SOURCE_CHANGED');
    expect(errDetails<{ reason: string }>(res14b).reason).toBe('NEXT_PERIOD_RECORDED');
    await expectUnchanged(f14b.asgLId, n14b, t14b);

    setDay('2026-12-17');
    const f14c = await makeFixture();
    const { id: t14c, assignmentId: n14c } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f14c.reqBId, f14c.subId).expect(201),
    ).task;
    await h.ctx.sql.query(`UPDATE license_assignments SET valid_until = '2026-12-31'::date WHERE id = $1`, [
      f14c.asgLId,
    ]);
    setDay('2026-12-20');
    expect(errDetails<{ reason: string }>(await completeGrant(t14c, 409)).reason).toBe('ENDS_LATER');
    await expectUnchanged(f14c.asgLId, n14c, t14c, '2026-12-31');

    setDay('2026-12-17');
    const f14d = await makeFixture();
    const { id: t14d, assignmentId: n14d } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f14d.reqBId, f14d.subId).expect(201),
    ).task;
    await insertCarry(f14d.planCollab, await insertDraftNextSub(f14d.planCollab), f14d.holder.employeeId, f14d.asgLId);
    setDay('2026-12-20');
    expect(errDetails<{ reason: string }>(await completeGrant(t14d, 409)).reason).toBe('CARRIED');
    await expectUnchanged(f14d.asgLId, n14d, t14d);
  });
});
