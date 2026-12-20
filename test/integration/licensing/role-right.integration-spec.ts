import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { nthWorkingDayFrom } from '../../../src/core/working-days';
import { AssignmentRepo } from '../../../src/modules/licensing/assignment/assignment.repo';
import { RoleRightEndService } from '../../../src/modules/licensing/role-right/role-right-end.service';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import type { RoleRightItem } from '../../../src/modules/licensing/role-right/role-right.dto';
import type { ApiAccount } from '../../support/api-accounts';
import { bodyOf } from '../../support/api-body';
import { changeRoleTo } from '../../support/builders/account.builder';
import { declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RevocationHarness } from '../../support/revocation-harness';
import { lineWorld } from '../../support/w3-lines-world';

const TODAY = '2026-12-20';
const PATH = '/api/v1/role-rights';

describe('role rights (integration, PostgreSQL)', () => {
  const h = new RevocationHarness();
  let approver: ApiAccount;
  let otherIt: ApiAccount;

  const evidence = (account: ApiAccount = h.it1) =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: account.appUserId,
      purpose: 'ROLE_RIGHT_EVIDENCE',
    });

  const post = (
    source: { kind: 'SUBSCRIPTION_LINE'; subscriptionLineId: string } | { kind: 'LICENSE_LOT'; licenseLotId: string },
    fileId: string,
    options: { account?: ApiAccount; beneficiary?: string; expectedEndDate?: string; accountIdentifier?: string } = {},
  ) =>
    request(h.server())
      .post(PATH)
      .set(h.as(options.account ?? h.it1))
      .send({
        beneficiaryEmployeeId: options.beneficiary ?? approver.employeeId,
        source,
        accountIdentifier: options.accountIdentifier ?? `${randomUUID()}@acme.vn`,
        evidenceDocumentIds: [fileId],
        expectedEndDate: options.expectedEndDate,
      });

  const line = async (subscriptionId: string) => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM subscription_lines WHERE subscription_id = $1 AND closed_on IS NULL',
      [subscriptionId],
    );

    return { kind: 'SUBSCRIPTION_LINE' as const, subscriptionLineId: rows[0].id };
  };
  const subscription = (quantity: number) =>
    h.subscription(quantity, 'K2', { startDate: '2026-12-01', endDate: '2027-01-01' });
  const k2 = async (quantity: number) => line(await subscription(quantity));

  async function k4(count: number, keys: number, options: { requestId?: string; deviceKey?: boolean } = {}) {
    let planId: string;
    if (options.deviceKey) {
      const base = await h.plan('K4');
      const {
        rows: [plan],
      } = await h.ctx.sql.query<{ application_id: string }>('SELECT application_id FROM plans WHERE id = $1', [base]);
      planId = await declarePlan(h.ctx, h.it1.accessToken, {
        applicationId: plan.application_id,
        name: h.unique('Device key'),
        provisioningType: 'K4',
        keyBinding: 'DEVICE_KEY',
        controlLevel: 'FULL',
      });
    } else {
      planId = await h.plan('K4');
    }
    const lotId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_lots (id, organization_id, plan_id, purchased_on, license_count, unit_price_minor, purpose,
                                  request_id, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, $4, $5, 1000000, $6, $7, $8, now())`,
      [
        lotId,
        h.seed.organizationId,
        planId,
        TODAY,
        count,
        options.requestId ? 'REQUEST' : 'STOCK',
        options.requestId ?? null,
        h.it1.employeeId,
      ],
    );
    if (keys > 0) {
      await request(h.server())
        .post(`/api/v1/license-lots/${lotId}/keys`)
        .set(h.as(h.it1))
        .send({
          keys: Array.from({ length: keys }, () => `ROLE-TEST-${randomUUID()}`),
        })
        .expect(201);
    }

    return { source: { kind: 'LICENSE_LOT' as const, licenseLotId: lotId }, planId, lotId };
  }

  const keysOf = async (lotId: string) =>
    (
      await h.ctx.sql.query<{ id: string; status: string; assignment_id: string | null }>(
        'SELECT id, status, assignment_id FROM license_keys WHERE license_lot_id = $1 ORDER BY id',
        [lotId],
      )
    ).rows;

  const fileOf = async (id: string) =>
    (
      await h.ctx.sql.query<{ status: string; evidence_owner_kind: string | null; evidence_owner_id: string | null }>(
        'SELECT status, evidence_owner_kind, evidence_owner_id FROM document_attachments WHERE id = $1',
        [id],
      )
    ).rows[0];

  const expectNoAssignment = async (subscriptionId: string) => {
    const { rowCount } = await h.ctx.sql.query('SELECT id FROM license_assignments WHERE subscription_id = $1', [
      subscriptionId,
    ]);
    expect(rowCount).toBe(0);
  };

  const refuse = (response: request.Response, code: string, details?: object) => {
    expect(h.codeOf(response)).toBe(code);
    if (details) expect(h.detailsOf(response)).toEqual(details);
  };

  const evidenceAccess = async (originId: string, fileId: string, token: string, status: 200 | 404) => {
    const query = { ownerKind: 'LICENSE_ASSIGNMENT', ownerId: originId };
    const auth = { Authorization: `Bearer ${token}` };
    const listed = await request(h.server()).get('/api/v1/evidence-files').query(query).set(auth);
    const linked = await request(h.server()).post(`/api/v1/evidence-files/${fileId}/links`).query(query).set(auth);
    expect(listed.status).toBe(status);
    expect(linked.status).toBe(status);
    if (status === 404) {
      expect(h.codeOf(listed)).toBe('EVIDENCE_FILE.NOT_FOUND');
      expect(h.codeOf(linked)).toBe('EVIDENCE_FILE.NOT_FOUND');
      return;
    }

    expect(h.dataOf<{ items: Array<{ id: string }> }>(listed).items).toMatchObject([{ id: fileId }]);
    expect(h.dataOf<{ url: string }>(linked).url).toEqual(expect.any(String));
  };

  beforeAll(async () => {
    await h.start();
    pretendBusinessToday(h.ctx.app, TODAY);
    approver = await h.account('P1-APPROVER', await h.person('P1-APPROVER'), 'SPENDING_APPROVER');
    otherIt = await h.account('P1-OTHER-IT', await h.person('P1-OTHER-IT'), 'IT_ADMIN');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  // Use the suite's sole spending approver before they have any open assignments.
  it.each([
    { example: 'a', reason: 'LEFT', change: "status = 'TERMINATED'" },
    { example: 'b', reason: 'ACCESS_BLOCKED', change: null },
    { example: 'c', reason: 'NOT_STARTED', change: "hire_date = '2026-12-21'" },
    {
      example: 'd',
      reason: 'CONTRACT_ENDED',
      change: "employment_type = 'CONTRACTOR', contract_end_date = '2026-12-19'",
      expectedEndDate: '2026-12-21',
    },
  ])(
    'VD-26 ($example) refuses an ineligible spending approver ($reason)',
    async ({ reason, change, expectedEndDate }) => {
      const sub = await subscription(1);
      const file = await evidence();
      const employeeId = approver.employeeId;
      const {
        rows: [original],
      } = await h.ctx.sql.query<{
        status: string;
        hire_date: string;
        employment_type: string;
        contract_end_date: string | null;
      }>('SELECT status, hire_date::text, employment_type, contract_end_date::text FROM employees WHERE id = $1', [
        employeeId,
      ]);

      try {
        if (change) {
          await h.ctx.sql.query(`UPDATE employees SET ${change} WHERE id = $1`, [employeeId]);
        } else {
          await h.ctx.sql.query(
            `INSERT INTO employee_access_blocks (employee_id, organization_id, blocked_from, cause)
           VALUES ($1, $2, $3, 'DEPARTURE_BLOCK_NOW')`,
            [employeeId, h.seed.organizationId, TODAY],
          );
        }
        refuse(
          await post(await line(sub), file, { expectedEndDate }).expect(422),
          'ROLE_RIGHT.BENEFICIARY_NOT_ELIGIBLE',
          {
            reason,
          },
        );
        await expectNoAssignment(sub);
        expect(await fileOf(file)).toMatchObject({ status: 'PENDING_ATTACH', evidence_owner_id: null });
      } finally {
        if (change) {
          await h.ctx.sql.query(
            `UPDATE employees SET status = $2, hire_date = $3, employment_type = $4, contract_end_date = $5 WHERE id = $1`,
            [employeeId, original.status, original.hire_date, original.employment_type, original.contract_end_date],
          );
        } else {
          await h.ctx.sql.query('DELETE FROM employee_access_blocks WHERE employee_id = $1', [employeeId]);
        }
      }
    },
  );

  it('VD-12 refuses a contractor without an expected end date or with a past date', async () => {
    // Change the kind before the shared approver has any seats, as the database requires an end date on open contractor seats.
    const source = await k2(1);
    await h.ctx.sql.query(`UPDATE employees SET employment_type = 'CONTRACTOR' WHERE id = $1`, [approver.employeeId]);
    try {
      refuse(await post(source, await evidence()).expect(422), 'ROLE_RIGHT.EXPECTED_END_REQUIRED', {
        path: 'expectedEndDate',
      });
      refuse(await post(source, await evidence(), { expectedEndDate: '2026-12-19' }).expect(422), 'VALIDATION_ERROR', {
        issues: [{ code: 'custom', path: 'expectedEndDate' }],
      });
    } finally {
      await h.ctx.sql.query(`UPDATE employees SET employment_type = 'STAFF' WHERE id = $1`, [approver.employeeId]);
    }
  });

  it('VD-1 allocates the last K2 seat, attaches evidence, and records the audit event', async () => {
    const sub = await subscription(1);
    const source = await line(sub);
    const file = await evidence();
    const response = await post(source, file).expect(201);
    const { assignmentId } = h.dataOf<RoleRightItem>(response);
    expect(bodyOf(response).message).toBe('ROLE_RIGHT.GRANTED');
    const {
      rows: [assignment],
    } = await h.ctx.sql.query<{
      source: string;
      role_right: boolean;
      role_right_origin_id: string;
      cost_center_id: string | null;
    }>(`SELECT source, role_right, role_right_origin_id, cost_center_id FROM license_assignments WHERE id = $1`, [
      assignmentId,
    ]);
    expect(assignment).toEqual({
      source: 'ROLE_RIGHT',
      role_right: true,
      role_right_origin_id: assignmentId,
      cost_center_id: null,
    });
    const {
      rows: [vacancy],
    } = await h.ctx.sql.query<{ free: number }>(
      `SELECT s.purchased_quantity - count(a.id)::int AS free
         FROM subscriptions s LEFT JOIN license_assignments a ON a.subscription_id = s.id
        WHERE s.id = $1 GROUP BY s.id`,
      [sub],
    );
    expect(vacancy.free).toBe(0);
    expect(await fileOf(file)).toEqual({
      status: 'READY',
      evidence_owner_kind: 'LICENSE_ASSIGNMENT',
      evidence_owner_id: assignmentId,
    });
    expect(await h.auditEvents('LicenseAssignment', assignmentId)).toContainEqual(
      expect.objectContaining({
        action: 'ROLE_RIGHT.GRANTED',
        actor_app_user_id: h.it1.appUserId,
        after: { assignmentId, source, planId: await h.planOf(sub), beneficiaryEmployeeId: approver.employeeId },
      }),
    );
  });

  it('VD-2 refuses a full K2 line and rolls back the evidence attachment', async () => {
    const sub = await subscription(1);
    await h.granted(h.employee.employeeId, await h.planOf(sub), { subscriptionId: sub });
    const file = await evidence();
    refuse(await post(await line(sub), file).expect(409), 'ROLE_RIGHT.NO_FREE_SEAT', { reason: 'NO_FREE_SEAT' });
    expect(await fileOf(file)).toMatchObject({ status: 'PENDING_ATTACH', evidence_owner_id: null });
  });

  it('VD-3 refuses a member-counted subscription and one that is ending', async () => {
    const members = await subscription(1);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET seat_counting = 'MEMBERS', renewal_date = '2027-01-01' WHERE id = $1`,
      [members],
    );
    refuse(await post(await line(members), await evidence()).expect(409), 'ROLE_RIGHT.SOURCE_NOT_POOL', {
      reason: 'MEMBER_COUNTED',
    });
    const ending = await subscription(1);
    await h.ctx.sql.query(
      `INSERT INTO subscription_renewals (id, organization_id, subscription_id, state, notice_basis, notice_base_date,
         proposed_choice, proposed_by_employee_id, proposed_by_app_user_id, decided_choice, decision_reason,
         decided_by_employee_id, decided_by_app_user_id, decider_role, decided_at, decided_on, decided_after_deadline,
         execution_point, active_seats_at_decision, decision_snapshot, updated_at)
       VALUES (gen_random_uuid(), $1, $2, 'DECIDED', 'DECLARED', $3, 'CANCEL', $4, $5,
               'CANCEL', 'No longer needed', $4, $5, 'OWNER_DEPARTMENT_HEAD', now(), $3, false,
               'AS_PLANNED', 0, '{}'::jsonb, now())`,
      [h.seed.organizationId, ending, TODAY, h.it1.employeeId, h.it1.appUserId],
    );
    refuse(await post(await line(ending), await evidence()).expect(409), 'ROLE_RIGHT.SOURCE_NOT_POOL', {
      reason: 'SUBSCRIPTION_ENDING',
    });
  });

  it('VD-4 refuses a subscription with an active successor before its first day', async () => {
    const sub = await subscription(1);
    const {
      rows: [period],
    } = await h.ctx.sql.query<{ workspace_id: string }>('SELECT workspace_id FROM subscriptions WHERE id = $1', [sub]);
    const world = await lineWorld(h.ctx.sql);
    await world.period(await h.planOf(sub), period.workspace_id, {
      startDate: '2027-01-01',
      endDate: '2027-02-01',
      renewedFromId: sub,
    });
    refuse(await post(await line(sub), await evidence()).expect(409), 'ROLE_RIGHT.NEXT_PERIOD_RECORDED', {
      nextPeriodStart: '2027-01-01',
    });
  });

  it('VD-5 takes the available K4 key and leaves the withdrawn key in the store', async () => {
    const { source, lotId } = await k4(2, 2);
    const [withdrawn, eligible] = await keysOf(lotId);
    await request(h.server())
      .post(`/api/v1/license-keys/${withdrawn.id}/withdrawal`)
      .set(h.as(h.it1))
      .send({ reason: 'No longer valid' })
      .expect(200);
    const { assignmentId } = h.dataOf<RoleRightItem>(await post(source, await evidence()).expect(201));
    expect(await keysOf(lotId)).toEqual([
      { id: withdrawn.id, status: 'IN_STORE', assignment_id: null },
      { id: eligible.id, status: 'ASSIGNED', assignment_id: assignmentId },
    ]);
    const { rows } = await h.ctx.sql.query('SELECT role_right_lot_id FROM license_assignments WHERE id = $1', [
      assignmentId,
    ]);
    expect(rows).toEqual([{ role_right_lot_id: lotId }]);
  });

  it('VD-6 leaves the available key in a lot bought for a request', async () => {
    const { source, lotId } = await k4(1, 1, { requestId: await h.realRequestId() });
    refuse(await post(source, await evidence()).expect(409), 'ROLE_RIGHT.NO_FREE_SEAT', {
      reason: 'LOT_RESERVED_FOR_REQUEST',
    });
    expect(await keysOf(lotId)).toEqual([expect.objectContaining({ status: 'IN_STORE', assignment_id: null })]);
  });

  it('VD-7 refuses a lot with its only key promised to an open grant and a device lot', async () => {
    const { source, lotId, planId } = await k4(1, 1);
    await h.granted(h.employee.employeeId, planId, { subscriptionId: lotId });
    refuse(await post(source, await evidence()).expect(409), 'ROLE_RIGHT.NO_FREE_SEAT', { reason: 'NO_FREE_KEY' });

    const device = await k4(1, 0, { deviceKey: true });
    refuse(await post(device.source, await evidence()).expect(409), 'ROLE_RIGHT.SOURCE_NOT_POOL', {
      reason: 'NOT_ACCOUNT_KEY',
    });
  });

  it('VD-8 refuses a beneficiary without the spending role, including the Super Admin', async () => {
    const source = await k2(1);
    for (const beneficiary of [h.employee.employeeId, h.seed.superAdmin.employeeId]) {
      refuse(await post(source, await evidence(), { beneficiary }).expect(422), 'ROLE_RIGHT.NOT_SPENDING_APPROVER');
    }
  });

  it('VD-9 refuses an IT Admin outside the source scope and rolls back their attachment', async () => {
    const sub = await subscription(1);
    const file = await evidence(otherIt);
    refuse(await post(await line(sub), file, { account: otherIt }).expect(403), 'AUTHORIZATION.FORBIDDEN');
    const { rowCount } = await h.ctx.sql.query('SELECT id FROM license_assignments WHERE subscription_id = $1', [sub]);
    expect(rowCount).toBe(0);
    expect(await fileOf(file)).toMatchObject({ status: 'PENDING_ATTACH', evidence_owner_id: null });
  });

  it('VD-9b refuses an IT Admin outside the lot scope and leaves the key and attachment untouched', async () => {
    const { source, lotId } = await k4(1, 1);
    const file = await evidence(otherIt);
    refuse(await post(source, file, { account: otherIt }).expect(403), 'AUTHORIZATION.FORBIDDEN');
    expect(await keysOf(lotId)).toEqual([expect.objectContaining({ status: 'IN_STORE', assignment_id: null })]);
    expect(await fileOf(file)).toMatchObject({ status: 'PENDING_ATTACH', evidence_owner_id: null });
  });

  it('VD-10 refuses evidence uploaded by a different account', async () => {
    const sub = await subscription(1);
    const file = await evidence(otherIt);
    refuse(await post(await line(sub), file).expect(422), 'ROLE_RIGHT.EVIDENCE_INVALID', { reason: 'NOT_FOUND' });
    const { rowCount } = await h.ctx.sql.query('SELECT id FROM license_assignments WHERE subscription_id = $1', [sub]);
    expect(rowCount).toBe(0);
    expect(await fileOf(file)).toMatchObject({ status: 'PENDING_ATTACH', evidence_owner_id: null });
  });

  it('VD-11 refuses a plan the approver already holds from a request on another subscription', async () => {
    const first = await subscription(1);
    const planId = await h.planOf(first);
    const second = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId,
      workspaceId: await h.secondWorkspaceFor(planId),
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2027-01-01',
      purchasedQuantity: 1,
      unitPrice: { amount: '1000000', currency: 'VND' },
    });
    await h.granted(approver.employeeId, planId, { subscriptionId: first });
    refuse(await post(await line(second), await evidence()).expect(409), 'ROLE_RIGHT.ALREADY_HELD');
  });

  it('VD-17 lists the K2 and K4 grants for the responsible IT Admin and the Super Admin', async () => {
    const sub = await k2(1);
    const lot = await k4(1, 1);
    const granted = [
      await post(sub, await evidence()).expect(201),
      await post(lot.source, await evidence()).expect(201),
    ];
    const wanted = granted.map((answer) => h.dataOf<RoleRightItem>(answer).assignmentId);

    for (const token of [h.it1.accessToken, h.admin]) {
      const answer = await request(h.server()).get(PATH).set('Authorization', `Bearer ${token}`).expect(200);
      const ids = h.dataOf<{ items: RoleRightItem[] }>(answer).items.map(({ assignmentId }) => assignmentId);
      expect(ids).toEqual(expect.arrayContaining(wanted));
    }
    const answer = await request(h.server()).get(PATH).set(h.as(otherIt)).expect(200);
    expect(h.dataOf<{ items: RoleRightItem[] }>(answer).items).toEqual([]);
  });

  it('VD-18 restricts the revoked K4 grant evidence to the current lot owner and Super Admin', async () => {
    const lot = await k4(1, 1);
    const fileId = await evidence();
    const grant = h.dataOf<RoleRightItem>(await post(lot.source, fileId).expect(201));
    const { taskId } = await h.open(grant.assignmentId, 'RETURN');
    await h.claim(taskId).expect(200);
    await h
      .revoked(taskId, {
        completion: 'KEY_DEACTIVATED',
        evidence: 'Deactivated on the laptop',
        keyDisposition: 'RETURN_TO_STORE',
      })
      .expect(200);
    expect(await keysOf(lot.lotId)).toMatchObject([{ status: 'IN_STORE', assignment_id: null }]);
    await h.ctx.sql.query('UPDATE license_lots SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      lot.lotId,
      otherIt.employeeId,
    ]);

    await evidenceAccess(grant.assignmentId, fileId, otherIt.accessToken, 200);
    await evidenceAccess(grant.assignmentId, fileId, h.it1.accessToken, 404);
    await evidenceAccess(grant.assignmentId, fileId, h.admin, 200);
  });

  it('VD-27 (a) refuses a personal email address', async () => {
    const sub = await subscription(1);
    const answer = await post(await line(sub), await evidence(), { accountIdentifier: 'a@gmail.com' }).expect(422);
    refuse(answer, 'ROLE_RIGHT.PERSONAL_ACCOUNT');
    await expectNoAssignment(sub);
  });

  it('VD-27 (b) stores the trimmed company email address', async () => {
    const answer = await post(await k2(1), await evidence(), { accountIdentifier: '  a.ceo@acme.vn ' }).expect(201);
    const { assignmentId } = h.dataOf<RoleRightItem>(answer);
    const { rows } = await h.ctx.sql.query<{ account_identifier: string }>(
      'SELECT account_identifier FROM license_assignments WHERE id = $1',
      [assignmentId],
    );
    expect(rows).toEqual([{ account_identifier: 'a.ceo@acme.vn' }]);
  });

  it.each([
    {
      example: 'a',
      createSource: async () => {
        const sub = await subscription(1);
        return { source: await line(sub), planId: await h.planOf(sub) };
      },
    },
    { example: 'b', createSource: () => k4(1, 1) },
  ])('VD-28 ($example) refuses a source for a retired application', async ({ createSource }) => {
    const { source, planId } = await createSource();
    await h.ctx.sql.query(
      `UPDATE applications SET catalog_status = 'RETIRED', retired_at = now()
       WHERE id = (SELECT application_id FROM plans WHERE id = $1)`,
      [planId],
    );
    refuse(await post(source, await evidence()).expect(409), 'ROLE_RIGHT.SOURCE_NOT_POOL', {
      reason: 'APPLICATION_RETIRED',
    });
  });

  describe('role end and renewal carry', () => {
    const NEXT_PERIOD = '2027-01-01';
    const adminAuth = () => ({ Authorization: `Bearer ${h.admin}` });
    const roleOf = (account: ApiAccount, role: 'EMPLOYEE' | 'SPENDING_APPROVER') =>
      changeRoleTo(h.ctx, h.admin, account.employeeId, role);
    const sweep = (day = TODAY) => h.ctx.app.get(RoleRightEndService).sweep(new Date(`${day}T05:00:00.000Z`));
    const tasksOf = async (id: string) =>
      (
        await h.ctx.sql.query<{ id: string; status: string; source: string; due_on: string | null }>(
          `SELECT id, status::text, revocation_source::text AS source, to_char(due_on, 'YYYY-MM-DD') AS due_on
             FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' ORDER BY created_at, id`,
          [id],
        )
      ).rows;
    const reasonsOf = async (taskId: string) =>
      (
        await h.ctx.sql.query<{ source: string; reference_kind: string; reference_id: string; withdrawn: boolean }>(
          `SELECT source::text, reference_kind, reference_id, withdrawn_at IS NOT NULL AS withdrawn
             FROM provisioning_task_reasons WHERE task_id = $1 ORDER BY source::text`,
          [taskId],
        )
      ).rows;
    const roleEndedReason = (id: string) => ({
      source: 'ROLE_ENDED',
      reference_kind: 'ROLE_RIGHT',
      reference_id: id,
      withdrawn: false,
    });
    const grantK2 = async (beneficiary = approver, subscriptionId?: string) => {
      const source = subscriptionId ? await line(subscriptionId) : await k2(1);
      const fileId = await evidence();
      const granted = await post(source, fileId, { beneficiary: beneficiary.employeeId }).expect(201);

      return { ...h.dataOf<RoleRightItem>(granted), fileId };
    };
    const renewableSubscription = async () =>
      declareSubscription(h.ctx, h.it1.accessToken, {
        planId: await h.plan('K2', 'PER_SEAT'),
        kind: 'TERM',
        billingCycle: 'ANNUAL',
        purchasedQuantity: 1,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        noticeDeadline: '2026-12-25',
        unitPrice: { amount: '1000000', currency: 'VND' },
      });
    const renew = (subscriptionId: string) =>
      request(h.server())
        .post('/api/v1/subscription-renewals')
        .set(h.as(h.it1))
        .send({
          subscriptionId,
          choice: 'RENEW',
          proposedQuantity: 1,
          outcome: 'AS_DECIDED',
          nextPeriod: {
            purchasedQuantity: 1,
            unitPrice: { amount: '1000000', currency: 'VND' },
            billingCycle: 'ANNUAL',
            startDate: NEXT_PERIOD,
            endDate: '2027-12-31',
            autoRenew: false,
            allowsMidTermReduction: false,
          },
        });
    const successorOf = async (originId: string) =>
      (
        await h.ctx.sql.query<{
          id: string;
          subscription_id: string;
          role_right: boolean;
          role_right_origin_id: string | null;
          role_right_lot_id: string | null;
          granted_on: string | null;
        }>(
          `SELECT id, subscription_id, role_right, role_right_origin_id, role_right_lot_id,
                  to_char(granted_on, 'YYYY-MM-DD') AS granted_on
             FROM license_assignments WHERE predecessor_id = $1`,
          [originId],
        )
      ).rows;
    const listChain = async (account: ApiAccount, originId: string) => {
      const answer = await request(h.server()).get(PATH).set(h.as(account)).query({ pageSize: 100 }).expect(200);

      return h
        .dataOf<{ items: RoleRightItem[] }>(answer)
        .items.filter((item) => item.evidenceOwnerAssignmentId === originId);
    };
    const grantForDeparture = async (code: string, carry = false) => {
      await roleOf(approver, 'EMPLOYEE');
      const account = await h.account(code, await h.person(code), 'EMPLOYEE');
      await roleOf(account, 'SPENDING_APPROVER');
      try {
        const subscriptionId = carry ? await renewableSubscription() : undefined;
        const origin = await grantK2(account, subscriptionId);
        if (subscriptionId) await renew(subscriptionId).expect(201);

        return { account, origin };
      } finally {
        await roleOf(account, 'EMPLOYEE');
      }
    };
    const departure = async (account: ApiAccount, assignmentId: string) => {
      const record = await request(h.server())
        .post('/api/v1/offboarding-cases')
        .set(adminAuth())
        .send({
          employeeId: account.employeeId,
          lastWorkingDay: TODAY,
          accessBlockMode: 'WITH_LAST_DAY',
          groundsNote: 'Approved departure decision',
        })
        .expect(201);
      const id = h.dataOf<{ id: string }>(record).id;
      pretendBusinessToday(h.ctx.app, '2026-12-21');
      const evidenceDocumentId = await insertPendingEvidence(h.ctx.sql, {
        organizationId: h.seed.organizationId,
        appUserId: h.it1.appUserId,
        purpose: 'ACCOUNT_LOCK_EVIDENCE',
      });
      const opened = await request(h.server())
        .post(`/api/v1/offboarding-cases/${id}/revocations`)
        .set(h.as(h.it1))
        .send({
          assignmentIds: [assignmentId],
          accountLock: { note: 'Company account locked', evidenceDocumentIds: [evidenceDocumentId] },
        })
        .expect(200);
      expect(h.dataOf(opened)).toMatchObject({ revocations: { created: 1, reasonAdded: 0 } });
      const taskId = await h.liveTaskOf(assignmentId);
      expect(taskId).not.toBeNull();

      return { id, taskId: taskId as string };
    };

    it('VD-19 opens one ROLE_ENDED task with its reason and deadline across two sweeps', async () => {
      const { assignmentId } = await grantK2();
      await roleOf(approver, 'EMPLOYEE');
      try {
        await sweep();
        const tasks = await tasksOf(assignmentId);
        const parameters = h.ctx.app.get(OperatingParametersApi);
        const days = Number(await parameters.getValue('REVOCATION_DUE_WORKING_DAYS'));
        const daysOff = await parameters.getNonWorkingDates(TODAY, '2027-01-31');
        expect(tasks).toMatchObject([
          { status: 'QUEUED', source: 'ROLE_ENDED', due_on: nthWorkingDayFrom(TODAY, days, daysOff) },
        ]);
        expect(await reasonsOf(tasks[0].id)).toEqual([roleEndedReason(assignmentId)]);
        await sweep();
        expect(await tasksOf(assignmentId)).toEqual(tasks);
        expect(await reasonsOf(tasks[0].id)).toEqual([roleEndedReason(assignmentId)]);
      } finally {
        await roleOf(approver, 'SPENDING_APPROVER');
      }
    });

    it('VD-20 leaves the role right and the Slack baseline alone after reappointment', async () => {
      const { assignmentId } = await grantK2();
      const slack = await h.subscription(1, 'K2', { startDate: '2026-01-01', endDate: '2027-02-01' });
      await h.ctx.sql.query(
        `UPDATE applications SET name = 'Slack' WHERE id = (SELECT application_id FROM plans WHERE id = $1)`,
        [await h.planOf(slack)],
      );
      const baseline = await h.seat({ subscriptionId: slack }, 'P1-APPROVER', '2026-12-01');
      await roleOf(approver, 'EMPLOYEE');
      await roleOf(approver, 'SPENDING_APPROVER');

      await sweep();

      expect(await tasksOf(assignmentId)).toEqual([]);
      expect(await tasksOf(baseline)).toEqual([]);
    });

    it('VD-21 carries the role right, reads evidence at the correct period, and sweeps only the successor', async () => {
      const subscriptionId = await renewableSubscription();
      const origin = await grantK2(approver, subscriptionId);
      await renew(subscriptionId).expect(201);
      const successors = await successorOf(origin.assignmentId);
      expect(successors).toMatchObject([
        { role_right: true, role_right_origin_id: origin.assignmentId, role_right_lot_id: null, granted_on: null },
      ]);
      const [next] = successors;
      expect(await h.assignmentRow(origin.assignmentId)).toMatchObject({ valid_until: NEXT_PERIOD });
      await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
        next.subscription_id,
        otherIt.employeeId,
      ]);
      await roleOf(approver, 'EMPLOYEE');
      try {
        expect(await listChain(h.it1, origin.assignmentId)).toMatchObject([
          { assignmentId: origin.assignmentId, grantedOn: origin.grantedOn },
        ]);
        expect(await listChain(otherIt, origin.assignmentId)).toEqual([]);
        await evidenceAccess(origin.assignmentId, origin.fileId, h.it1.accessToken, 200);
        await evidenceAccess(origin.assignmentId, origin.fileId, otherIt.accessToken, 404);

        await sweep();
        expect(await tasksOf(origin.assignmentId)).toEqual([]);
        expect(await tasksOf(next.id)).toMatchObject([{ source: 'ROLE_ENDED' }]);

        pretendBusinessToday(h.ctx.app, NEXT_PERIOD);
        expect(await listChain(otherIt, origin.assignmentId)).toMatchObject([
          { assignmentId: next.id, grantedOn: origin.grantedOn },
        ]);
        expect(await listChain(h.it1, origin.assignmentId)).toEqual([]);
        await evidenceAccess(origin.assignmentId, origin.fileId, otherIt.accessToken, 200);
        await evidenceAccess(origin.assignmentId, origin.fileId, h.it1.accessToken, 404);
      } finally {
        pretendBusinessToday(h.ctx.app, TODAY);
        await roleOf(approver, 'SPENDING_APPROVER');
      }
    });

    it('VD-22 adds ROLE_ENDED to a carried seat departure task and preserves it on departure cancellation', async () => {
      try {
        const { account: person, origin } = await grantForDeparture('P2-APPROVER-22', true);
        const [next] = await successorOf(origin.assignmentId);
        const { id, taskId } = await departure(person, next.id);
        await sweep('2026-12-21');
        expect(await tasksOf(next.id)).toMatchObject([{ id: taskId, source: 'DEPARTURE' }]);
        expect(await reasonsOf(taskId)).toEqual([
          { source: 'DEPARTURE', reference_kind: 'OFFBOARDING_CASE', reference_id: id, withdrawn: false },
          roleEndedReason(next.id),
        ]);

        await request(h.server())
          .post(`/api/v1/offboarding-cases/${id}/cancellation`)
          .set(adminAuth())
          .send({
            reason: 'Departure cancelled',
            groundsNote: 'Decision cancelling the departure',
          })
          .expect(200);
        expect(await reasonsOf(taskId)).toMatchObject([
          { source: 'DEPARTURE', withdrawn: true },
          roleEndedReason(next.id),
        ]);
        expect(await h.liveTaskOf(next.id)).toBe(taskId);
      } finally {
        pretendBusinessToday(h.ctx.app, TODAY);
        await roleOf(approver, 'SPENDING_APPROVER');
      }
    });

    it('VD-23 refuses to carry a seat with an open ROLE_ENDED task despite available capacity', async () => {
      const subscriptionId = await renewableSubscription();
      const { assignmentId } = await grantK2(approver, subscriptionId);
      await roleOf(approver, 'EMPLOYEE');
      try {
        await sweep();
        expect(await tasksOf(assignmentId)).toMatchObject([{ source: 'ROLE_ENDED' }]);
        pretendBusinessToday(h.ctx.app, '2026-12-26');
        const answer = await renew(subscriptionId).expect(409);
        refuse(answer, 'SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS', { seats: 1 });
        expect(await successorOf(assignmentId)).toEqual([]);
      } finally {
        pretendBusinessToday(h.ctx.app, TODAY);
        await roleOf(approver, 'SPENDING_APPROVER');
      }
    });

    it('VD-25 excludes a failed task by standing reason, then adds the reason to a live departure task', async () => {
      try {
        const { account: person, origin } = await grantForDeparture('P2-APPROVER-25');
        const { assignmentId } = origin;
        const { taskId: failed } = await h.open(assignmentId, 'DEPARTURE');
        await h.claim(failed).expect(200);
        await h.fail(failed, { reason: 'Provider error' }).expect(200);
        await h.closeFailed(failed, { reason: 'Will resolve out of band' }).expect(200);
        await h.ctx.sql.query(
          `INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role, reference_kind, reference_id)
           VALUES (gen_random_uuid(), $1, 'ROLE_ENDED', 'SYSTEM', 'ROLE_RIGHT', $2)`,
          [failed, assignmentId],
        );

        const candidates = () => h.ctx.app.get(AssignmentRepo).openRoleRights(null, 200);
        expect(await candidates()).not.toContainEqual({ id: assignmentId, employeeId: person.employeeId });
        const failedReasons = await reasonsOf(failed);
        await sweep();
        expect(await tasksOf(assignmentId)).toMatchObject([
          { id: failed, source: 'DEPARTURE', status: 'CLOSED_FAILED' },
        ]);
        expect(await reasonsOf(failed)).toEqual(failedReasons);

        const { taskId } = await departure(person, assignmentId);
        expect(await candidates()).toContainEqual({ id: assignmentId, employeeId: person.employeeId });
        await sweep('2026-12-21');
        expect(await reasonsOf(taskId)).toContainEqual(roleEndedReason(assignmentId));
        expect(
          (await tasksOf(assignmentId)).filter((task) => !['CLOSED_FAILED', 'CANCELLED'].includes(task.status)),
        ).toMatchObject([{ id: taskId, source: 'DEPARTURE' }]);
      } finally {
        pretendBusinessToday(h.ctx.app, TODAY);
        await roleOf(approver, 'SPENDING_APPROVER');
      }
    });
  });
});
