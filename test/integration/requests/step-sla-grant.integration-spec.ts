import request from 'supertest';
import { assignmentIdOf, importSeats } from '../../support/builders/seat.builder';
import { insertProvisioningEvidenceFor } from '../../support/evidence-file';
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
  let paidSubId: string;
  let paidPlan: string;
  let superAdmin: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    freePlan = await h.plan('K5');
    paidSubId = await h.subscription(50);
    paidPlan = await h.planOf(paidSubId);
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

  const completeGrantTask = async (
    taskId: string,
    route: 'internal-completion' | 'seat-completion' = 'internal-completion',
  ) =>
    request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/${route}`)
      .set(h.as(h.it1))
      .send({ evidence: 'Done', evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, h.it1)] })
      .expect(200);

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
    await completeGrantTask(taskId);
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

  it('M-2: excludes RENEWAL and CANCELLED requests in SQL while still reminding EXECUTING requests', async () => {
    const unit = await scene(true);
    await h.budgetFor(unit, { total: 100_000_000_000 });
    await h.budgetFor(unit, { total: 100_000_000_000, year: h.next });

    const { employee_code: memberCode } = (
      await h.ctx.sql.query<{ employee_code: string }>(`SELECT employee_code FROM employees WHERE id = $1`, [
        unit.member.employeeId,
      ])
    ).rows[0];
    await importSeats(
      h.ctx,
      h.it1.accessToken,
      { subscriptionId: paidSubId },
      h.file([
        {
          employee_code: memberCode,
          account_identifier: `${memberCode.toLowerCase()}@acme.vn`,
          granted_on: h.today(),
          expected_end_date: h.tomorrow(),
        },
      ]),
    );
    const assignmentId = await assignmentIdOf(h.ctx, { subscriptionId: paidSubId }, unit.member.employeeId);
    if (!assignmentId) throw new Error(`missing seat for ${memberCode}`);

    const renewalRes = await request(h.server())
      .post('/api/v1/access-requests/renewals')
      .set(h.as(unit.member.account))
      .send({ assignmentId, extensionMonths: 3, businessReason: 'Grant SLA renewal exclusion test' })
      .expect(201);
    const renewalId = h.dataOf<{ request: { id: string } }>(renewalRes).request.id;
    await h.decide(renewalId, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.setPayments(renewalId, { amount: 5_000_000 });
    await h.sendOn([renewalId], unit.head.account).expect(201);
    await h.decideSpend(renewalId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    expect(await h.state(renewalId)).toBe('AWAITING_EXECUTION');
    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2 WHERE id = $1`, [renewalId, at(0, '09:00')]);
    await h.ctx.sql.query(
      `UPDATE access_request_steps SET decided_at = $2 WHERE request_id = $1 AND kind = 'SPEND_APPROVAL'`,
      [renewalId, at(0, '09:00')],
    );

    const cancelledId = await approvedAt(unit, at(0, '09:00'));
    await h.ctx.sql.query(
      `UPDATE access_requests SET state = 'CANCELLED', cancelled_at = $2, cancel_cause = 'SYSTEM_BENEFICIARY_LEFT' WHERE id = $1`,
      [cancelledId, at(1, '09:00')],
    );

    const executingId = await approvedAt(unit, at(0, '09:00'));
    await createGrantTask(executingId).expect(201);
    expect(await h.state(executingId)).toBe('EXECUTING');

    await sweepOn(3, '10:00');

    expect(await h.remindersOf(renewalId)).toEqual([]);
    expect(await h.remindersOf(cancelledId)).toEqual([]);
    expect(await h.remindersOf(executingId)).toHaveLength(1);
  });

  it('M-2: skips sweeping on an organization holiday and shifts dueOn across the holiday', async () => {
    const unit = await scene(true);
    const holiday = day(7); // Next Monday
    await h.dayOff(holiday, 'Org Holiday');
    try {
      // Approved Friday (day 4) with N=2: Monday (day 7) is a holiday -> Tue (day 8), Wed (day 9) = dueOn.
      const id = await approvedAt(unit, at(4, '09:00'));

      const holidaySweep = await sweepOn(7, '10:00');
      expect(holidaySweep.workingDay).toBe(false);
      expect(await h.remindersOf(id)).toEqual([]);

      await sweepOn(9, '15:00'); // Wednesday = dueOn -> not overdue yet
      expect(await h.remindersOf(id)).toEqual([]);

      await sweepOn(10, '10:00'); // Thursday = 1 working day overdue
      const [notice] = (await h.noticesOf(h.it1.employeeId, 'GRANT_SLA_REMINDER')).filter((n) => n.subject_id === id);
      expect(notice.params).toMatchObject({
        requestId: id,
        dueOn: day(9),
        overdueWorkingDays: 1,
      });
    } finally {
      await h.ctx.sql.query(`DELETE FROM non_working_dates WHERE date = $1::date`, [holiday]);
    }
  });

  it('M-2 & M-4: writes one reminder for GROUP_GRANT and counts only pending-grant lines in beneficiaryCount', async () => {
    const unit = await scene(true);
    await h.budgetFor(unit, { total: 100_000_000_000 });
    await h.budgetFor(unit, { total: 100_000_000_000, year: h.next });
    const p1 = await h.staff(unit.department, `GS-G1-${counter}`);
    const p2 = await h.staff(unit.department, `GS-G2-${counter}`);
    const p3 = await h.staff(unit.department, `GS-G3-${counter}`);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = current_date WHERE id = ANY($1::uuid[])`, [
      [p1.employeeId, p2.employeeId, p3.employeeId],
    ]);

    const sent = h.dataOf<{ request: { id: string } }>(
      await request(h.server())
        .post('/api/v1/group-requests')
        .set(h.as(unit.head.account))
        .send({
          planId: paidPlan,
          lines: [{ employeeId: p1.employeeId }, { employeeId: p2.employeeId }, { employeeId: p3.employeeId }],
          businessReason: 'Group grant SLA test',
        })
        .expect(201),
    ).request;
    await h.sendOn([sent.id], unit.head.account).expect(201);
    await request(h.server())
      .post(`/api/v1/access-requests/${sent.id}/line-spend-decisions`)
      .set(h.as(h.boss.account))
      .send(
        h.checklists.withYes('1.7', {
          lines: [
            { employeeId: p1.employeeId, decision: 'APPROVE' },
            { employeeId: p2.employeeId, decision: 'APPROVE' },
            { employeeId: p3.employeeId, decision: 'REJECT', reason: 'Not needed' },
          ],
        }),
      )
      .expect(200);
    expect(await h.state(sent.id)).toBe('AWAITING_EXECUTION');

    // Complete p1's grant task so only p2 remains awaiting grant (p1=COMPLETED, p2=APPROVED, p3=SPEND_REJECTED).
    const created = await request(h.server())
      .post('/api/v1/provisioning-tasks')
      .set(h.as(h.it1))
      .send({ requestId: sent.id, beneficiaryEmployeeId: p1.employeeId, subscriptionId: paidSubId })
      .expect(201);
    await completeGrantTask(h.dataOf<{ task: { id: string } }>(created).task.id, 'seat-completion');
    expect(await h.state(sent.id)).toBe('EXECUTING');

    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2 WHERE id = $1`, [sent.id, at(0, '09:00')]);
    await h.ctx.sql.query(
      `UPDATE access_request_steps SET decided_at = $2 WHERE request_id = $1 AND kind = 'SPEND_APPROVAL'`,
      [sent.id, at(0, '09:00')],
    );

    await sweepOn(3, '10:00'); // Thursday: 1 working day overdue

    const reminders = await h.remindersOf(sent.id);
    expect(reminders).toHaveLength(1);
    const [notice] = (await h.noticesOf(h.it1.employeeId, 'GRANT_SLA_REMINDER')).filter(
      (n) => n.subject_id === sent.id,
    );
    expect(notice.params).toMatchObject({
      requestId: sent.id,
      dueOn: day(2),
      overdueWorkingDays: 1,
      beneficiaryCount: 1,
    });
  });

  it('M-6: does not send GRANT_SLA_REMINDER while waiting on employee revision, and reminds once back at IT', async () => {
    const unit = await scene(true);
    const sent = await h.sent(unit.member, freePlan);
    await h.decide(sent.id, { decision: 'RETURN', reason: 'Clarify scope' }, unit.head.account).expect(200);
    expect(await h.state(sent.id)).toBe('AWAITING_REQUESTER_REVISION');

    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = $2 WHERE id = $1`, [sent.id, at(0, '09:00')]);

    // Waiting on employee (requester) -> no GRANT_SLA_REMINDER even past 2 working days from submission.
    await sweepOn(3, '10:00');
    expect(await h.remindersOf(sent.id)).toEqual([]);

    // Employee resubmits and head approves -> back at IT (AWAITING_EXECUTION).
    await request(h.server())
      .post(`/api/v1/access-requests/${sent.id}/resubmission`)
      .set(h.as(unit.member.account))
      .send({ replyNote: 'Updated project scope' })
      .expect(200);
    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    expect(await h.state(sent.id)).toBe('AWAITING_EXECUTION');

    // Approved on Thursday (day 3) -> due Monday (day 7); Tuesday (day 8) is 1 working day overdue.
    await h.ctx.sql.query(
      `UPDATE access_request_steps SET decided_at = $2 WHERE request_id = $1 AND kind = 'NEED' AND state = 'APPROVED'`,
      [sent.id, at(3, '09:00')],
    );

    await sweepOn(8, '10:00');
    const reminders = await h.remindersOf(sent.id);
    expect(reminders).toHaveLength(1);
    const [notice] = (await h.noticesOf(h.it1.employeeId, 'GRANT_SLA_REMINDER')).filter(
      (n) => n.subject_id === sent.id,
    );
    expect(notice.params).toMatchObject({
      requestId: sent.id,
      dueOn: day(7),
      overdueWorkingDays: 1,
    });
  });
});
