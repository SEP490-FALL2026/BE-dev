import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();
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

  const completeGrant = (taskId: string, evidence: string) =>
    request(h.server()).post(`/api/v1/provisioning-tasks/${taskId}/complete`).set(h.as(h.it1)).send({ evidence });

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
    expect(revTasks.rows[0]?.due_on).not.toBeNull();
    expect(revTasks.rows[0]?.sources).toContain('PLAN_SWITCH');

    const audits = await h.ctx.sql.query<{ after: { mode?: string; revocationTaskId?: string } }>(
      `SELECT "after" FROM audit_events WHERE resource_id = $1 AND action = 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED'`,
      [switchReqId],
    );
    expect(audits.rows).toHaveLength(1);
    expect(audits.rows[0]?.after.mode).toBe('REVOKE_AFTER_GRANT');
    expect(audits.rows[0]?.after.revocationTaskId).toBe(revTasks.rows[0]?.id);
  });

  it('AC-7: appends PLAN_SWITCH source to an existing open revocation task without opening a second task', async () => {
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

  it('AC-11: refuses granting a plan switch onto the same subscription as the source right (409)', async () => {
    const { emp, oldAssignmentId } = await seedOldSeat('PSP-AC11');
    const switchReqId = await readySwitchRequest(emp, oldAssignmentId);
    await h.ctx.sql.query(`UPDATE access_requests SET plan_id = $1 WHERE id = $2`, [planOld, switchReqId]);
    const response = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: switchReqId, subscriptionId: subOld });
    expect(response.status).toBe(409);
    expect(h.codeOf(response)).toBe('PROVISIONING.SWITCH_SAME_SUBSCRIPTION');
  });

  it('AC-17: 10x concurrent switch grant completion and departure revocation never deadlock (0 40P01)', async () => {
    const licensing = h.ctx.app.get(LicensingApi);
    const runner = h.ctx.app.get(TransactionRunner);

    for (let i = 0; i < 10; i += 1) {
      const { emp, oldAssignmentId } = await seedOldSeat(`PSP-LO-${i}`);
      const switchReqId = await readySwitchRequest(emp, oldAssignmentId);
      const taskId = await openAndClaimGrant(switchReqId, subNew);

      const [grantResult, departureResult] = await Promise.all([
        completeGrant(taskId, `new-${i}`),
        runner.run((tx) =>
          licensing.openRevocation(tx, SYSTEM, {
            assignmentId: oldAssignmentId,
            source: 'DEPARTURE',
            decision: { decidedRole: 'SYSTEM', referenceKind: 'DEPARTURE', referenceId: randomUUID() },
            timing: { dueOn: h.today() },
          }),
        ),
      ]);

      expect(grantResult.status).toBe(200);
      expect(departureResult.taskId).toBeTruthy();

      const revTasks = await revocationsOf(oldAssignmentId);
      expect(revTasks.rows).toHaveLength(1);
      expect(revTasks.rows[0]?.sources).toEqual(expect.arrayContaining(['DEPARTURE', 'PLAN_SWITCH']));
    }
  }, 120000);
});
