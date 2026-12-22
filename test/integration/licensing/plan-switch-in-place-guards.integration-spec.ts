import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AccessRequestGrantGate } from '../../../src/modules/requests/grant/access-request-grant.listener';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { pretendBusinessToday } from '../../support/pretend-today';
import { Department, Person, RequestHarness } from '../../support/request-harness';

interface SubFixture {
  planCollab: string;
  planFull: string;
  planThird: string;
  subId: string;
  lineFullId: string;
  lineThirdId: string;
  holder: Person;
  reqAId: string;
  asgLId: string;
  reqBId: string;
}

describe('in-place plan switch guards, edge cases, and security (SPEC-S 2.0)', () => {
  const h = new RequestHarness();
  let dept: Department;
  let otherDept: Department;
  let otherIt: Person;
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
    dept = await h.departmentWithUnit('P-D4-G1');
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });
    otherDept = await h.departmentWithUnit('P-D4-G2');
    otherIt = await h.staff(otherDept, 'D4-ITG', 'IT_ADMIN');
    await h.setItAdminInCharge(otherDept, otherIt);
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
    unitId = dept.unitId,
  ): Promise<string> {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO budget_commitments (id, organization_id, cost_center_id, year, request_id, amount_minor, currency, state, unattached_reason, seat_monthly_minor)
       VALUES ($1, $2, $3, $4, $5, $6, 'VND', 'HELD', 'NO_BUDGET', $6)`,
      [id, h.seed.organizationId, unitId, year, requestId, monthlyMinor.toString()],
    );
    await h.ctx.sql.query(
      `INSERT INTO budget_commitment_months (commitment_id, month, seat_count, share_minor) VALUES ($1, $2::date, 1, $3)`,
      [id, `${year}-12-01`, monthlyMinor.toString()],
    );
    return id;
  }

  async function insertApprovedReq(opts: {
    planId: string;
    holder: Person;
    policyFrom: string;
    switchFrom?: string;
    type?: 'GRANT' | 'GROUP_GRANT';
  }): Promise<string> {
    const id = randomUUID();
    const stepId = randomUUID();
    const type = opts.type ?? 'GRANT';
    const c = h.ctx.sql;
    try {
      await c.query('BEGIN');
      await c.query(
        `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
          business_reason, term_months, policy, created_by_app_user_id, switch_from_assignment_id, pricing_status, price_kind, budget_year,
          amount_months, amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
         VALUES ($1, $2, $3, 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', $4, $5, $6, $7, 'Req', 1,
          (SELECT policy FROM access_requests WHERE id = $10), $8, $9, 'PRICED', 'RECURRING', 2026, 1, 310000, 'VND', 310000, 310000, 'MONTHLY')`,
        [
          id,
          h.seed.organizationId,
          type,
          opts.planId,
          opts.holder.employeeId,
          dept.id,
          dept.unitId,
          h.it1.appUserId,
          opts.switchFrom ?? null,
          opts.policyFrom,
        ],
      );
      await c.query(
        `INSERT INTO access_request_steps (id, kind, request_id, sequence, state, routing_row, sla_working_days, assignee_employee_id, assigned_at, decided_at)
         VALUES ($1, 'NEED', $2, 1, 'APPROVED', 1, 2, $3, now(), now())`,
        [stepId, id, h.it1.employeeId],
      );
      await c.query(`INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`, [
        id,
        opts.holder.employeeId,
      ]);
      if (type === 'GROUP_GRANT') {
        await c.query(
          `INSERT INTO access_request_lines (request_id, employee_id, need_step_id, state) VALUES ($1, $2, $3, 'NEED_CONFIRMED')`,
          [id, opts.holder.employeeId, stepId],
        );
        await c.query(`UPDATE access_request_lines SET state = 'APPROVED' WHERE request_id = $1 AND employee_id = $2`, [
          id,
          opts.holder.employeeId,
        ]);
      }
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    }
    return id;
  }

  async function makeFixture(
    opts: { priceCollab?: string; lAccount?: string; holder?: Person; withCommitments?: boolean } = {},
  ): Promise<SubFixture> {
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('FigmaG'),
      kind: 'SAAS',
      vendorName: h.unique('FigmaGVendor'),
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
    const subId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send({
          kind: 'TERM',
          billingCycle: 'ANNUAL',
          commitmentTermMonths: 12,
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          lines: [
            { planId: planCollab, monthlyUnitPrice: { amount: pC, currency: 'VND' }, quantity: 2 },
            { planId: planFull, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 },
            { planId: planThird, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 },
          ],
        })
        .expect(201),
    ).id;
    const lines = await q<{ id: string; plan_id: string }>(
      `SELECT id, plan_id FROM subscription_lines WHERE subscription_id = $1`,
      [subId],
    );
    const holder = opts.holder ?? (await h.staff(dept, nextCode('D4G')));
    const account = opts.lAccount ?? `${nextCode('gfig').toLowerCase()}@acme.vn`;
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
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
        normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), '2026-12-01', 'ACTUAL', '2026-12-01', $7)`,
      [asgLId, h.seed.organizationId, planCollab, subId, holder.employeeId, account, h.it1.appUserId],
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
      .send({ planId: planFull, businessReason: 'Switch', termMonths: 1, switchFromAssignmentId: asgLId })
      .expect(201);
    const reqBId = h.dataOf<{ request: { id: string } }>(resB).request.id;
    await h.ctx.sql.query(
      `UPDATE access_requests SET state = 'AWAITING_EXECUTION', pricing_status = 'PRICED', price_kind = 'RECURRING', budget_year = 2026,
        amount_months = 1, amount_minor = 310000, amount_currency = 'VND', unit_price_minor = 310000, monthly_price_minor = 310000, billing_cycle = 'MONTHLY'
       WHERE id = $1`,
      [reqBId],
    );
    if (opts.withCommitments) {
      await seedCommitment(reqAId, 2026, BigInt(pC));
      await seedCommitment(reqBId, 2026, 310000n);
    }
    return {
      planCollab,
      planFull,
      planThird,
      subId,
      lineFullId: lines.find((l) => l.plan_id === planFull)!.id,
      lineThirdId: lines.find((l) => l.plan_id === planThird)!.id,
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

  async function openReturnOn(asgId: string, holder: Person): Promise<string> {
    await request(h.server())
      .post('/api/v1/return-requests')
      .set(h.as(holder.account))
      .send({ assignmentId: asgId, reason: 'Return' })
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

  it('VD-22(a)-(b) & VD-23: blocks concurrent normal/group K2 grant with 422 OVERLAP (N.id) and second switch with 409 SWITCH_PENDING', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task
      .assignmentId;

    const reqB2Id = await insertApprovedReq({
      planId: f.planThird,
      holder: f.holder,
      policyFrom: f.reqBId,
      switchFrom: f.asgLId,
    });
    const res23 = await openGrant(reqB2Id, f.subId).expect(409);
    expect(h.codeOf(res23)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');
    expect(errDetails(res23)).toEqual({
      sourceAssignmentId: f.asgLId,
      reason: 'SWITCH_PENDING',
      revocationTaskId: null,
    });

    await completeRevocation(await openReturnOn(f.asgLId, f.holder));

    const reqCId = await insertApprovedReq({ planId: f.planThird, holder: f.holder, policyFrom: f.reqBId });
    const res22a = await openGrant(reqCId, f.subId).expect(422);
    expect(h.codeOf(res22a)).toBe('LICENSE_ASSIGNMENT.OVERLAP');
    expect(errDetails<{ conflictingAssignmentId: string }>(res22a).conflictingAssignmentId).toBe(asgNId);

    const reqGId = await insertApprovedReq({
      planId: f.planThird,
      holder: f.holder,
      policyFrom: f.reqBId,
      type: 'GROUP_GRANT',
    });
    const res22b = await openGrant(reqGId, f.subId, { beneficiaryEmployeeId: f.holder.employeeId }).expect(422);
    expect(h.codeOf(res22b)).toBe('LICENSE_ASSIGNMENT.OVERLAP');
    expect(errDetails<{ conflictingAssignmentId: string }>(res22b).conflictingAssignmentId).toBe(asgNId);
  });

  const expectUnchangedPending = async (
    asgLId: string,
    asgNId: string,
    taskId: string,
    expectedLValidUntil: string | null = null,
  ) => {
    expect(
      (
        await q1<{ valid_until: string | null }>(`SELECT valid_until::text FROM license_assignments WHERE id = $1`, [
          asgLId,
        ])
      ).valid_until,
    ).toBe(expectedLValidUntil);
    expect(
      (
        await q1<{ granted_on: string | null }>(`SELECT granted_on::text FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).granted_on,
    ).toBeNull();
    expect(
      (await q1<{ status: string }>(`SELECT status::text FROM provisioning_tasks WHERE id = $1`, [taskId])).status,
    ).toBe('IN_PROGRESS');
  };

  it('VD-24 & VD-27: refuses completion with MACHINE_ACCOUNT when L flagged, and TARGET_NOT_SERVING when target line closed', async () => {
    setDay('2026-12-17');
    const f24 = await makeFixture({ holder: await h.staff(dept, nextCode('ITH'), 'IT_ADMIN') });
    const { id: t24, assignmentId: n24 } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f24.reqBId, f24.subId).expect(201),
    ).task;
    await request(h.server())
      .post(`/api/v1/license-assignments/${f24.asgLId}/machine-account`)
      .set(h.as(h.it1))
      .send({ isMachineAccount: true, note: 'CI bot' })
      .expect(200);
    setDay('2026-12-20');
    const res24 = await completeGrant(t24, 409);
    expect(h.codeOf(res24)).toBe('PROVISIONING.SWITCH_SOURCE_CHANGED');
    expect(errDetails<{ reason: string }>(res24).reason).toBe('MACHINE_ACCOUNT');
    await expectUnchangedPending(f24.asgLId, n24, t24);

    setDay('2026-12-17');
    const f27 = await makeFixture();
    const { id: t27, assignmentId: n27 } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f27.reqBId, f27.subId).expect(201),
    ).task;
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET closed_on = '2026-12-18'::date, closed_reason = 'ENDED' WHERE id = $1`,
      [f27.lineFullId],
    );
    setDay('2026-12-20');
    const res27 = await completeGrant(t27, 409);
    expect(h.codeOf(res27)).toBe('PROVISIONING.SWITCH_SOURCE_CHANGED');
    expect(errDetails<{ reason: string }>(res27).reason).toBe('TARGET_NOT_SERVING');
    await expectUnchangedPending(f27.asgLId, n27, t27);
  });

  it('VD-28: does not release RQ-A again on in-place switch after real transfer effective 15/12 wrote TRANSFER_EFFECTIVE 170000', async () => {
    setDay('2026-12-15');
    const destDept = await h.departmentWithUnit('P-D4-G28');
    await h.setItAdminInCharge(destDept, { employeeId: h.it1.employeeId, account: h.it1 });

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('FigmaG28'),
      kind: 'SAAS',
      vendorName: h.unique('FigmaG28Vendor'),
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
    const [planCollab, planFull] = [await mkPlan('Collab28'), await mkPlan('Full28')];
    const subId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/subscriptions')
        .set(h.as(h.it1))
        .send({
          kind: 'TERM',
          billingCycle: 'ANNUAL',
          commitmentTermMonths: 12,
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          lines: [
            { planId: planCollab, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 },
            { planId: planFull, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 2 },
          ],
        })
        .expect(201),
    ).id;
    const holder = await h.staff(dept, nextCode('D4G28'));
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2026-01-01' WHERE id = $1`, [holder.employeeId]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2026-01-01' WHERE employee_id = $1`, [
      holder.employeeId,
    ]);
    const account = `${nextCode('g28fig').toLowerCase()}@acme.vn`;
    const asgLId = randomUUID();
    const reqAId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, pricing_status, price_kind, budget_year, amount_months, amount_minor,
        amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
       VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Collab seat', 1, '{"version":1}'::jsonb, $7, 'PRICED', 'RECURRING',
        2026, 1, 310000, 'VND', 310000, 310000, 'MONTHLY')`,
      [reqAId, h.seed.organizationId, planCollab, holder.employeeId, dept.id, dept.unitId, h.it1.appUserId],
    );
    await h.ctx.sql.query(
      `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
      [reqAId, holder.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
        normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), '2026-12-01', 'ACTUAL', '2026-12-01', $7)`,
      [asgLId, h.seed.organizationId, planCollab, subId, holder.employeeId, account, h.it1.appUserId],
    );
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id, max_attempts,
        claimed_at, claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, 'GRANT', 'MANUAL', 'COMPLETED', $3, 3, now(), $4, now(), $4, 'Done', $4)`,
      [h.seed.organizationId, asgLId, reqAId, h.it1.appUserId],
    );
    const commAId = await seedCommitment(reqAId, 2026, 310000n, dept.unitId);

    const trRes = await request(h.server())
      .post('/api/v1/department-transfers')
      .set('Authorization', `Bearer ${h.admin}`)
      .send({
        employeeId: holder.employeeId,
        toDepartmentId: destDept.id,
        effectiveOn: '2026-12-15',
        groundsNote: 'VD-28 real transfer',
      })
      .expect(201);
    const transferId = h.dataOf<{ id: string }>(trRes).id;

    expect(
      await q<{ reason: string; reason_text: string; amount_minor: string }>(
        `SELECT reason::text, reason_text, amount_minor::text FROM budget_commitment_releases WHERE commitment_id = $1`,
        [commAId],
      ),
    ).toEqual([
      {
        reason: 'TRANSFER_EFFECTIVE',
        reason_text: `transfer:${transferId}:assignment:${asgLId}`,
        amount_minor: '170000',
      },
    ]);
    expect(
      (
        await q1<{ remaining: string }>(
          `SELECT (share_minor - released_minor)::text AS remaining FROM budget_commitment_months WHERE commitment_id = $1`,
          [commAId],
        )
      ).remaining,
    ).toBe('140000');

    setDay('2026-12-17');
    const resB = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(holder.account))
      .send({
        planId: planFull,
        businessReason: 'Switch after transfer',
        termMonths: 1,
        switchFromAssignmentId: asgLId,
      })
      .expect(201);
    const reqBId = h.dataOf<{ request: { id: string } }>(resB).request.id;
    await h.ctx.sql.query(
      `UPDATE access_requests SET state = 'AWAITING_EXECUTION', pricing_status = 'PRICED', price_kind = 'RECURRING', budget_year = 2026,
        amount_months = 1, amount_minor = 310000, amount_currency = 'VND', unit_price_minor = 310000, monthly_price_minor = 310000, billing_cycle = 'MONTHLY'
       WHERE id = $1`,
      [reqBId],
    );
    await seedCommitment(reqBId, 2026, 310000n, destDept.unitId);

    const tId = h.dataOf<{ task: { id: string } }>(await openGrant(reqBId, subId).expect(201)).task.id;
    setDay('2026-12-20');
    await completeGrant(tId, 200);
    expect(
      await q<{ reason_text: string }>(`SELECT reason_text FROM budget_commitment_releases WHERE commitment_id = $1`, [
        commAId,
      ]),
    ).toEqual([{ reason_text: `transfer:${transferId}:assignment:${asgLId}` }]);
  });

  it('VD-29(a)-(b): inherits non-company-domain account on L without domain check, and refuses departed beneficiary', async () => {
    setDay('2026-12-17');
    const f29a = await makeFixture({ lAccount: 'e@old-domain.vn' });
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f29a.reqBId, f29a.subId).expect(201))
      .task.assignmentId;
    expect(
      (
        await q1<{ account_identifier: string }>(`SELECT account_identifier FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).account_identifier,
    ).toBe('e@old-domain.vn');

    const f29b = await makeFixture();
    await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [f29b.holder.employeeId]);
    expect(h.codeOf(await openGrant(f29b.reqBId, f29b.subId).expect(409))).toBe('PROVISIONING.BENEFICIARY_DEPARTED');
  });

  it('VD-32(a): roleRightGrant refuses with 409 IDENTIFIER_IN_USE when account matches pending N, then N completes 200', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ lAccount: 'rr-dup@acme.vn' });
    const tId = h.dataOf<{ task: { id: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task.id;
    await completeRevocation(await openReturnOn(f.asgLId, f.holder));

    const approver = await h.staff(dept, nextCode('APP'));
    await h.setRole('SPENDING_APPROVER', approver);
    const rrRes = await request(h.server())
      .post('/api/v1/role-rights')
      .set(h.as(h.it1))
      .send({
        source: { kind: 'SUBSCRIPTION_LINE', subscriptionLineId: f.lineThirdId },
        beneficiaryEmployeeId: approver.employeeId,
        accountIdentifier: 'RR-DUP@acme.vn',
        evidenceDocumentIds: [await evidenceFor('ROLE_RIGHT_EVIDENCE')],
      })
      .expect(409);
    expect(h.codeOf(rrRes)).toBe('ROLE_RIGHT.IDENTIFIER_IN_USE');
    await h.clearRole('SPENDING_APPROVER');

    setDay('2026-12-19');
    await completeGrant(tId, 200);
  });

  it('VD-34: midnight year-boundary uses completedOn (31/12/2026) for afterInPlaceSwitch releasing 10000 VND leaving 300000 VND', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ priceCollab: '310000', withCommitments: true });
    const tId = h.dataOf<{ task: { id: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task.id;
    jest.restoreAllMocks();

    const todaySpy = pretendBusinessToday(h.ctx.app, '2026-12-31');
    const gate = h.ctx.app.get(AccessRequestGrantGate);
    const origReport = gate.reportOutcome.bind(gate);
    jest.spyOn(gate, 'reportOutcome').mockImplementation(async (...args) => {
      todaySpy.mockResolvedValue('2027-01-01');
      return origReport(...args);
    });

    await completeGrant(tId, 200);
    expect(
      (await q1<{ valid_until: string }>(`SELECT valid_until::text FROM license_assignments WHERE id = $1`, [f.asgLId]))
        .valid_until,
    ).toBe('2026-12-31');
    expect(
      (
        await q1<{ remaining: string }>(
          `SELECT (m.share_minor - m.released_minor)::text AS remaining FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id WHERE c.request_id = $1 AND c.year = 2026`,
          [f.reqAId],
        )
      ).remaining,
    ).toBe('300000');
    expect(
      await q<{ reason: string; reason_text: string; amount_minor: string }>(
        `SELECT r.reason::text, r.reason_text, r.amount_minor::text FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id WHERE c.request_id = $1 AND c.year = 2026`,
        [f.reqAId],
      ),
    ).toEqual([{ reason: 'REVOKED', reason_text: `planSwitchInPlace:${tId}`, amount_minor: '10000' }]);
  });

  it('VD-35(a)-(e): enforces 403 NOT_IN_CHARGE and 404 NOT_FOUND before R9 details, and cancels pending N on departure', async () => {
    setDay('2026-12-17');
    const f = await makeFixture();
    await openReturnOn(f.asgLId, f.holder);

    const resA = await openGrant(f.reqBId, f.subId, {}, otherIt.account).expect(403);
    expect(h.codeOf(resA)).toBe('PROVISIONING.NOT_IN_CHARGE');
    expect(errDetails(resA)).toBeUndefined();

    const f2 = await makeFixture();
    const { id: tId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f2.reqBId, f2.subId).expect(201),
    ).task;
    await openReturnOn(f2.asgLId, f2.holder);
    const resB = await completeGrant(tId, 403, otherIt.account);
    expect(h.codeOf(resB)).toBe('PROVISIONING.NOT_IN_CHARGE');
    expect(errDetails(resB)).toBeUndefined();
    await expectUnchangedPending(f2.asgLId, asgNId, tId);

    const resC = await completeGrant(randomUUID(), 404);
    expect(h.codeOf(resC)).toBe('PROVISIONING_TASK.NOT_FOUND');
    expect(errDetails(resC)).toBeUndefined();

    const cancelEv = await evidenceFor('CANCELLATION_EVIDENCE');
    await request(h.server())
      .post(`/api/v1/access-requests/${f2.reqBId}/cancellation`)
      .set(h.as(f2.holder.account))
      .send({ cause: 'BENEFICIARY_LEFT', evidence: 'Left', evidenceDocumentIds: [cancelEv] })
      .expect(403);
    expect(
      h.codeOf(
        await request(h.server())
          .post(`/api/v1/access-requests/${randomUUID()}/cancellation`)
          .set(h.as(h.it1))
          .send({ cause: 'BENEFICIARY_LEFT', evidence: 'Left', evidenceDocumentIds: [cancelEv] })
          .expect(404),
      ),
    ).toBe('ACCESS_REQUEST.NOT_FOUND');

    await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [f2.holder.employeeId]);
    await request(h.server())
      .post(`/api/v1/access-requests/${f2.reqBId}/cancellation`)
      .set(h.as(h.it1))
      .send({ cause: 'BENEFICIARY_LEFT', evidence: 'Left', evidenceDocumentIds: [cancelEv] })
      .expect(200);
    expect(
      (
        await q1<{ cancelled_at: string | null }>(`SELECT cancelled_at FROM license_assignments WHERE id = $1`, [
          asgNId,
        ])
      ).cancelled_at,
    ).not.toBeNull();
    expect(
      (
        await q1<{ valid_until: string | null }>(`SELECT valid_until FROM license_assignments WHERE id = $1`, [
          f2.asgLId,
        ])
      ).valid_until,
    ).toBeNull();
  });

  it('VD-44: blocks normal K2 grant for another employee with 422 IDENTIFIER_IN_USE (N.id) when account matches pending N case-insensitively', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ lAccount: 'vd44-acc@acme.vn' });
    const asgNId = h.dataOf<{ task: { assignmentId: string } }>(await openGrant(f.reqBId, f.subId).expect(201)).task
      .assignmentId;
    await completeRevocation(await openReturnOn(f.asgLId, f.holder));

    const otherEmp = await h.staff(dept, nextCode('VD44F'));
    const reqFId = await insertApprovedReq({ planId: f.planThird, holder: otherEmp, policyFrom: f.reqBId });
    const countBefore = Number(
      (
        await q1<{ c: string }>(`SELECT count(*)::text AS c FROM license_assignments WHERE subscription_id = $1`, [
          f.subId,
        ])
      ).c,
    );

    const res = await openGrant(reqFId, f.subId, { accountIdentifier: 'VD44-ACC@ACME.VN' }).expect(422);
    expect(h.codeOf(res)).toBe('LICENSE_ASSIGNMENT.IDENTIFIER_IN_USE');
    expect(errDetails<{ conflictingAssignmentId: string }>(res).conflictingAssignmentId).toBe(asgNId);
    const countAfter = Number(
      (
        await q1<{ c: string }>(`SELECT count(*)::text AS c FROM license_assignments WHERE subscription_id = $1`, [
          f.subId,
        ])
      ).c,
    );
    expect(countAfter).toBe(countBefore);
  });

  it('VD-45: maps 23P01 overlap on completing pending N to 409 SWITCH_SOURCE_CHANGED SUPERSEDED without mutating task or N', async () => {
    setDay('2026-12-17');
    const f = await makeFixture({ lAccount: 'vd45-a@acme.vn' });
    const { id: taskId, assignmentId: asgNId } = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await openGrant(f.reqBId, f.subId).expect(201),
    ).task;
    await completeRevocation(await openReturnOn(f.asgLId, f.holder));

    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
        normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4, 'vd45-b@acme.vn', 'vd45-b@acme.vn', '2026-12-18', 'ACTUAL', '2026-12-18', $5)`,
      [h.seed.organizationId, f.planThird, f.subId, f.holder.employeeId, h.it1.appUserId],
    );

    setDay('2026-12-20');
    const res = await completeGrant(taskId, 409);
    expect(h.codeOf(res)).toBe('PROVISIONING.SWITCH_SOURCE_CHANGED');
    expect(errDetails<{ reason: string }>(res).reason).toBe('SUPERSEDED');
    await expectUnchangedPending(f.asgLId, asgNId, taskId, '2026-12-17');
  });
});
