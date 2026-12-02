import request from 'supertest';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SlaHarness } from '../../support/sla-harness';
import type { Unit } from '../../support/spend-harness';

const h = new SlaHarness();
const GRANT_SLA = 'GRANT_SLA_WORKING_DAYS';

/** First Monday of March in `h.next` (relative future year so org fixtures are active and tests never rot on year rollover). */
const MONDAY = ((): string => {
  const date = new Date(`${h.next}-03-01T00:00:00.000Z`);
  while (date.getUTCDay() !== 1) date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
})();

const day = (offset: number): string => {
  const date = new Date(`${MONDAY}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);

  return date.toISOString().slice(0, 10);
};
const at = (offset: number, localTime: string): Date => new Date(`${day(offset)}T${localTime}:00.000+07:00`);

describe('grant SLA reminders and task due_on over PostgreSQL (TC-1007)', () => {
  let freePlan: string;
  let superAdmin: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    freePlan = await h.plan('K5');
    superAdmin = (
      await h.ctx.sql.query<{ employee_id: string }>(
        `SELECT u.employee_id FROM app_users u JOIN role_grants g ON g.app_user_id = u.id
          WHERE g.role = 'SUPER_ADMIN' AND g.revoked_at IS NULL`,
      )
    ).rows[0].employee_id;
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const scene = async (withItAdmin = true): Promise<Unit> => {
    counter += 1;
    const unit = await h.departmentWithHead(`P-GS${counter}`);
    if (withItAdmin) {
      await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    }

    return unit;
  };

  /** An approved K5 request waiting for provisioning, whose approval moment is `approvedAt`. */
  const approvedAt = async (unit: Unit, moment: Date): Promise<string> => {
    const sent = await h.sent(unit.member, freePlan);
    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    expect(await h.state(sent.id)).toBe('AWAITING_EXECUTION');
    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2 WHERE id = $1`, [sent.id, moment]);
    await h.ctx.sql.query(`UPDATE access_request_steps SET decided_at = $2 WHERE request_id = $1 AND kind = 'NEED'`, [
      sent.id,
      moment,
    ]);

    return sent.id;
  };

  const sweepOn = async (offset: number, localTime = '10:00') => {
    const clock = pretendBusinessToday(h.ctx.app, day(offset));
    try {
      return await h.sweepAt(at(offset, localTime));
    } finally {
      clock.mockRestore();
    }
  };

  const createGrantTask = (requestId: string) =>
    request(h.server()).post('/api/v1/provisioning-tasks').set(h.as(h.it1)).send({ requestId });

  const completeGrantTask = (taskId: string) =>
    request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/complete`)
      .set(h.as(h.it1))
      .send({ evidence: 'Done' });

  it('T5: reminds the department IT Admin on the first overdue working day, writes GRANT reminder + audit, and sends no mail', async () => {
    const unit = await scene(true);
    const id = await approvedAt(unit, at(0, '09:00')); // Monday -> due Wednesday (day 2)
    const mailsBefore = await h.emailRows();

    const result = await sweepOn(3, '10:00'); // Thursday (1 working day overdue)

    expect(result.workingDay).toBe(true);
    expect(result.grantsReminded).toBeGreaterThanOrEqual(1);
    const [reminder, ...more] = await h.remindersOf(id);
    expect(more).toEqual([]);
    expect(reminder).toMatchObject({
      subject_kind: 'GRANT',
      step_kind: null,
      sequence: 1,
      holder_employee_id: null,
      age_working_days: 3,
      overdue_working_days: 1,
    });
    expect(reminder.recipients).toEqual([{ employee_id: h.it1.employeeId, role: 'HOLDER' }]);
    const [notice] = (await h.noticesOf(h.it1.employeeId, 'GRANT_SLA_REMINDER')).filter((n) => n.subject_id === id);
    expect(notice.params).toEqual({
      requestId: id,
      dueOn: day(2),
      overdueWorkingDays: 1,
      reminderNumber: 1,
      departmentId: unit.department.id,
      beneficiaryCount: 1,
      cause: null,
    });
    expect(
      (await h.noticesOf(unit.member.employeeId, 'GRANT_SLA_REMINDER')).filter((n) => n.subject_id === id),
    ).toEqual([]);
    expect((await h.noticesOf(unit.head.employeeId, 'GRANT_SLA_REMINDER')).filter((n) => n.subject_id === id)).toEqual(
      [],
    );
    expect(await h.emailRows()).toBe(mailsBefore);
    const [event] = await h.audit('ACCESS_REQUEST.GRANT_SLA_REMINDED', id);
    expect(event).toMatchObject({ actor_kind: 'SYSTEM', after: { subjectKind: 'GRANT', stepKind: null } });
  });

  it('T6: sweeping twice on the same working day writes only one reminder', async () => {
    const unit = await scene(true);
    const id = await approvedAt(unit, at(0, '09:00'));

    await sweepOn(3, '10:00');
    await sweepOn(3, '15:00');

    expect(await h.remindersOf(id)).toHaveLength(1);
  });

  it('T7: notifies the Super Admin with role SUPER_ADMIN and cause NO_HOLDER when the department has no usable IT Admin', async () => {
    const unit = await scene(false);
    const id = await approvedAt(unit, at(0, '09:00'));

    const result = await sweepOn(3, '10:00');

    expect(result.failed).toBe(0);
    const [reminder] = await h.remindersOf(id);
    expect(reminder.recipients).toEqual([{ employee_id: superAdmin, role: 'SUPER_ADMIN' }]);
    const [notice] = (await h.noticesOf(superAdmin, 'GRANT_SLA_REMINDER')).filter((n) => n.subject_id === id);
    expect(notice.params).toMatchObject({
      requestId: id,
      dueOn: day(2),
      overdueWorkingDays: 1,
      cause: 'NO_HOLDER',
    });
  });

  it('T8: sends no reminder on dueOn itself or on a non-working day', async () => {
    const unit = await scene(true);
    const id = await approvedAt(unit, at(0, '09:00')); // due Wednesday (day 2)

    await sweepOn(2, '18:00'); // Wednesday = dueOn -> not overdue yet
    expect(await h.remindersOf(id)).toEqual([]);

    const weekend = await sweepOn(5, '10:00'); // Saturday -> non-working day
    expect(weekend.workingDay).toBe(false);
    expect(await h.remindersOf(id)).toEqual([]);
  });

  it('T9: sends no reminder once the grant task has completed before the sweep', async () => {
    const unit = await scene(true);
    const id = await approvedAt(unit, at(0, '09:00'));

    const created = await createGrantTask(id).expect(201);
    const taskId = h.dataOf<{ task: { id: string } }>(created).task.id;
    await completeGrantTask(taskId).expect(200);
    expect(await h.state(id)).toBe('COMPLETED');

    await sweepOn(3, '10:00');
    expect(await h.remindersOf(id)).toEqual([]);
  });

  it('T10: uses the parameter value effective at the approval moment when Super Admin changes GRANT_SLA_WORKING_DAYS afterwards', async () => {
    const unit = await scene(true);
    const before = await approvedAt(unit, at(0, '09:00')); // Monday with N=2 -> due Wednesday (day 2)
    await h.parameterFrom(GRANT_SLA, 4, at(1, '08:00')); // Tuesday 08:00 -> N=4
    try {
      const after = await approvedAt(unit, at(1, '09:00')); // Tuesday with N=4 -> due Monday next week (day 7)

      await sweepOn(3, '10:00'); // Thursday: before is overdue, after is not

      expect(await h.remindersOf(before)).toHaveLength(1);
      expect(await h.remindersOf(after)).toEqual([]);
    } finally {
      await h.parameterFrom(GRANT_SLA, 2, at(1, '12:00'));
    }
  });

  it('T11: claimForGrant sets provisioning_tasks.due_on and GET /provisioning-tasks?overdue=true returns the task once past dueOn', async () => {
    const unit = await scene(true);
    const id = await approvedAt(unit, at(0, '09:00')); // Monday -> due Wednesday (day 2)

    const created = await createGrantTask(id).expect(201);
    const taskId = h.dataOf<{ task: { id: string } }>(created).task.id;

    const row = (
      await h.ctx.sql.query<{ due_on: string | null }>(`SELECT due_on::text FROM provisioning_tasks WHERE id = $1`, [
        taskId,
      ])
    ).rows[0];
    expect(row.due_on).toBe(day(2));

    const onDueDay = pretendBusinessToday(h.ctx.app, day(2));
    try {
      const res = await request(h.server())
        .get('/api/v1/provisioning-tasks')
        .query({ overdue: 'true', pageSize: 100 })
        .set(h.as(h.it1))
        .expect(200);
      const ids = h.dataOf<{ items: { id: string }[] }>(res).items.map((item) => item.id);
      expect(ids).not.toContain(taskId);
    } finally {
      onDueDay.mockRestore();
    }

    const overdueDay = pretendBusinessToday(h.ctx.app, day(3));
    try {
      const res = await request(h.server())
        .get('/api/v1/provisioning-tasks')
        .query({ overdue: 'true', pageSize: 100 })
        .set(h.as(h.it1))
        .expect(200);
      const ids = h.dataOf<{ items: { id: string }[] }>(res).items.map((item) => item.id);
      expect(ids).toContain(taskId);
    } finally {
      overdueDay.mockRestore();
    }
  });

  it('I-1: starts grant SLA from NEED NOT_REQUIRED decided_at after head loss, not submitted_at', async () => {
    const unit = await scene(true);
    const sent = await h.sent(unit.member, freePlan);
    expect(await h.state(sent.id)).toBe('PENDING');

    await h.vacateHead(unit.department.id).expect(200);
    expect(await h.state(sent.id)).toBe('AWAITING_EXECUTION');

    const step = (
      await h.ctx.sql.query<{ state: string; decided_at: Date | null }>(
        `SELECT state::text, decided_at FROM access_request_steps WHERE request_id = $1 AND kind = 'NEED'`,
        [sent.id],
      )
    ).rows[0];
    expect(step.state).toBe('NOT_REQUIRED');
    expect(step.decided_at).not.toBeNull();

    // Submitted on Monday (day 0), need step ended NOT_REQUIRED 5 working days later on next Monday (day 7).
    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2 WHERE id = $1`, [sent.id, at(0, '09:00')]);
    await h.ctx.sql.query(`UPDATE access_request_steps SET decided_at = $2 WHERE request_id = $1 AND kind = 'NEED'`, [
      sent.id,
      at(7, '09:00'),
    ]);

    await sweepOn(7, '15:00');
    expect(await h.remindersOf(sent.id)).toEqual([]);

    const created = await createGrantTask(sent.id).expect(201);
    const taskId = h.dataOf<{ task: { id: string } }>(created).task.id;
    const taskRow = (
      await h.ctx.sql.query<{ due_on: string | null }>(`SELECT due_on::text FROM provisioning_tasks WHERE id = $1`, [
        taskId,
      ])
    ).rows[0];
    expect(taskRow.due_on).toBe(day(9)); // day 7 (Mon) + 2 working days = day 9 (Wed)

    await sweepOn(10, '10:00'); // day 10 (Thu) = 1 working day overdue
    const reminders = await h.remindersOf(sent.id);
    expect(reminders).toHaveLength(1);
    expect(reminders[0].overdue_working_days).toBe(1);
  });
});
