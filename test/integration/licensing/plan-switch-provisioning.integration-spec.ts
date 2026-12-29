import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addWorkingDays } from '../../../src/core/working-days';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness(24);
const SYSTEM = { kind: 'SYSTEM' as const, correlationId: randomUUID() };
const NO_COMM = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

describe('plan-switch provisioning & lock order (integration, PostgreSQL)', () => {
  let dept: Department;
  let planOld: string;
  let planNew: string;
  let subOld: string;
  let subNew: string;

  beforeAll(async () => {
    await h.start();
    dept = await h.departmentWithUnit('P-PSP');
    const exec = await h.departmentWithUnit('P-PSQ');
    const head = await h.staff(dept, 'PSP-H1');
    const boss = await h.staff(exec, 'PSQ-C1');
    await h.makeHead(dept, head);
    await h.makeHead(exec, await h.staff(exec, 'PSQ-H1'));
    await h.setRole('SPENDING_APPROVER', boss);
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('SwitchProvApp'),
      kind: 'SAAS',
      vendorName: h.unique('SwitchProvVendor'),
      dataSensitivity: 'LOW',
      communication: NO_COMM,
    });
    planOld = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('OldPlan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planNew = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('NewPlan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    subOld = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planOld,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '500000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 30,
    });
    subNew = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planNew,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '700000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 30,
    });
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const seedOldSeat = async (code: string): Promise<{ emp: Person; oldAssignmentId: string }> => {
    const emp = await h.staff(dept, code);
    const email = `${code.toLowerCase()}@acme.vn`;
    await h.written({ subscriptionId: subOld }, [{ employee_code: code, account_identifier: email }]);
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM license_assignments WHERE employee_id = $1 AND plan_id = $2 AND valid_until IS NULL LIMIT 1`,
      [emp.employeeId, planOld],
    );
    return { emp, oldAssignmentId: rows[0].id };
  };

  const readySwitchRequest = async (emp: Person, switchFromAssignmentId: string): Promise<string> => {
    const res = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp.account))
      .send({
        planId: planNew,
        businessReason: 'Switch to new plan',
        termMonths: 6,
        switchFromAssignmentId,
      })
      .expect(201);
    const requestId = h.dataOf<{ request: { id: string } }>(res).request.id;
    await h.ctx.sql.query(`UPDATE access_requests SET state = 'AWAITING_EXECUTION' WHERE id = $1`, [requestId]);
    return requestId;
  };

  const openAndClaimGrant = async (requestId: string, subscriptionId: string): Promise<string> => {
    const grantRes = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId, subscriptionId })
      .expect(201);
    const taskId = h.dataOf<{ task: { id: string } }>(grantRes).task.id;
    await request(h.server()).post(`/api/v1/provisioning-tasks/${taskId}/claim`).set(h.as(h.it1)).expect(200);
    return taskId;
  };

  const completeGrant = (taskId: string, evidence: string) => h.complete(taskId, { evidence });

  const revocationsOf = (assignmentId: string) =>
    h.ctx.sql.query<{ id: string; status: string; due_on: string | null; sources: string[] }>(
      `SELECT pt.id, pt.status, pt.due_on::text,
              array_agg(pr.source::text ORDER BY pr.source) AS sources
         FROM provisioning_tasks pt
         JOIN provisioning_task_reasons pr ON pr.task_id = pt.id
        WHERE pt.assignment_id = $1 AND pt.kind = 'REVOKE'
        GROUP BY pt.id`,
      [assignmentId],
    );

  it('AC-6 & AC-14: opens one PLAN_SWITCH revocation task with due_on and writes audit after grant completes', async () => {
    const { emp, oldAssignmentId } = await seedOldSeat('PSP-AC6');
    const switchReqId = await readySwitchRequest(emp, oldAssignmentId);
    const taskId = await openAndClaimGrant(switchReqId, subNew);
    await completeGrant(taskId, 'new granted').expect(200);

    const revTasks = await revocationsOf(oldAssignmentId);
    expect(revTasks.rows).toHaveLength(1);
    expect(revTasks.rows[0]?.status).toBe('QUEUED');
    expect(revTasks.rows[0]?.due_on).toBe(addWorkingDays(h.today(), 2, new Set()));
    expect(revTasks.rows[0]?.sources).toContain('PLAN_SWITCH');

    const audits = await h.ctx.sql.query<{ after: { mode?: string; revocationTaskId?: string } }>(
      `SELECT "after" FROM audit_events WHERE resource_id = $1 AND action = 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED'`,
      [switchReqId],
    );
    expect(audits.rows).toHaveLength(1);
    expect(audits.rows[0]?.after.mode).toBe('REVOKE_AFTER_GRANT');
    expect(audits.rows[0]?.after.revocationTaskId).toBe(revTasks.rows[0]?.id);
  });

  it('AC-8: appends PLAN_SWITCH source to an existing open revocation task without opening a second task', async () => {
    const { emp, oldAssignmentId } = await seedOldSeat('PSP-AC7');
    const licensing = h.ctx.app.get(LicensingApi);
    const runner = h.ctx.app.get(TransactionRunner);
    await runner.run((tx) =>
      licensing.openRevocation(tx, SYSTEM, {
        assignmentId: oldAssignmentId,
        source: 'RETURN',
        decision: { decidedRole: 'SYSTEM', referenceKind: 'RETURN_REQUEST', referenceId: randomUUID() },
        timing: { dueOn: h.today() },
      }),
    );

    const switchReqId = await readySwitchRequest(emp, oldAssignmentId);
    const taskId = await openAndClaimGrant(switchReqId, subNew);
    await completeGrant(taskId, 'new granted').expect(200);

    const revTasks = await revocationsOf(oldAssignmentId);
    expect(revTasks.rows).toHaveLength(1);
    expect(revTasks.rows[0]?.sources).toEqual(expect.arrayContaining(['RETURN', 'PLAN_SWITCH']));
  });

  it('AC-11: opens an in-place plan switch onto a two-line subscription that also holds the source right (201)', async () => {
    const appMulti = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('SwitchMultiApp'),
      kind: 'SAAS',
      vendorName: h.unique('SwitchMultiVendor'),
      dataSensitivity: 'LOW',
      communication: NO_COMM,
    });
    const planA1 = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appMulti,
      name: h.unique('LineA1'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const planA2 = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appMulti,
      name: h.unique('LineA2'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const subMultiRes = await request(h.server())
      .post('/api/v1/subscriptions')
      .set(h.as(h.it1))
      .send({
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 1,
        startDate: '2026-01-05',
        lines: [
          { planId: planA1, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 10 },
          { planId: planA2, monthlyUnitPrice: { amount: '700000', currency: 'VND' }, quantity: 10 },
        ],
      })
      .expect(201);
    const subMultiId = h.dataOf<{ id: string }>(subMultiRes).id;

    const emp = await h.staff(dept, 'PSP-AC11');
    const { rows: seatRows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
          account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id)
       VALUES
         (gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4,
          'psp-ac11@acme.vn', 'psp-ac11@acme.vn', '2026-01-10'::date, 'ACTUAL', $5)
       RETURNING id`,
      [h.seed.organizationId, planA1, subMultiId, emp.employeeId, h.it1.appUserId],
    );
    const oldA1Id = seatRows[0].id;

    const reqRes = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp.account))
      .send({
        planId: planA2,
        businessReason: 'Switch from A1 to A2 on same multi-line sub',
        termMonths: 6,
        switchFromAssignmentId: oldA1Id,
      })
      .expect(201);
    const switchReqId = h.dataOf<{ request: { id: string } }>(reqRes).request.id;
    await h.ctx.sql.query(`UPDATE access_requests SET state = 'AWAITING_EXECUTION' WHERE id = $1`, [switchReqId]);

    const response = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: switchReqId, subscriptionId: subMultiId });
    expect(response.status).toBe(201);

    const { rows: newSeats } = await h.ctx.sql.query<{
      id: string;
      switch_source_assignment_id: string | null;
      granted_on: string | null;
    }>(
      `SELECT id, switch_source_assignment_id, granted_on::text FROM license_assignments WHERE employee_id = $1 AND plan_id = $2`,
      [emp.employeeId, planA2],
    );
    expect(newSeats).toHaveLength(1);
    expect(newSeats[0]?.switch_source_assignment_id).toBe(oldA1Id);
    expect(newSeats[0]?.granted_on).toBeNull();
  });

  it('AC-17: 10x concurrent switch grant completion and real MF-2 departure recording never deadlock (0 40P01)', async () => {
    for (let i = 0; i < 10; i += 1) {
      const { emp, oldAssignmentId } = await seedOldSeat(`PSP-LO-${i}`);
      const switchReqId = await readySwitchRequest(emp, oldAssignmentId);
      const taskId = await openAndClaimGrant(switchReqId, subNew);

      const [grantResult, departureResult] = await Promise.all([
        completeGrant(taskId, `new-${i}`),
        request(h.server())
          .post('/api/v1/offboarding-cases')
          .set('Authorization', `Bearer ${h.admin}`)
          .send({
            employeeId: emp.employeeId,
            accessBlockMode: 'BLOCK_NOW',
            groundsNote: `AC-17 concurrent departure ${i}`,
          }),
      ]);

      expect(departureResult.status).toBe(201);
      expect([200, 409]).toContain(grantResult.status);

      const caseId = h.dataOf<{ id: string }>(departureResult).id;
      const lockEvidenceId = await insertPendingEvidence(h.ctx.sql, {
        organizationId: h.seed.organizationId,
        appUserId: h.it1.appUserId,
        purpose: 'ACCOUNT_LOCK_EVIDENCE',
      });
      await request(h.server())
        .post(`/api/v1/offboarding-cases/${caseId}/revocations`)
        .set(h.as(h.it1))
        .send({ accountLock: { note: `AC-17 lock ${i}`, evidenceDocumentIds: [lockEvidenceId] } })
        .expect(200);

      const revTasks = await revocationsOf(oldAssignmentId);
      expect(revTasks.rows).toHaveLength(1);
      const [revocation] = revTasks.rows;
      expect(['CLOSED_FAILED', 'CANCELLED']).not.toContain(revocation.status);
      expect(revocation.sources).toContain('ABRUPT_DEPARTURE');
      if (grantResult.status === 200) {
        expect(revocation.sources).toContain('PLAN_SWITCH');
      } else {
        expect(h.codeOf(grantResult)).toBe('PROVISIONING.BENEFICIARY_DEPARTED');
      }
    }
  }, 120000);
});
