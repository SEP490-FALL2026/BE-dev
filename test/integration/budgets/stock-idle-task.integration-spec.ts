import request from 'supertest';
import { addWorkingDays } from '../../../src/core/working-days';
import { SharedPoolLineAlertService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-alert.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SpendHarness, type Unit } from '../../support/spend-harness';

const h = new SpendHarness();

interface TaskRow {
  id: string;
  subject_id: string;
  month: string;
  state: string;
  due_on: string;
  assignee_employee_id: string;
}

/**
 * The stock idle tasks on a real database (budget-lite H5): two subscriptions of the shared pool with one seat held of ten, so each is over the
 * threshold in an ended month. AC-15 (one task a subject and month, no new one while one is open, the others still opened in the same
 * pass), AC-16 (the reminder and the outcome under the row lock) and AC-17 (an open task stops no request).
 */
describe('stock idle tasks of the shared pool (integration, real PostgreSQL)', () => {
  let unit: Unit;
  let first: string;
  let second: string;
  let firstPlan: string;

  const pass = async (today: string, month: string) => {
    const clock = pretendBusinessToday(h.ctx.app, today);
    try {
      return await h.ctx.app.get(SharedPoolLineAlertService, { strict: false }).warnIdleRatioForMonth(month);
    } finally {
      clock.mockRestore();
    }
  };
  const tasks = async () =>
    (
      await h.ctx.sql.query<TaskRow>(
        `SELECT id, subject_id, month::text, state, due_on::text, assignee_employee_id FROM stock_idle_tasks ORDER BY month, subject_id`,
      )
    ).rows;
  const noticesOf = async (code: string) =>
    (await h.ctx.sql.query(`SELECT 1 FROM in_app_notifications WHERE code = $1`, [code])).rows.length;
  const taskOf = async (subjectId: string, month: string) => {
    const found = (await tasks()).find((task) => task.subject_id === subjectId && task.month === month);
    if (!found) throw new Error(`No task of ${subjectId} in ${month}.`);

    return found;
  };
  const seat = async (subscriptionId: string, employeeId: string) => {
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id, granted_on)
       SELECT gen_random_uuid(), e.organization_id, 'PERSONAL', 'REQUEST', s.plan_id, s.id, e.id, s.id || '@acme.vn',
              s.id || '@acme.vn', $3::date, 'ACTUAL', gen_random_uuid(), $3::date
         FROM employees e, subscriptions s WHERE e.id = $1 AND s.id = $2`,
      [employeeId, subscriptionId, `${h.year}-01-05`],
    );
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    unit = await h.departmentWithHead('P-STK');
    first = await h.subscription(10, 'K2');
    second = await h.subscription(10, 'K2');
    await h.ctx.sql.query(`UPDATE subscriptions SET responsible_it_admin_employee_id = $1 WHERE id = ANY($2::uuid[])`, [
      h.it1.employeeId,
      [first, second],
    ]);
    firstPlan = (await h.ctx.sql.query<{ plan_id: string }>(`SELECT plan_id FROM subscriptions WHERE id = $1`, [first]))
      .rows[0].plan_id;
    // The member sends the request of the last case for the plan of the first subscription, so the seat of that one is the head's.
    await seat(first, unit.head.account.employeeId);
    await seat(second, unit.member.account.employeeId);
  }, 120_000);

  afterAll(async () => {
    await h.stop();
  });

  it('opens one task a subject for the ended month, tells the IT Admin, sends no former alert and repeats nothing', async () => {
    await pass(`${h.year}-03-10`, `${h.year}-02-01`);

    const opened = await tasks();
    expect(opened.map((task) => task.subject_id).sort()).toEqual([first, second].sort());
    expect(opened.every((task) => task.state === 'OPEN' && task.assignee_employee_id === h.it1.employeeId)).toBe(true);
    // Five working days after the day of the pass (the harness sets no holiday).
    const dueOn = addWorkingDays(`${h.year}-03-10`, 5, new Set());
    expect(opened.map((task) => task.due_on)).toEqual([dueOn, dueOn]);
    expect(await noticesOf('STOCK_IDLE_TASK_OPENED')).toBe(2);
    expect(await noticesOf('IDLE_SEAT_COST_RATIO_HIGH')).toBe(0);

    await pass(`${h.year}-03-10`, `${h.year}-02-01`);

    expect(await tasks()).toHaveLength(2);
    expect(await noticesOf('STOCK_IDLE_TASK_OPENED')).toBe(2);
  });

  it('refuses another person and a second outcome, and records the one of the assignee', async () => {
    const task = await taskOf(second, `${h.year}-02-01`);
    const url = `/api/v1/stock-idle-tasks/${task.id}/outcome`;
    const body = { outcome: 'REDUCE_AT_NEXT_ADJUSTMENT', note: 'one seat less at the renewal' };

    // The Super Admin may call the route but the task is not theirs.
    const bySuperAdmin = { Authorization: `Bearer ${h.admin}` };
    const other = await request(h.server()).post(url).set(bySuperAdmin).send(body).expect(403);
    expect(h.codeOf(other)).toBe('STOCK_IDLE_TASK.NOT_ASSIGNEE');

    await request(h.server()).post(url).set(h.as(h.it1)).send(body).expect(200);
    const again = await request(h.server()).post(url).set(h.as(h.it1)).send(body).expect(409);
    expect(h.codeOf(again)).toBe('STOCK_IDLE_TASK.ALREADY_DONE');
    expect((await taskOf(second, `${h.year}-02-01`)).state).toBe('DONE');
  });

  it('opens no task while one is open, and still opens the one of the other subject in the same pass', async () => {
    await pass(`${h.year}-04-10`, `${h.year}-03-01`);

    const march = (await tasks()).filter((task) => task.month === `${h.year}-03-01`);
    expect(march.map((task) => task.subject_id)).toEqual([second]);
  });

  it('reminds the overdue task on its first day, not twice the same day, and again on a Monday', async () => {
    const due = (await taskOf(first, `${h.year}-02-01`)).due_on;
    const next = (days: number) =>
      new Date(Date.parse(`${due}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
    const overdueOfFirst = async () =>
      (
        await h.ctx.sql.query(
          `SELECT 1 FROM in_app_notifications WHERE code = 'STOCK_IDLE_TASK_OVERDUE' AND params->>'subjectId' = $1`,
          [first],
        )
      ).rows.length;
    const monday = [2, 3, 4, 5, 6, 7, 8].find((days) => new Date(`${next(days)}T00:00:00Z`).getUTCDay() === 1) ?? 7;

    await pass(next(1), `${h.year}-02-01`);
    await pass(next(1), `${h.year}-02-01`);
    expect(await overdueOfFirst()).toBe(1);

    await pass(next(monday), `${h.year}-02-01`);
    expect(await overdueOfFirst()).toBe(2);
  });

  it('stops no request for the plan of a subscription with an open task', async () => {
    expect((await taskOf(first, `${h.year}-02-01`)).state).toBe('OPEN');

    await expect(h.paidRequest(unit, firstPlan)).resolves.toEqual(expect.any(String));
  });
});
