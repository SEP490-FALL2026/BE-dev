import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { SystemActor } from '../../../src/modules/licensing/public/licensing.types';
import { RevocationHarness } from '../../support/revocation-harness';

const h = new RevocationHarness();
const SYSTEM: SystemActor = { kind: 'SYSTEM', correlationId: 'test-revocation-task-opened' };

interface InboxItemWire {
  code: string;
  subject: { id: string } | null;
  message: string;
  params: Record<string, unknown>;
  target: { operationId: string } | null;
}

describe('REVOCATION_TASK_OPENED in-app notice (integration, real PostgreSQL)', () => {
  let k2: string;
  let counter = 0;
  const code = () => `E-RTO-${(counter += 1)}`;

  const noticesForTask = async (taskId: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id, params FROM in_app_notifications
          WHERE code = 'REVOCATION_TASK_OPENED' AND subject_id = $1`,
        [taskId],
      )
    ).rows;

  const inboxOf = async (auth: string | Parameters<typeof h.as>[0]): Promise<InboxItemWire[]> => {
    const res = await request(h.server())
      .get('/api/v1/notifications')
      .set(typeof auth === 'string' ? { Authorization: `Bearer ${auth}` } : h.as(auth))
      .set('Accept-Language', 'vi')
      .expect(200);
    return h.dataOf<{ items: InboxItemWire[] }>(res).items;
  };

  beforeAll(async () => {
    await h.start();
    k2 = await h.subscription(60, 'K2');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('notifies the IT Admin in charge for RETURN, includes employee code and target, and does not resend when adding a second reason', async () => {
    const personCode = code();
    const assignmentId = await h.seat({ subscriptionId: k2 }, personCode);
    const opened = await h.open(assignmentId, 'RETURN', {
      actor: SYSTEM,
      decision: { referenceKind: 'RETURN_REQUEST', referenceId: randomUUID() },
    });

    const items = await inboxOf(h.it1);
    const notice = items.find((i) => i.code === 'REVOCATION_TASK_OPENED' && i.subject?.id === opened.taskId);
    expect(notice).toBeDefined();
    expect(notice?.params.source).toBe('RETURN');
    expect(notice?.params.audience).toBe('IT_ADMIN');
    expect(notice?.target?.operationId).toBe('provisioningTaskGet');
    expect(notice?.message).toContain(`(${personCode})`);
    expect(notice?.message).toContain('nhân viên trả quyền');

    // Adding another reason to the live task does not emit a second REVOCATION_TASK_OPENED.
    await h.open(assignmentId, 'GHOST_SEAT', {
      actor: SYSTEM,
      decision: { referenceKind: 'REVIEW', referenceId: randomUUID() },
    });
    expect(await noticesForTask(opened.taskId)).toHaveLength(1);
  });

  it('passes notBefore on GHOST_SEAT and skips notification when the sole acting IT Admin is the actor (I-3)', async () => {
    const ghostSeat = await h.seat({ subscriptionId: k2 }, code());
    const ghostTask = await h.open(ghostSeat, 'GHOST_SEAT', {
      actor: SYSTEM,
      timing: { notBefore: '2026-12-20' },
      decision: { referenceKind: 'REVIEW', referenceId: randomUUID() },
    });
    const ghostNotices = await noticesForTask(ghostTask.taskId);
    expect(ghostNotices).toHaveLength(1);
    expect(ghostNotices[0].recipient_employee_id).toBe(h.it1.employeeId);
    expect(ghostNotices[0].params.source).toBe('GHOST_SEAT');
    expect(ghostNotices[0].params.notBefore).toBe('2026-12-20');

    const selfSeat = await h.seat({ subscriptionId: k2 }, code());
    const selfTask = await h.open(selfSeat, 'GHOST_SEAT', {
      actor: h.actorOf(h.it1),
      decision: { referenceKind: 'REVIEW', referenceId: randomUUID() },
    });
    expect(await noticesForTask(selfTask.taskId)).toEqual([]);
  });

  it('falls back to the Super Admin with departmentItSubstituteList target when the department has no usable IT Admin', async () => {
    const seatId = await h.seat({ subscriptionId: k2 }, code());
    await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = NULL WHERE id = $1`, [h.seed.departmentId]);
    try {
      const opened = await h.open(seatId, 'RETURN', {
        actor: SYSTEM,
        decision: { referenceKind: 'RETURN_REQUEST', referenceId: randomUUID() },
      });
      const items = await inboxOf(h.admin);
      const notice = items.find((i) => i.code === 'REVOCATION_TASK_OPENED' && i.subject?.id === opened.taskId);
      expect(notice).toBeDefined();
      expect(notice?.params.audience).toBe('SUPER_ADMIN');
      expect(notice?.target?.operationId).toBe('departmentItSubstituteList');
    } finally {
      await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = $1 WHERE id = $2`, [
        h.it1.employeeId,
        h.seed.departmentId,
      ]);
    }
  });
});
