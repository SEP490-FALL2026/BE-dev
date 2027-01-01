import request from 'supertest';
import { SharedPoolLineAlertService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-alert.service';
import { StockIdleTaskRepo } from '../../../src/modules/budgets/stock-idle-task/stock-idle-task.repo';
import type { ApiAccount } from '../../support/api-accounts';
import { insertOpeningLot } from '../../support/builders/catalog.builder';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const h = new OffboardingHarness();

describe('hourly reassignment of stock idle tasks (integration, real PostgreSQL)', () => {
  const month = `${h.year}-02-01`;
  const dueOn = `${h.year}-03-10`;

  beforeAll(async () => {
    await h.start();
  }, 120_000);

  afterAll(async () => h.stop());

  async function pass(today: string) {
    const clock = pretendBusinessToday(h.ctx.app, today);
    try {
      await h.ctx.app.get(SharedPoolLineAlertService, { strict: false }).warnIdleRatioForMonth(month);
    } finally {
      clock.mockRestore();
    }
  }

  async function subscriptionWithTask(assignee: ApiAccount) {
    const subscriptionId = await h.subscription(8, 'K2');
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      subscriptionId,
      assignee.employeeId,
    ]);
    return { subscriptionId, taskId: await openTask('SUBSCRIPTION', subscriptionId, assignee) };
  }

  async function openTask(kind: 'SUBSCRIPTION' | 'LICENSE_LOT', subjectId: string, assignee: ApiAccount) {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO stock_idle_tasks
         (id, organization_id, subject_kind, subject_id, month, ratio_percent, assignee_employee_id, due_on, state, created_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 25, $5, $6, 'OPEN', now()) RETURNING id`,
      [h.seed.organizationId, kind, subjectId, month, assignee.employeeId, dueOn],
    );

    return rows[0].id;
  }

  const close = (taskId: string, by: ApiAccount) =>
    request(h.server())
      .post(`/api/v1/stock-idle-tasks/${taskId}/outcome`)
      .set(h.as(by))
      .send({ outcome: 'REDUCE_AT_NEXT_ADJUSTMENT', note: 'Review at renewal' })
      .expect(200);

  const changeResponsible = (subscriptionId: string, to: ApiAccount) =>
    request(h.server())
      .post(`/api/v1/subscriptions/${subscriptionId}/responsible-it-admin`)
      .set(h.as(h.sa))
      .send({ employeeId: to.employeeId, reason: 'New subscription owner' })
      .expect(200);

  const task = async (id: string) =>
    (
      await h.ctx.sql.query<{
        assignee_employee_id: string;
        state: string;
        due_on: string;
        done_by_employee_id: string | null;
      }>(`SELECT assignee_employee_id, state, due_on::text, done_by_employee_id FROM stock_idle_tasks WHERE id = $1`, [
        id,
      ])
    ).rows[0];

  const notices = async (id: string, code: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; event_key: string }>(
        `SELECT recipient_employee_id, event_key FROM in_app_notifications WHERE subject_id = $1 AND code = $2`,
        [id, code],
      )
    ).rows;

  const trail = async (id: string) =>
    (
      await h.ctx.sql.query<{ actor_kind: string; before: unknown; after: unknown }>(
        `SELECT actor_kind, "before", "after" FROM audit_events WHERE action = 'STOCK_IDLE_TASK.REASSIGNED' AND resource_id = $1`,
        [id],
      )
    ).rows;

  it('VD-N8a hands over two open tasks, tells the new assignee and keeps the completed task with its original assignee', async () => {
    const department = await h.departmentWithUnit('P-N8-HAND');
    const a = await h.worker(department, 'N8-HAND-A', ['IT_ADMIN']);
    const b = await h.worker(department, 'N8-HAND-B', ['IT_ADMIN']);
    const first = await subscriptionWithTask(a.account);
    const lotId = await insertOpeningLot(h.ctx, {
      planId: await h.plan('K4'),
      responsibleEmployeeId: a.employeeId,
      purchasedOn: `${h.year}-01-05`,
      quantity: 8,
      unitPriceMinor: 100_000n,
    });
    const lotTask = await openTask('LICENSE_LOT', lotId, a.account);
    const completed = await subscriptionWithTask(a.account);
    await close(completed.taskId, a.account);
    const departure = await h.recordedCase(a);
    await request(h.server())
      .post(`/api/v1/offboarding-cases/${departure.id}/it-admin-handover`)
      .set(h.as(h.sa))
      .send({ toItAdminEmployeeId: b.employeeId })
      .expect(200);

    await pass(dueOn);

    expect(await task(completed.taskId)).toMatchObject({
      assignee_employee_id: a.employeeId,
      done_by_employee_id: a.employeeId,
      state: 'DONE',
    });
    for (const taskId of [first.taskId, lotTask]) {
      expect(await task(taskId)).toMatchObject({ assignee_employee_id: b.employeeId, due_on: dueOn, state: 'OPEN' });
      expect(await notices(taskId, 'STOCK_IDLE_TASK_OPENED')).toEqual([
        { recipient_employee_id: b.employeeId, event_key: `stockIdleTaskOpened:${taskId}:${b.employeeId}` },
      ]);
      expect(await trail(taskId)).toEqual([
        {
          actor_kind: 'SYSTEM',
          before: { assigneeEmployeeId: a.employeeId },
          after: { assigneeEmployeeId: b.employeeId },
        },
      ]);
      await close(taskId, b.account);
    }
  });

  it('VD-N8b moves the overdue task after an individual owner change and reminds only the new assignee once', async () => {
    const department = await h.departmentWithUnit('P-N8-SINGLE');
    const c = await h.worker(department, 'N8-SINGLE-C', ['IT_ADMIN']);
    const { subscriptionId, taskId } = await subscriptionWithTask(h.it1);
    await changeResponsible(subscriptionId, c.account);
    const firstOverdueDay = `${h.year}-03-11`;

    await pass(firstOverdueDay);
    await pass(firstOverdueDay);

    expect(await task(taskId)).toMatchObject({ assignee_employee_id: c.employeeId, due_on: dueOn, state: 'OPEN' });
    expect(await notices(taskId, 'STOCK_IDLE_TASK_OVERDUE')).toEqual([
      { recipient_employee_id: c.employeeId, event_key: `stockIdleTaskOverdue:${taskId}:${firstOverdueDay}` },
    ]);
    expect(await notices(taskId, 'STOCK_IDLE_TASK_OPENED')).toHaveLength(1);
    expect(await trail(taskId)).toHaveLength(1);
    await close(taskId, c.account);
  });

  it('VD-N8c falls back to the Super Admin when the current owner no longer has the IT Admin role', async () => {
    const department = await h.departmentWithUnit('P-N8-FALLBACK');
    const c = await h.worker(department, 'N8-FALLBACK-C', ['IT_ADMIN']);
    const { subscriptionId, taskId } = await subscriptionWithTask(h.it1);
    await changeResponsible(subscriptionId, c.account);
    await h.ctx.sql.query(
      `UPDATE role_grants SET revoked_at = now() WHERE app_user_id = $1 AND role = 'IT_ADMIN' AND revoked_at IS NULL`,
      [c.account.appUserId],
    );

    await pass(dueOn);

    expect(await task(taskId)).toMatchObject({ assignee_employee_id: h.sa.employeeId });
  });

  it('GAP-5 retries a failed reassignment without notifying the previous assignee or delaying other tasks', async () => {
    const department = await h.departmentWithUnit('P-N8-RETRY');
    const current = await h.worker(department, 'N8-RETRY-B', ['IT_ADMIN']);
    const [failed, other] = [await subscriptionWithTask(h.it1), await subscriptionWithTask(h.it1)].sort((a, b) =>
      a.taskId.localeCompare(b.taskId),
    );
    await changeResponsible(failed.subscriptionId, current.account);
    await changeResponsible(other.subscriptionId, current.account);
    const repo = h.ctx.app.get(StockIdleTaskRepo, { strict: false });
    const reassign = repo.reassign.bind(repo);
    const interrupted = jest.spyOn(repo, 'reassign').mockImplementation((tx, id, ...args) => {
      if (id === failed.taskId) return Promise.reject(new Error('test reassignment interruption'));

      return reassign(tx, id, ...args);
    });
    const firstOverdueDay = `${h.year}-03-11`;
    try {
      await pass(firstOverdueDay);
    } finally {
      interrupted.mockRestore();
    }

    expect(await notices(failed.taskId, 'STOCK_IDLE_TASK_OVERDUE')).toEqual([]);
    const overdueFor = (taskId: string) => [
      { recipient_employee_id: current.employeeId, event_key: `stockIdleTaskOverdue:${taskId}:${firstOverdueDay}` },
    ];
    expect(await notices(other.taskId, 'STOCK_IDLE_TASK_OVERDUE')).toEqual(overdueFor(other.taskId));

    await pass(firstOverdueDay);

    expect(await notices(failed.taskId, 'STOCK_IDLE_TASK_OVERDUE')).toEqual(overdueFor(failed.taskId));
    expect(await notices(other.taskId, 'STOCK_IDLE_TASK_OVERDUE')).toEqual(overdueFor(other.taskId));
  });
});
