import request from 'supertest';
import { TransactionRunner, TransientDatabaseError } from '../../../src/infrastructure/database/transaction-runner';
import { ProvisioningGrantPlanner } from '../../../src/modules/licensing/provisioning/tasks/provisioning-grant-planner.service';
import { ProvisioningGrantTaskService } from '../../../src/modules/licensing/provisioning/tasks/provisioning-grant-task.service';
import { waitForLockWaiters } from '../../support/lock-wait';
import { OffboardingHarness } from '../../support/offboarding-harness';

const h = new OffboardingHarness();

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, wait };
}

describe('#150 IT handover and grant on the same subscription', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-G9 retries the victim when handover holds the IT Admin and the grant holds the subscription', async () => {
    const subscriptionId = await h.subscription(10, 'K2');
    const planId = await h.planOf(subscriptionId);
    const from = await h.departmentWithHead('P-G9-FROM');
    const to = await h.departmentWithHead('P-G9-TO');
    const mover = await h.worker(from.department, 'G9-MOVER', ['IT_ADMIN']);
    const successor = await h.worker(to.department, 'G9-SUCCESSOR', ['IT_ADMIN']);
    const employee = await h.worker(to.department, 'G9-HOLDER');
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      subscriptionId,
      mover.employeeId,
    ]);
    const transfer = await h.moveToday(mover, to.department);
    await h.setItAdminInCharge(to.department, mover);
    await h.budgetFor(to, { total: 500_000_000, held: 0, spent: 0 });
    const sent = await h.sent(employee, planId, { termMonths: 1 });
    await h.decide(sent.id, { decision: 'APPROVE' }, to.head.account).expect(200);
    await h.setPayments(sent.id, { amount: 5_000_000 });
    await h.sendOn([sent.id], to.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const beforeInsert = gate();
    const allowInsert = gate();
    const taskWriter = h.ctx.app.get(ProvisioningGrantTaskService);
    const insert = taskWriter.insertAndClaim.bind(taskWriter);
    let inserts = 0;
    jest.spyOn(taskWriter, 'insertAndClaim').mockImplementation(async (tx, actor, facts) => {
      if (++inserts === 1) {
        expect(facts.defaultResponsibleEmployeeId).toBe(mover.employeeId);
        beforeInsert.open();
        await allowInsert.wait;
      }
      return insert(tx, actor, facts);
    });
    const runner = h.ctx.app.get(TransactionRunner);
    const run = runner.run.bind(runner);
    const states: string[] = [];
    jest.spyOn(runner, 'run').mockImplementation(async (...args) => {
      try {
        return await run(...args);
      } catch (error) {
        if (error instanceof TransientDatabaseError && error.sqlState) states.push(error.sqlState);
        throw error;
      }
    });
    const plans = jest.spyOn(h.ctx.app.get(ProvisioningGrantPlanner), 'plan');

    const granted = Promise.resolve(h.grant({ requestId: sent.id, subscriptionId }, mover.account));
    void granted.catch(() => undefined);
    let handedOver: Promise<request.Response> | undefined;
    try {
      await Promise.race([
        beforeInsert.wait,
        granted.then(({ status, body }) => {
          throw new Error(`Grant ended before writing the task: ${status} ${JSON.stringify(body)}`);
        }),
      ]);
      handedOver = Promise.resolve(
        request(h.server())
          .post(`/api/v1/department-transfers/${transfer.id}/it-admin-handover`)
          .set(h.as(h.sa))
          .send({ toItAdminEmployeeId: successor.employeeId }),
      );
      void handedOver.catch(() => undefined);
      const handoverEnded = handedOver.then(({ status, body }) => {
        throw new Error(`Handover ended before waiting for the subscription: ${status} ${JSON.stringify(body)}`);
      });
      await Promise.race([waitForLockWaiters(h.ctx.sql, 1), handoverEnded]);
    } finally {
      allowInsert.open();
      await Promise.allSettled(handedOver ? [granted, handedOver] : [granted]);
    }

    const [grant, handover] = await Promise.all([granted, handedOver]);
    expect(states).toEqual(['40P01']);
    expect([grant.status, grant.body]).toEqual([201, expect.anything()]);
    expect(handover?.status).toBe(200);
    expect(plans).toHaveBeenCalledTimes(inserts);
    expect([1, 2]).toContain(inserts);
    const { task } = h.dataOf<{ task: { id: string } }>(grant);
    const audits = await h.ctx.sql.query<{ action: string }>(
      `SELECT action FROM audit_events
       WHERE (resource_id = $1 AND action IN ('PROVISIONING_TASK.CREATED', 'PROVISIONING_TASK.CLAIMED'))
          OR (resource_id = $2 AND action = 'DEPARTMENT_TRANSFER.IT_ADMIN_HANDED_OVER')
       ORDER BY action`,
      [task.id, transfer.id],
    );
    expect(audits.rows.map(({ action }) => action)).toEqual([
      'DEPARTMENT_TRANSFER.IT_ADMIN_HANDED_OVER',
      'PROVISIONING_TASK.CLAIMED',
      'PROVISIONING_TASK.CREATED',
    ]);
    const { rows } = await h.ctx.sql.query(
      `SELECT (SELECT count(*)::int FROM provisioning_tasks WHERE request_id = $1) AS tasks,
              (SELECT count(*)::int FROM in_app_notifications WHERE subject_id = $2 AND code = 'IT_ADMIN_HANDOVER_RECEIVED') AS notices,
              (SELECT responsible_it_admin_employee_id FROM subscriptions WHERE id = $3) AS responsible`,
      [sent.id, transfer.id, subscriptionId],
    );
    expect(rows).toEqual([{ tasks: 1, notices: 1, responsible: successor.employeeId }]);
  }, 45000);
});
