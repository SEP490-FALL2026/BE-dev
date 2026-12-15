import { randomUUID } from 'node:crypto';
import { GhostSeatRevocationOverdueService } from '../../../src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.service';
import { GhostSeatWorld } from '../../support/ghost-seat-world';

const w = new GhostSeatWorld();
type Source = 'GHOST_SEAT' | 'RETURN' | 'DEPARTURE' | 'PLAN_SWITCH';

async function addTask(assignmentId: string, source: Source, dueOn: string): Promise<string> {
  const id = randomUUID();
  await w.ctx.sql.query(
    `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
                                     revocation_source, due_on, default_responsible_employee_id)
     VALUES ($1, $2, $3, 'REVOKE', 'MANUAL', 3, true, $4, $5, $6)`,
    [id, w.seed.organizationId, assignmentId, source, dueOn, w.worldItAdmin.employeeId],
  );
  await addReason(id, source, dueOn);
  return id;
}

async function addReason(taskId: string, source: Source, dueOn: string) {
  await w.ctx.sql.query(
    `INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role, due_on)
     VALUES (gen_random_uuid(), $1, $2, 'SYSTEM', $3)`,
    [taskId, source, dueOn],
  );
}

const noticeOn = (day: string) =>
  w.ctx.app.get(GhostSeatRevocationOverdueService).noticeOverdue(new Date(`${day}T04:00:00Z`));

async function noticesOn(taskId: string, day: string) {
  const { rows } = await w.ctx.sql.query<{ code: string; recipient_employee_id: string; params: { dueOn: string } }>(
    `SELECT code, recipient_employee_id, params FROM in_app_notifications WHERE event_key = $1`,
    [`GHOST_SEAT_REVOCATION_OVERDUE:${taskId}:${day}`],
  );
  return rows;
}

async function auditsOn(taskId: string, day: string) {
  const { rows } = await w.ctx.sql.query<{ actor_kind: string }>(
    `SELECT actor_kind FROM audit_events
       WHERE action = 'PROVISIONING_TASK.REVOCATION_OVERDUE' AND resource_id = $1 AND correlation_id = $2`,
    [taskId, `GHOST_SEAT_REVOCATION_OVERDUE:${taskId}:${day}`],
  );
  return rows;
}

describe('overdue revocation task reminders', () => {
  beforeAll(async () => w.startWorld(), 240000);
  afterAll(async () => w.stop());

  // B-7, B-7b, B-8, B-10
  it('reminds IT once per working day for open tasks, including tasks waiting for retry', async () => {
    const subscription = await w.worldSubscription(10);
    const [queuedSeat, retrySeat, completedSeat, currentSeat] = await w.fillSeats(subscription, 4, 'REVOVERDUE');
    const queued = await addTask(queuedSeat, 'RETURN', '2026-12-17');
    const retry = await addTask(retrySeat, 'RETURN', '2026-12-17');
    const completed = await addTask(completedSeat, 'RETURN', '2026-12-17');
    const current = await addTask(currentSeat, 'GHOST_SEAT', '2026-12-18');
    await w.ctx.sql.query(
      `UPDATE provisioning_tasks SET status = 'RETRY_SCHEDULED', failure_kind = 'TRANSIENT', attempts = 1,
         last_error = 'timeout', next_retry_at = '2026-12-19T00:00:00Z' WHERE id = $1`,
      [retry],
    );
    await w.ctx.sql.query(
      `UPDATE provisioning_tasks SET status = 'IN_PROGRESS', claimed_by_app_user_id = $2,
         claimed_at = '2026-12-17T03:00:00Z' WHERE id = $1`,
      [completed, w.it1.appUserId],
    );
    await w.ctx.sql.query(
      `UPDATE provisioning_tasks SET status = 'COMPLETED', completed_by_app_user_id = $2,
         completed_at = '2026-12-17T04:00:00Z', evidence = 'done', completion = 'ACCOUNT_REMOVED' WHERE id = $1`,
      [completed, w.it1.appUserId],
    );

    const friday = '2026-12-18';
    expect(await noticeOn(friday)).toBe(2);
    expect(await noticeOn(friday)).toBe(0);
    expect(await noticesOn(queued, friday)).toMatchObject([
      { code: 'REVOCATION_TASK_OVERDUE', recipient_employee_id: w.it1.employeeId, params: { dueOn: '2026-12-17' } },
    ]);
    expect(await auditsOn(queued, friday)).toEqual([{ actor_kind: 'SYSTEM' }]);
    expect(await noticesOn(retry, friday)).toMatchObject([{ code: 'REVOCATION_TASK_OVERDUE' }]);
    expect(await noticesOn(completed, friday)).toEqual([]);
    expect(await noticesOn(current, friday)).toEqual([]);

    expect(await noticeOn('2026-12-19')).toBe(0);
    expect(await noticesOn(queued, '2026-12-19')).toEqual([]);
    await noticeOn('2026-12-21');
    expect(await noticesOn(queued, '2026-12-21')).toMatchObject([{ code: 'REVOCATION_TASK_OVERDUE' }]);
  });

  // B-9, B-29b
  it('leaves departure reminders to the case and uses the general code when only the return is late', async () => {
    const subscription = await w.worldSubscription(10);
    const [departingSeat, mixedSeat] = await w.fillSeats(subscription, 2, 'REVMIXED');
    const departure = await addTask(departingSeat, 'RETURN', '2026-12-11');
    await addReason(departure, 'DEPARTURE', '2026-12-11');
    const mixed = await addTask(mixedSeat, 'RETURN', '2026-12-11');
    await addReason(mixed, 'GHOST_SEAT', '2026-12-21');
    const monday = '2026-12-14';

    await noticeOn(monday);
    expect(await noticesOn(departure, monday)).toEqual([]);
    expect(await auditsOn(departure, monday)).toEqual([]);
    expect(await noticesOn(mixed, monday)).toMatchObject([
      { code: 'REVOCATION_TASK_OVERDUE', params: { dueOn: '2026-12-11' } },
    ]);
  });

  // B-29, B-30
  it('keeps the legacy code for a late ghost-seat reason and reminds on plan switches', async () => {
    const subscription = await w.worldSubscription(10);
    const [mixedSeat, switchedSeat] = await w.fillSeats(subscription, 2, 'REVSWITCH');
    const mixed = await addTask(mixedSeat, 'GHOST_SEAT', '2026-12-15');
    await addReason(mixed, 'RETURN', '2026-12-18');
    const switched = await addTask(switchedSeat, 'PLAN_SWITCH', '2026-12-15');
    const wednesday = '2026-12-16';

    await noticeOn(wednesday);
    expect(await noticesOn(mixed, wednesday)).toMatchObject([
      { code: 'GHOST_SEAT_REVOCATION_OVERDUE', params: { dueOn: '2026-12-15' } },
    ]);
    expect(await noticesOn(switched, wednesday)).toMatchObject([
      { code: 'REVOCATION_TASK_OVERDUE', params: { dueOn: '2026-12-15' } },
    ]);
  });
});
