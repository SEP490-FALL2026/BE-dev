import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { ApiAccount } from '../../support/api-accounts';
import { waitForLockWaiters } from '../../support/lock-wait';
import { ProvisioningHarness, type TaskWire } from '../../support/provisioning-harness';

const h = new ProvisioningHarness();

describe('what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL)', () => {
  let a1: ApiAccount;
  let a1Employee: string;
  let e5: string;
  let e7: string;
  let departmentId: string;

  const wire = (response: { body: unknown }): TaskWire => (response.body as { data: { task: TaskWire } }).data.task;
  const task = async (id: string): Promise<TaskWire> => wire(await h.getTask(id).expect(200));
  const assignment = async (id: string) =>
    (
      await h.ctx.sql.query<{ valid_until: string | null; failed_at: string | null; valid_from: string }>(
        `SELECT to_char(valid_until, 'YYYY-MM-DD') AS valid_until, to_char(valid_from, 'YYYY-MM-DD') AS valid_from,
                failed_at FROM license_assignments WHERE id = $1`,
        [id],
      )
    ).rows[0];
  const assignmentWire = async (subscriptionId: string) =>
    h.dataOf<{ items: { id: string; failedAt: string | null; validUntil: string | null; source: string }[] }>(
      await request(h.server())
        .get('/api/v1/license-assignments')
        .query({ subscriptionId })
        .set(h.as(h.it1))
        .expect(200),
    ).items;
  /** A grant made, the task moved to the connector, and a failure recorded: a task waiting for a decision. */
  const failed = async (
    kind: 'PERMANENT' | 'AUTHENTICATION' = 'PERMANENT',
    options: { employeeId?: string; quantity?: number; connector?: boolean } = {},
  ) => {
    const subscriptionId = await h.subscription(options.quantity ?? 5, 'K2');
    const made = await h.granted(options.employeeId ?? e5, await h.planOf(subscriptionId), { subscriptionId });
    if (options.connector !== false) {
      await h.makeConnector(made.id);
      await h.recordFailure(made.id, kind);
    } else {
      await h.claim(made.id).expect(200);
      await h.fail(made.id, { reason: 'could not be done' }).expect(200);
    }

    return { subscriptionId, id: made.id, assignmentId: made.assignmentId, requestId: made.requestId };
  };

  /**
   * What two IT Admins do to one task at the same moment, in a fixed order. Every action on a task locks the row of the task first
   * (`ProvisioningTaskRepo.lock`, `FOR UPDATE`, in the frame of the task), so that row is held in another connection and the
   * requests are sent one by one: each one is waiting for the lock (`waitForLockWaiters`) before the next is sent, the lock goes to
   * them in the order they queued, and each answer is the answer of its place in the queue. The lock is always released.
   */
  const queuedOnTask = async (taskId: string, sends: (() => request.Test)[]): Promise<request.Response[]> => {
    const holder = new Client({ connectionString: h.ctx.database.url });
    const pending: Promise<request.Response>[] = [];
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM provisioning_tasks WHERE id = $1 FOR UPDATE', [taskId]);
      for (const send of sends) {
        pending.push(send().then((response) => response));
        await waitForLockWaiters(h.ctx.sql, pending.length);
      }
      await holder.query('COMMIT');
      const answers: request.Response[] = [];
      for (const answer of pending) answers.push(await answer);

      return answers;
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
      await Promise.allSettled(pending);
    }
  };

  beforeAll(async () => {
    await h.start();
    const designer = await h.jobTitle('Designer');
    departmentId = (await h.department('P-DES', h.it1.employeeId)).id;
    h.gate.defaultDepartmentId = departmentId;
    a1Employee = await h.member('P-DES', 'E-A1', designer);
    a1 = await h.account('E-A1', a1Employee, 'IT_ADMIN');
    e5 = await h.member('P-DES', 'E-5', designer);
    e7 = await h.member('P-DES', 'E-7', designer);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('US-07-04 AC-8: retry puts the task back in the queue of the same channel, the failure gone, the seat still taken', async () => {
    const connector = await failed('PERMANENT', { quantity: 1 });
    const manual = await failed('PERMANENT', { connector: false });

    const again = wire(await h.retry(connector.id).expect(200));
    const alsoAgain = wire(await h.retry(manual.id).expect(200));

    expect(again).toMatchObject({
      status: 'QUEUED',
      channel: 'CONNECTOR',
      failureKind: null,
      failureReason: null,
      lastError: null,
      attempts: 0,
      nextRetryAt: null,
      availableDecisions: [],
    });
    expect(alsoAgain).toMatchObject({ status: 'QUEUED', channel: 'MANUAL', claimedBy: null, failureKind: null });
    expect(await h.freeSeats(connector.subscriptionId)).toBe(0);
    const events = await h.auditEvents('ProvisioningTask', connector.id);
    expect(events.at(-1)).toMatchObject({
      action: 'PROVISIONING_TASK.RETRY_REQUESTED',
      actor_app_user_id: h.it1.appUserId,
      before: { status: 'FAILED', attempts: 1 },
      after: { status: 'QUEUED', channel: 'CONNECTOR', failureKind: 'PERMANENT', selfExecuted: false },
    });
  });

  it('US-07-04 AC-9, F08: nothing hands a failed task over by itself; the IT Admin does, with no evidence and the last error, failure kind and reason and tries kept, and the evidence is asked when the person completes it', async () => {
    const made = await failed('AUTHENTICATION');
    await h.ctx.sql.query(`UPDATE provisioning_tasks SET failed_at = now() - interval '30 days' WHERE id = $1`, [
      made.id,
    ]);

    expect(await task(made.id)).toMatchObject({ status: 'FAILED', channel: 'CONNECTOR', closedBy: null });
    // The body of a hand-off is empty: a client that still sends evidence is refused, and nothing changes.
    for (const body of [{ evidence: 'kết nối đã hết hạn' }, { note: 'x' }]) {
      expect(h.codeOf(await h.handOff(made.id, body).expect(422))).toBe('VALIDATION_ERROR');
    }
    expect(await task(made.id)).toMatchObject({ status: 'FAILED', channel: 'CONNECTOR', handedOffBy: null });
    const failure = await task(made.id);

    const handed = wire(await h.handOff(made.id, {}).expect(200));

    expect(handed).toMatchObject({
      status: 'QUEUED',
      channel: 'MANUAL',
      handedOffBy: h.it1.appUserId,
      handOffEvidence: null,
      lastError: failure.lastError,
      failureKind: 'AUTHENTICATION',
      failureReason: failure.failureReason,
      attempts: failure.attempts,
      availableDecisions: [],
    });
    expect(failure.lastError).not.toBeNull();
    expect(failure.failureReason).not.toBeNull();
    expect(handed.handedOffAt).not.toBeNull();
    // What the table allows a task that waits in the queue again: no taker, no failed day or person and no retry time.
    expect(handed).toMatchObject({ claimedBy: null, failedAt: null, failedBy: null, nextRetryAt: null });
    // A person takes it: the last error and the tries stay, the kind and the reason of the failure leave the task in progress.
    const taken = wire(await h.claim(made.id).expect(200));
    expect(taken).toMatchObject({
      status: 'IN_PROGRESS',
      lastError: failure.lastError,
      attempts: failure.attempts,
      failureKind: null,
      failureReason: null,
    });
    expect(h.codeOf(await h.complete(made.id, { evidenceDocumentIds: [] }).expect(422))).toBe('EVIDENCE_FILE_REQUIRED');
    expect(wire(await h.complete(made.id, { evidence: 'đã thêm tài khoản bằng tay' }).expect(200)).status).toBe(
      'COMPLETED',
    );
  });

  it('refuses to hand over a task that is by hand already, and nothing changes', async () => {
    const manual = await failed('PERMANENT', { connector: false });

    const refused = await h.handOff(manual.id, {}).expect(409);

    expect(h.codeOf(refused)).toBe('PROVISIONING_TASK.ALREADY_MANUAL');
    expect(await task(manual.id)).toMatchObject({ status: 'FAILED', channel: 'MANUAL', handedOffBy: null });
  });

  it('US-07-04 AC-10: closing without a reason, with a blank one or a missing one closes nothing', async () => {
    const made = await failed();

    for (const body of [{}, { reason: '' }, { reason: ' \n ' }]) {
      expect(h.codeOf(await h.closeFailed(made.id, body).expect(422))).toBe('PROVISIONING_TASK.REASON_REQUIRED');
    }

    expect(await task(made.id)).toMatchObject({ status: 'FAILED', closedBy: null, closeReason: null });
    expect(await assignment(made.assignmentId)).toMatchObject({ valid_until: null, failed_at: null });
  });

  it('US-07-04 AC-6, AC-12 and US-07-01 AC-6: closing a failed grant fails its assignment and frees the seat, which can be granted again', async () => {
    const made = await failed('PERMANENT', { quantity: 1 });
    expect(await h.freeSeats(made.subscriptionId)).toBe(0);

    const closed = wire(
      await h.closeFailed(made.id, { reason: ' nhà cung cấp không tạo được tài khoản ' }).expect(200),
    );

    expect(closed).toMatchObject({
      status: 'CLOSED_FAILED',
      closedBy: h.it1.appUserId,
      closeReason: 'nhà cung cấp không tạo được tài khoản',
      failureKind: 'PERMANENT',
      availableDecisions: [],
    });
    expect(closed.closedAt).not.toBeNull();
    const row = await assignment(made.assignmentId);
    expect(row.failed_at).not.toBeNull();
    expect(row.valid_until).toBe(row.valid_from);
    expect(await h.freeSeats(made.subscriptionId)).toBe(1);
    const shown = (await assignmentWire(made.subscriptionId)).find((item) => item.id === made.assignmentId);
    expect(shown).toMatchObject({ source: 'REQUEST' });
    expect(shown?.failedAt).not.toBeNull();

    const events = await h.auditEvents('ProvisioningTask', made.id);
    expect(events.at(-1)).toMatchObject({
      action: 'PROVISIONING_TASK.CLOSED_FAILED',
      after: {
        status: 'CLOSED_FAILED',
        taskKind: 'GRANT',
        requestId: made.requestId,
        closeReason: 'nhà cung cấp không tạo được tài khoản',
      },
    });
    expect((await h.auditEvents('LicenseAssignment', made.assignmentId)).map((event) => event.action)).toEqual([
      'LICENSE_ASSIGNMENT.CREATED',
      'LICENSE_ASSIGNMENT.FAILED',
    ]);
    const planId = await h.planOf(made.subscriptionId);
    const second = await h.granted(e7, planId, { subscriptionId: made.subscriptionId });
    const full = await h
      .grant({ requestId: h.gate.grantable(e5, planId), subscriptionId: made.subscriptionId })
      .expect(409);
    expect(second.status).toBe('IN_PROGRESS');
    expect(h.codeOf(full)).toBe('LICENSE_ASSIGNMENT.SEAT_CAPACITY');
  });

  it('lets the person whose grant failed be granted again as a new assignment, the failed one left in the history', async () => {
    const made = await failed('PERMANENT', { quantity: 3 });
    await h.closeFailed(made.id, { reason: 'không thể cấp' }).expect(200);
    const planId = await h.planOf(made.subscriptionId);

    const regrant = await h.granted(e5, planId, { subscriptionId: made.subscriptionId });

    const items = await assignmentWire(made.subscriptionId);
    expect(items).toHaveLength(2);
    expect(items.find((item) => item.id === made.assignmentId)?.failedAt).not.toBeNull();
    expect(items.find((item) => item.id === regrant.assignmentId)).toMatchObject({ failedAt: null, validUntil: null });
  });

  it('US-07-04 AC-11: closing a failed revocation closes the task and leaves the assignment in force, the seat taken', async () => {
    const granted = await failed('PERMANENT', { quantity: 2 });
    // A revocation is queued for the connector, and the connector reports that the provider refused: the way G6/G7 will do it.
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, revocation_source, max_attempts,
         created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, 'REVOKE', 'CONNECTOR', 'RETURN', 4, $3)`,
      [h.seed.organizationId, granted.assignmentId, randomUUID()],
    );
    const revoke = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM provisioning_tasks WHERE kind = 'REVOKE' AND assignment_id = $1`,
        [granted.assignmentId],
      )
    ).rows[0].id;
    expect((await h.recordFailure(revoke, 'PERMANENT', 'provider refused to remove the user')).status).toBe('FAILED');
    // While it waits for a decision the seat stays in force and taken.
    expect(await assignment(granted.assignmentId)).toMatchObject({ valid_until: null, failed_at: null });
    const before = await h.freeSeats(granted.subscriptionId);

    const closed = wire(await h.closeFailed(revoke, { reason: 'sẽ gỡ tay sau khi nhà cung cấp sửa' }).expect(200));

    expect(closed).toMatchObject({ status: 'CLOSED_FAILED', kind: 'REVOKE' });
    expect(await assignment(granted.assignmentId)).toMatchObject({ valid_until: null, failed_at: null });
    expect(await h.freeSeats(granted.subscriptionId)).toBe(before);
    expect((await h.auditEvents('LicenseAssignment', granted.assignmentId)).map((event) => event.action)).toEqual([
      'LICENSE_ASSIGNMENT.CREATED',
    ]);
    expect(await task(granted.id)).toMatchObject({ status: 'FAILED' });
  });

  it('decides on a failed task only: every other state answers that it is not failed, and nothing changes', async () => {
    const queued = await failed();
    await h.retry(queued.id).expect(200);
    // A task waiting for its next try, reached the way the connector reaches it: a temporary failure with retries left.
    const subscriptionId = await h.subscription(5, 'K2');
    const made = await h.granted(e7, await h.planOf(subscriptionId), { subscriptionId });
    await h.makeConnector(made.id);
    expect((await h.recordFailure(made.id, 'TRANSIENT')).status).toBe('RETRY_SCHEDULED');
    const scheduled = { id: made.id };
    const closed = await failed();
    await h.closeFailed(closed.id, { reason: 'xong' }).expect(200);
    const done = await failed('PERMANENT', { connector: false });
    await h.retry(done.id).expect(200);
    await h.claim(done.id).expect(200);
    await h.complete(done.id, { evidence: 'xong' }).expect(200);

    for (const { id } of [queued, scheduled, closed, done]) {
      for (const response of [await h.retry(id), await h.handOff(id, {}), await h.closeFailed(id, { reason: 'x' })]) {
        expect(response.status).toBe(409);
        expect(h.codeOf(response)).toBe('PROVISIONING_TASK.NOT_FAILED');
      }
    }
    expect(h.codeOf(await h.claim(scheduled.id).expect(409))).toBe('PROVISIONING_TASK.NOT_MANUAL');
    const manualClosed = await failed('PERMANENT', { connector: false });
    await h.closeFailed(manualClosed.id, { reason: 'xong' }).expect(200);
    expect(h.codeOf(await h.claim(manualClosed.id).expect(409))).toBe('PROVISIONING_TASK.NOT_CLAIMABLE');
    expect(h.codeOf(await h.complete(manualClosed.id, { evidence: 'x' }).expect(409))).toBe(
      'PROVISIONING_TASK.NOT_IN_PROGRESS',
    );
    expect(h.codeOf(await h.fail(manualClosed.id, { reason: 'x' }).expect(409))).toBe(
      'PROVISIONING_TASK.NOT_IN_PROGRESS',
    );
    expect(await task(closed.id)).toMatchObject({ status: 'CLOSED_FAILED' });
  });

  it('US-07-04 AC-14: only an IT Admin decides; Finance, an employee and the Super Admin are refused and nothing changes', async () => {
    const made = await failed();
    const superAdmin: ApiAccount = { ...h.it1, accessToken: h.admin };

    for (const account of [h.finance, h.employee, superAdmin]) {
      expect(h.codeOf(await h.retry(made.id, account).expect(403))).toBe('AUTHORIZATION.FORBIDDEN');
      expect(h.codeOf(await h.handOff(made.id, {}, account).expect(403))).toBe('AUTHORIZATION.FORBIDDEN');
      expect(h.codeOf(await h.closeFailed(made.id, { reason: 'x' }, account).expect(403))).toBe(
        'AUTHORIZATION.FORBIDDEN',
      );
    }

    expect(await task(made.id)).toMatchObject({ status: 'FAILED', closedBy: null });
    expect(await assignment(made.assignmentId)).toMatchObject({ failed_at: null });
  });

  it('QĐ-118h: an appointed IT Admin decides their approved own tasks even while the primary is usable, with self-execution audit and notice', async () => {
    const cover = h.dataOf<{ substitute: { id: string } }>(
      await request(h.server())
        .post(`/api/v1/departments/${departmentId}/it-substitutes`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ substituteEmployeeId: a1Employee, reason: 'Short leave coverage for the primary IT Admin' })
        .expect(201),
    ).substitute.id;
    try {
      const toClose = await failed('PERMANENT', { employeeId: a1Employee });
      const toRetry = await failed('PERMANENT', { employeeId: a1Employee });

      expect(wire(await h.closeFailed(toClose.id, { reason: 'x' }, a1).expect(200)).status).toBe('CLOSED_FAILED');
      expect((await task(toRetry.id)).status).toBe('FAILED');
      expect(wire(await h.retry(toRetry.id, a1).expect(200)).status).toBe('QUEUED');
      for (const [id, action] of [
        [toClose.id, 'PROVISIONING_TASK.CLOSED_FAILED'],
        [toRetry.id, 'PROVISIONING_TASK.RETRY_REQUESTED'],
      ] as const) {
        expect((await h.auditEvents('ProvisioningTask', id)).at(-1)).toMatchObject({
          action,
          actor_app_user_id: a1.appUserId,
          after: { selfExecuted: true },
        });
        expect(
          await h.ctx.sql.query(
            `SELECT id FROM in_app_notifications WHERE code = 'IT_ADMIN_SELF_EXECUTED'
          AND subject_id = $1 AND recipient_employee_id = $2`,
            [id, h.seed.superAdmin.employeeId],
          ),
        ).toMatchObject({ rowCount: 1 });
      }
    } finally {
      await request(h.server())
        .post(`/api/v1/department-it-substitutes/${cover}/end`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .expect(201);
    }
  });

  it('QĐ-118h: an appointed beneficiary decides while the primary is locked, and each decision is marked as self-executed', async () => {
    const cover = h.dataOf<{ substitute: { id: string } }>(
      await request(h.server())
        .post(`/api/v1/departments/${departmentId}/it-substitutes`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ substituteEmployeeId: a1Employee, reason: 'Short leave coverage for the primary IT Admin' })
        .expect(201),
    ).substitute.id;
    try {
      const own = async () => {
        const subscriptionId = await h.subscription(5, 'K2');
        const made = await h.granted(a1Employee, await h.planOf(subscriptionId), { subscriptionId });
        await h.makeConnector(made.id);
        await h.recordFailure(made.id, 'PERMANENT');

        return made.id;
      };
      const toRetry = await own();
      const toHandOff = await own();
      const toClose = await own();

      // The appointed substitute keeps authority while the primary account is locked (QĐ-118e/h).
      await h.ctx.sql.query(`UPDATE app_users SET status = 'LOCKED' WHERE id = $1`, [h.it1.appUserId]);
      try {
        expect(wire(await h.retry(toRetry, a1).expect(200)).status).toBe('QUEUED');
        expect(wire(await h.handOff(toHandOff, {}, a1).expect(200)).status).toBe('QUEUED');
        expect(wire(await h.closeFailed(toClose, { reason: 'bỏ' }, a1).expect(200)).status).toBe('CLOSED_FAILED');
      } finally {
        await h.ctx.sql.query(`UPDATE app_users SET status = 'ACTIVE' WHERE id = $1`, [h.it1.appUserId]);
      }

      for (const [id, action] of [
        [toRetry, 'PROVISIONING_TASK.RETRY_REQUESTED'],
        [toHandOff, 'PROVISIONING_TASK.HANDED_OFF'],
        [toClose, 'PROVISIONING_TASK.CLOSED_FAILED'],
      ] as const) {
        const events = await h.auditEvents('ProvisioningTask', id);
        expect(events.at(-1)).toMatchObject({ action, actor_app_user_id: a1.appUserId, after: { selfExecuted: true } });
        expect(
          await h.ctx.sql.query(
            `SELECT id FROM in_app_notifications WHERE code = 'IT_ADMIN_SELF_EXECUTED'
              AND subject_id = $1 AND recipient_employee_id = $2`,
            [id, h.seed.superAdmin.employeeId],
          ),
        ).toMatchObject({ rowCount: 1 });
      }
    } finally {
      await request(h.server())
        .post(`/api/v1/department-it-substitutes/${cover}/end`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .expect(201);
    }
  });

  it('two IT Admins closing one failed task at once: one closes it, the other is told it is not failed, the assignment fails once', async () => {
    const cover = h.dataOf<{ substitute: { id: string } }>(
      await request(h.server())
        .post(`/api/v1/departments/${departmentId}/it-substitutes`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ substituteEmployeeId: a1Employee, reason: 'Short leave coverage for the primary IT Admin' })
        .expect(201),
    ).substitute.id;
    try {
      const made = await failed();

      const [first, second] = await queuedOnTask(made.id, [
        () => h.closeFailed(made.id, { reason: 'a' }),
        () => h.closeFailed(made.id, { reason: 'b' }, a1),
      ]);

      expect(first.status).toBe(200);
      expect(second.status).toBe(409);
      expect(h.codeOf(second)).toBe('PROVISIONING_TASK.NOT_FAILED');
      expect(await task(made.id)).toMatchObject({
        status: 'CLOSED_FAILED',
        closedBy: h.it1.appUserId,
        closeReason: 'a',
      });
      expect(
        (await h.auditEvents('LicenseAssignment', made.assignmentId)).filter((event) =>
          event.action.endsWith('FAILED'),
        ),
      ).toHaveLength(1);
    } finally {
      await request(h.server())
        .post(`/api/v1/department-it-substitutes/${cover}/end`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .expect(201);
    }
  });

  it('retry and close at once, the retry first, leave the task and its assignment consistent: queued again, the assignment in force', async () => {
    const cover = h.dataOf<{ substitute: { id: string } }>(
      await request(h.server())
        .post(`/api/v1/departments/${departmentId}/it-substitutes`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ substituteEmployeeId: a1Employee, reason: 'Short leave coverage for the primary IT Admin' })
        .expect(201),
    ).substitute.id;
    try {
      const made = await failed();

      const [retried, closed] = await queuedOnTask(made.id, [
        () => h.retry(made.id),
        () => h.closeFailed(made.id, { reason: 'đóng' }, a1),
      ]);

      expect(retried.status).toBe(200);
      expect(closed.status).toBe(409);
      expect(h.codeOf(closed)).toBe('PROVISIONING_TASK.NOT_FAILED');
      expect((await task(made.id)).status).toBe('QUEUED');
      expect(await assignment(made.assignmentId)).toMatchObject({ valid_until: null, failed_at: null });
    } finally {
      await request(h.server())
        .post(`/api/v1/department-it-substitutes/${cover}/end`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .expect(201);
    }
  });

  it('retry and close at once, the close first, leave the task and its assignment consistent: closed, the assignment failed', async () => {
    const cover = h.dataOf<{ substitute: { id: string } }>(
      await request(h.server())
        .post(`/api/v1/departments/${departmentId}/it-substitutes`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .send({ substituteEmployeeId: a1Employee, reason: 'Short leave coverage for the primary IT Admin' })
        .expect(201),
    ).substitute.id;
    try {
      const made = await failed();

      const [closed, retried] = await queuedOnTask(made.id, [
        () => h.closeFailed(made.id, { reason: 'đóng' }, a1),
        () => h.retry(made.id),
      ]);

      expect(closed.status).toBe(200);
      expect(retried.status).toBe(409);
      expect(h.codeOf(retried)).toBe('PROVISIONING_TASK.NOT_FAILED');
      expect((await task(made.id)).status).toBe('CLOSED_FAILED');
      expect((await assignment(made.assignmentId)).failed_at).not.toBeNull();
    } finally {
      await request(h.server())
        .post(`/api/v1/department-it-substitutes/${cover}/end`)
        .set({ Authorization: `Bearer ${h.admin}` })
        .expect(201);
    }
  });

  it('F08: after a hand-off a GET of the task reads the last error, the kind and the reason of the failure and the tries that the table kept', async () => {
    const made = await failed('AUTHENTICATION');
    const before = await task(made.id);
    expect(before).toMatchObject({ status: 'FAILED', failureKind: 'AUTHENTICATION' });
    expect(before.lastError).not.toBeNull();
    expect(before.failureReason).not.toBeNull();

    await h.handOff(made.id, {}).expect(200);

    // The task is read again, not the answer of the hand-off: what is shown is what was stored.
    const read = await task(made.id);
    expect(read).toMatchObject({
      status: 'QUEUED',
      channel: 'MANUAL',
      lastError: before.lastError,
      failureKind: 'AUTHENTICATION',
      failureReason: before.failureReason,
      attempts: before.attempts,
    });
    const { rows } = await h.ctx.sql.query<{
      last_error: string | null;
      failure_kind: string | null;
      failure_reason: string | null;
      attempts: number;
    }>(`SELECT last_error, failure_kind::text, failure_reason, attempts FROM provisioning_tasks WHERE id = $1`, [
      made.id,
    ]);
    expect(rows[0]).toEqual({
      last_error: before.lastError,
      failure_kind: 'AUTHENTICATION',
      failure_reason: before.failureReason,
      attempts: before.attempts,
    });
  });
});
