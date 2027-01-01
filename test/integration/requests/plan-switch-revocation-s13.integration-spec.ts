import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { addWorkingDays } from '../../../src/core/working-days';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness(24);
const SYSTEM = { kind: 'SYSTEM' as const, correlationId: randomUUID() };
const NO_COMM = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

describe('S13 plan-switch revocation notification due date (integration, PostgreSQL)', () => {
  let dept: Department;
  let planOld: string;
  let planNew: string;
  let subOld: string;
  let subNew: string;

  beforeAll(async () => {
    await h.start();
    dept = await h.departmentWithUnit('P-S13A');
    const exec = await h.departmentWithUnit('P-S13E');
    const head = await h.staff(dept, 'S13-H1');
    const boss = await h.staff(exec, 'S13-C1');
    await h.makeHead(dept, head);
    await h.makeHead(exec, await h.staff(exec, 'S13-H2'));
    await h.setRole('SPENDING_APPROVER', boss);
    await h.setItAdminInCharge(dept, { employeeId: h.it1.employeeId, account: h.it1 });

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('SwitchS13App'),
      kind: 'SAAS',
      vendorName: h.unique('SwitchS13Vendor'),
      dataSensitivity: 'LOW',
      communication: NO_COMM,
    });
    planOld = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('S13OldPlan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planNew = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('S13NewPlan'),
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
      purchasedQuantity: 20,
    });
    subNew = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: planNew,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '700000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 20,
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

  const completePlanSwitchGrant = async (emp: Person, switchFromAssignmentId: string): Promise<string> => {
    const reqRes = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(emp.account))
      .send({
        planId: planNew,
        businessReason: 'Switch plan S13',
        termMonths: 6,
        switchFromAssignmentId,
      })
      .expect(201);
    const requestId = h.dataOf<{ request: { id: string } }>(reqRes).request.id;
    await h.ctx.sql.query(`UPDATE access_requests SET state = 'AWAITING_EXECUTION' WHERE id = $1`, [requestId]);

    const grantRes = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId, subscriptionId: subNew })
      .expect(201);
    const grantTaskId = h.dataOf<{ task: { id: string } }>(grantRes).task.id;
    await request(h.server()).post(`/api/v1/provisioning-tasks/${grantTaskId}/claim`).set(h.as(h.it1)).expect(200);
    await h.complete(grantTaskId, { evidence: 'new plan granted' }).expect(200);
    return requestId;
  };

  const planSwitchDueOnToday = async () => {
    const today = h.today();
    const parameters = h.ctx.app.get(OperatingParametersApi);
    const nonWorking = await parameters.getNonWorkingDates(today, addDays(today, 14));
    return addWorkingDays(today, 2, nonWorking);
  };

  const holderNoticeOf = async (employeeId: string, requestId: string) => {
    const { rows } = await h.ctx.sql.query<{ params: { dueOn?: string; taskId?: string } }>(
      `SELECT params FROM in_app_notifications
        WHERE recipient_employee_id = $1
          AND code = 'PLAN_SWITCH_OLD_PLAN_REVOKING'
          AND event_key = $2`,
      [employeeId, `PLAN_SWITCH_OLD_PLAN_REVOKING:${requestId}`],
    );
    return rows;
  };

  const taskDueOnOf = async (assignmentId: string) => {
    const { rows } = await h.ctx.sql.query<{ id: string; due_on: string | null }>(
      `SELECT id, due_on::text FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [assignmentId],
    );
    return rows;
  };

  it('VD-S13a reports the earlier existing revocation dueOn in PLAN_SWITCH_OLD_PLAN_REVOKING without changing DB dueOn', async () => {
    const { emp, oldAssignmentId } = await seedOldSeat('S13A-EMP');
    const earlierDueOn = h.today();
    const computedPlanSwitchDueOn = await planSwitchDueOnToday();
    expect(earlierDueOn < computedPlanSwitchDueOn).toBe(true);

    const licensing = h.ctx.app.get(LicensingApi);
    const runner = h.ctx.app.get(TransactionRunner);
    const prior = await runner.run((tx) =>
      licensing.openRevocation(tx, SYSTEM, {
        assignmentId: oldAssignmentId,
        source: 'RETURN',
        decision: { decidedRole: 'SYSTEM', referenceKind: 'RETURN_REQUEST', referenceId: randomUUID() },
        timing: { dueOn: earlierDueOn },
      }),
    );
    expect(prior.dueOn).toBe(earlierDueOn);

    const requestId = await completePlanSwitchGrant(emp, oldAssignmentId);

    const notices = await holderNoticeOf(emp.employeeId, requestId);
    expect(notices).toHaveLength(1);
    expect(notices[0]?.params.dueOn).toBe(earlierDueOn);
    expect(notices[0]?.params.taskId).toBe(prior.taskId);

    const tasks = await taskDueOnOf(oldAssignmentId);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.due_on).toBe(earlierDueOn);
  });

  it('VD-S13c reports the earlier plan-switch dueOn when the existing revocation task has a later dueOn', async () => {
    const { emp, oldAssignmentId } = await seedOldSeat('S13C-EMP');
    const computedPlanSwitchDueOn = await planSwitchDueOnToday();
    const laterDueOn = addDays(computedPlanSwitchDueOn, 14);

    const licensing = h.ctx.app.get(LicensingApi);
    const runner = h.ctx.app.get(TransactionRunner);
    const prior = await runner.run((tx) =>
      licensing.openRevocation(tx, SYSTEM, {
        assignmentId: oldAssignmentId,
        source: 'RETURN',
        decision: { decidedRole: 'SYSTEM', referenceKind: 'RETURN_REQUEST', referenceId: randomUUID() },
        timing: { dueOn: laterDueOn },
      }),
    );
    expect(prior.dueOn).toBe(laterDueOn);

    const requestId = await completePlanSwitchGrant(emp, oldAssignmentId);

    const notices = await holderNoticeOf(emp.employeeId, requestId);
    expect(notices).toHaveLength(1);
    expect(notices[0]?.params.dueOn).toBe(computedPlanSwitchDueOn);
    expect(notices[0]?.params.taskId).toBe(prior.taskId);

    const tasks = await taskDueOnOf(oldAssignmentId);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.due_on).toBe(computedPlanSwitchDueOn);
  });
});
