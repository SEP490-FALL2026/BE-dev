import request from 'supertest';
import { GhostSeatRevocationOverdueService } from '../../../src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.service';
import { RevocationOverdueService } from '../../../src/modules/personnel/departure-deadline/revocation-overdue.service';
import { GhostSeatWorld } from '../../support/ghost-seat-world';
import { pretendBusinessToday } from '../../support/pretend-today';

const w = new GhostSeatWorld();
const groundsNote = 'Quyết định nghỉ việc dùng để kiểm tra hạn thu hồi';
const openDay = '2026-12-05';
const post = (path: string, token = w.worldItAdmin.account.accessToken) =>
  request(w.server()).post(path).set('Authorization', `Bearer ${token}`);

async function scenario(code: string, deadline?: string, cancelled = false) {
  const employeeId = await w.personIn(code, w.worldDepartment);
  const assignmentId = await w.seatOf(employeeId, await w.worldSubscription(10));
  let caseId: string | undefined;
  if (deadline) {
    pretendBusinessToday(w.ctx.app, '2026-12-01');
    caseId = w.dataOf<{ id: string }>(
      await post('/api/v1/offboarding-cases', w.admin)
        .send({
          employeeId,
          accessBlockMode: 'WITH_LAST_DAY',
          lastWorkingDay: deadline,
          groundsNote,
        })
        .expect(201),
    ).id;
    if (cancelled) {
      await post(`/api/v1/offboarding-cases/${caseId}/cancellation`, w.admin)
        .send({ groundsNote, reason: 'Nhân sự ở lại' })
        .expect(200);
    }
  }
  if (!deadline || cancelled) await w.leave(employeeId);
  const recommendationId = await w.seedRecommendation({ group: 'G2', state: 'OPEN', tier: 'ACTION', assignmentId });
  return { employeeId, caseId, assignmentId, recommendationId };
}

async function transferReason(assignmentId: string) {
  await w.ctx.sql.query(
    `WITH task AS (
      INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, max_attempts,
                                      created_by_system, revocation_source, due_on)
      VALUES (gen_random_uuid(), $1, $2, 'REVOKE', 'MANUAL', 3, true, 'TRANSFER', '2026-12-01')
      RETURNING id
    )
    INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role, due_on)
    SELECT gen_random_uuid(), id, 'TRANSFER', 'SYSTEM', '2026-12-01' FROM task`,
    [w.seed.organizationId, assignmentId],
  );
}

async function reclaim(recommendationId: string) {
  pretendBusinessToday(w.ctx.app, openDay);
  const { taskId } = w.dataOf<{ taskId: string }>(
    await post(`/api/v1/ghost-seat-recommendations/${recommendationId}/reclaim`).expect(200),
  );
  const { rows } = await w.ctx.sql.query<{
    due_on: string | null;
    reason_due: string | null;
    not_before: string | null;
  }>(
    `SELECT task.due_on::text, reason.due_on::text AS reason_due, reason.not_before::text
     FROM provisioning_tasks task JOIN provisioning_task_reasons reason ON reason.task_id = task.id
     WHERE task.id = $1 AND reason.reference_kind = 'GHOST_SEAT_RECOMMENDATION'`,
    [taskId],
  );
  return { taskId, ...rows[0] };
}

async function reminders(day: string, employeeId: string) {
  pretendBusinessToday(w.ctx.app, day);
  const now = new Date(`${day}T04:00:00Z`);
  const cases = w.ctx.app.get(RevocationOverdueService);
  const tasks = w.ctx.app.get(GhostSeatRevocationOverdueService);
  for (const service of [cases, tasks, tasks, cases]) await service.noticeOverdue(now);
  const { rows } = await w.ctx.sql.query<{ code: string; recipient: string }>(
    `SELECT code, recipient_employee_id AS recipient FROM in_app_notifications
     WHERE params->>'employeeId' = $1 AND event_key LIKE $2
       AND code IN ('REVOCATION_OVERDUE', 'REVOCATION_TASK_OVERDUE', 'GHOST_SEAT_REVOCATION_OVERDUE')`,
    [employeeId, `%:${day}`],
  );
  return rows;
}

function expectCaseReminders(rows: Awaited<ReturnType<typeof reminders>>) {
  expect(rows).toEqual(expect.arrayContaining([{ code: 'REVOCATION_OVERDUE', recipient: w.worldItAdmin.employeeId }]));
  expect(rows.every((row) => row.code === 'REVOCATION_OVERDUE')).toBe(true);
  expect(new Set(rows.map((row) => row.recipient)).size).toBe(rows.length);
}

describe('board departure revocation timing and reminders (PostgreSQL)', () => {
  beforeAll(async () => w.startWorld(), 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => w.stop());

  it('VD-G6 inherits a past case deadline and allows the case alone to remind each recipient', async () => {
    const holder = await scenario('E-D6-G6', '2026-12-03');
    const { taskId, ...timing } = await reclaim(holder.recommendationId);
    expect(timing).toEqual({ due_on: '2026-12-03', reason_due: '2026-12-03', not_before: null });
    const response = await request(w.server())
      .get('/api/v1/provisioning-tasks')
      .set('Authorization', `Bearer ${w.worldItAdmin.account.accessToken}`)
      .query({ overdue: true, pageSize: 100 })
      .expect(200);
    const page = w.dataOf<{ items: { id: string }[] }>(response);
    expect(page.items.map((task) => task.id)).toContain(taskId);
    expectCaseReminders(await reminders('2026-12-07', holder.employeeId));
  });

  it.each([
    ['VD-G6b', 'E-D6-G6B', undefined, false],
    ['VD-G6c without a live case', 'E-D6-G6C', '2026-12-03', true],
  ] as const)('%s uses five working days and the task reminder', async (_vd, code, deadline, cancelled) => {
    const holder = await scenario(code, deadline, cancelled);
    const { due_on, reason_due, not_before } = await reclaim(holder.recommendationId);
    expect({ due_on, reason_due, not_before }).toEqual({
      due_on: '2026-12-11',
      reason_due: '2026-12-11',
      not_before: null,
    });
    expect(await reminders('2026-12-07', holder.employeeId)).toEqual([]);
    const notices = await reminders('2026-12-14', holder.employeeId);
    expect(notices).toContainEqual({ code: 'REVOCATION_TASK_OVERDUE', recipient: w.worldItAdmin.employeeId });
    expect(notices.filter((notice) => notice.recipient === w.worldItAdmin.employeeId)).toHaveLength(1);
    expect(notices.every((notice) => notice.code === 'REVOCATION_TASK_OVERDUE')).toBe(true);
  });

  it.each([
    ['VD-G6c with two reasons', 'E-D6-G6CT', '2026-12-03', true],
    ['VD-G6d', 'E-D6-G6D', '2026-12-10', false],
  ] as const)(
    '%s retains the earlier transfer deadline and routes reminders by case eligibility',
    async (_vd, code, deadline, caseLate) => {
      const holder = await scenario(code, deadline);
      await transferReason(holder.assignmentId);
      const { due_on, reason_due } = await reclaim(holder.recommendationId);
      expect(due_on).toBe('2026-12-01');
      expect(reason_due).toBe(deadline);
      const notices = await reminders('2026-12-07', holder.employeeId);
      if (caseLate) {
        expectCaseReminders(notices);
      } else {
        expect(notices).toEqual([{ code: 'REVOCATION_TASK_OVERDUE', recipient: w.worldItAdmin.employeeId }]);
      }
    },
  );
});
