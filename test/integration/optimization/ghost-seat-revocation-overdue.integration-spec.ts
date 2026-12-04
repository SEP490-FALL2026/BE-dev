import { randomUUID } from 'node:crypto';
import { GhostSeatRevocationOverdueService } from '../../../src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.service';
import { GhostSeatWorld } from '../../support/ghost-seat-world';

const w = new GhostSeatWorld();

async function addTask(assignmentId: string, source: 'GHOST_SEAT' | 'TRANSFER', dueOn: string): Promise<string> {
  const id = randomUUID();
  await w.ctx.sql.query(
    `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
                                     revocation_source, due_on, default_responsible_employee_id)
     VALUES ($1, $2, $3, 'REVOKE', 'MANUAL', 3, true, $4, '2026-12-02', $5)`,
    [id, w.seed.organizationId, assignmentId, source, w.worldItAdmin.employeeId],
  );
  await addReason(id, source, dueOn);
  return id;
}

async function addReason(taskId: string, source: 'GHOST_SEAT' | 'TRANSFER' | 'DEPARTURE', dueOn: string) {
  await w.ctx.sql.query(
    `INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role, due_on)
     VALUES (gen_random_uuid(), $1, $2, 'SYSTEM', $3)`,
    [taskId, source, dueOn],
  );
}

describe('overdue notices for ghost seat revocations', () => {
  beforeAll(async () => w.startWorld(), 240000);
  afterAll(async () => w.stop());

  it('notifies the responsible IT Admin once on a working day for an overdue ghost-seat reason', async () => {
    const subscription = await w.worldSubscription(10);
    const cases = [];
    for (let index = 0; index < 4; index += 1) {
      const person = await w.personIn(`REVOVERDUE-${index}`, w.worldDepartment);
      cases.push(await w.seatOf(person, subscription));
    }
    await w.ctx.sql.query('UPDATE license_assignments SET owning_department_id = $2 WHERE id = $1', [
      cases[0],
      w.seed.departmentId,
    ]);
    const overdue = await addTask(cases[0], 'GHOST_SEAT', '2026-12-03');
    const departure = await addTask(cases[1], 'GHOST_SEAT', '2026-12-03');
    await addReason(departure, 'DEPARTURE', '2026-12-02');
    await addTask(cases[2], 'TRANSFER', '2026-12-03');
    await addTask(cases[3], 'GHOST_SEAT', '2026-12-07');

    const service = w.ctx.app.get(GhostSeatRevocationOverdueService);
    expect(await service.noticeOverdue(new Date('2026-12-05T04:00:00Z'))).toBe(0);
    const friday = new Date('2026-12-04T04:00:00Z');
    expect(await service.noticeOverdue(friday)).toBe(1);
    expect(await service.noticeOverdue(friday)).toBe(0);

    const notices = await w.ctx.sql.query<{ recipient_employee_id: string; params: { taskId: string; dueOn: string } }>(
      `SELECT recipient_employee_id, params FROM in_app_notifications WHERE code = 'GHOST_SEAT_REVOCATION_OVERDUE'`,
    );
    expect(notices.rows).toMatchObject([
      { recipient_employee_id: w.worldItAdmin.employeeId, params: { taskId: overdue, dueOn: '2026-12-03' } },
    ]);
  });
});
