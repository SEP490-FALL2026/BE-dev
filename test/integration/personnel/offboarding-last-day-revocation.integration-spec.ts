import request from 'supertest';
import { Client } from 'pg';
import { ACCOUNT_PASSWORD } from '../../support/api-accounts';
import { k1Checklist } from '../../support/k1-checklist';
import { waitForLockWaiters } from '../../support/lock-wait';
import { OffboardingHarness, type CaseWire } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Department } from '../../support/request-harness';

const h = new OffboardingHarness();
const lastDay = '2026-12-05';
const movedDay = '2026-12-15';

describe('revocation on the last working day (integration, PostgreSQL)', () => {
  let department: Department;
  let subscriptionId: string;

  const setDay = (day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  };
  const lockBody = async () => ({
    note: 'Đã khóa tài khoản công ty, phiên và token',
    evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')],
  });

  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-OLD');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    subscriptionId = await h.subscription(20, 'K2');
  }, 300000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const handover = async (code: string) => {
    setDay('2026-12-04');
    const person = await h.worker(department, code);
    const assignmentId = await h.seatOf(person, { subscriptionId }, code);
    const departure = await h.recordedCase(person, { lastWorkingDay: lastDay });
    return { person, assignmentId, departure };
  };

  const moveLastDay = (caseId: string) =>
    h.changeLastDay(caseId, { lastWorkingDay: movedDay, reason: 'Kéo dài thời gian bàn giao' });

  const insertRevocation = (
    sql: Pick<Client, 'query'>,
    assignmentId: string,
    referenceId: string,
    source: 'DEPARTURE' | 'GHOST_SEAT' = 'DEPARTURE',
    cancelled = false,
  ) =>
    sql.query(
      `WITH task AS (
       INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, revocation_source,
         status, close_reason, closed_at, closed_by_app_user_id, max_attempts, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, 'REVOKE', 'MANUAL', $3::"RevocationSource",
         $4::"ProvisioningTaskStatus", CASE WHEN $4 = 'CANCELLED' THEN 'NO_LONGER_APPLIES' END,
         CASE WHEN $4 = 'CANCELLED' THEN now() END, CASE WHEN $4 = 'CANCELLED' THEN $5::uuid END, 4, $5::uuid)
       RETURNING id
     )
     INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role, reference_kind, reference_id)
     SELECT gen_random_uuid(), id, $3::"RevocationSource", 'OFFBOARDING_PROCESS', $6, $7 FROM task`,
      [
        h.seed.organizationId,
        assignmentId,
        source,
        cancelled ? 'CANCELLED' : 'QUEUED',
        h.it1.appUserId,
        source === 'DEPARTURE' ? 'OFFBOARDING_CASE' : 'GHOST_SEAT_RECOMMENDATION',
        referenceId,
      ],
    );

  it('VD-G1 opens and completes the revocation on the last day while the employee still signs in', async () => {
    const { person, assignmentId, departure } = await handover('E-OLD-1');
    setDay(lastDay);
    const opened = h.dataOf<CaseWire>(
      await h.revokeRights(departure.id, { accountLock: await lockBody() }).expect(200),
    );
    expect(opened).toMatchObject({ state: 'HANDING_OVER', accessBlocked: false, revocations: { created: 1 } });
    expect(opened.revocation).toMatchObject({ dueOn: lastDay, overdue: false });

    const taskId = (await h.liveTaskOf(assignmentId)) as string;
    await h.claim(taskId).expect(200);
    await h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã xóa tài khoản Figma' }).expect(200);
    expect((await h.assignmentRow(assignmentId)).valid_until).toBe(lastDay);
    expect((await h.caseRow(departure.id)).state).toBe('HANDING_OVER');
    await request(h.server())
      .post('/api/v1/auth/login')
      .send({ email: person.account.email, password: ACCOUNT_PASSWORD })
      .expect(200);
  });

  it('VD-G1b refuses opening revocation the day before and writes neither the lock nor a task', async () => {
    const { assignmentId, departure } = await handover('E-OLD-1B');
    const refused = await h.revokeRights(departure.id, { accountLock: await lockBody() }).expect(409);
    expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.CASE_NOT_BLOCKED');
    expect((await h.caseRow(departure.id)).account_lock_at).toBeNull();
    expect(await h.liveTaskOf(assignmentId)).toBeNull();
  });

  it('VD-G1c still refuses a manual mailbox lock on the last day', async () => {
    const { departure } = await handover('E-OLD-1C');
    setDay(lastDay);
    const refused = await h.lockMailbox(departure.id).expect(409);
    expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.CASE_NOT_BLOCKED');
    expect((await h.caseRow(departure.id)).mailbox_lock_at).toBeNull();
  });

  it('VD-G1d records the company account lock on its own on the last day', async () => {
    const { departure } = await handover('E-OLD-1D');
    setDay(lastDay);
    await h.lockAccount(departure.id, await lockBody()).expect(200);
    expect((await h.caseRow(departure.id)).account_lock_at).not.toBeNull();
  });

  it('VD-G1e refuses a later last working day once only the company account lock is recorded', async () => {
    const { departure } = await handover('E-OLD-1E');
    setDay(lastDay);
    await h.lockAccount(departure.id, await lockBody()).expect(200);
    const before = await h.caseRow(departure.id);
    const refused = await moveLastDay(departure.id).expect(409);
    expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.REVOCATION_STARTED');
    expect(h.detailsOf(refused)).toEqual({ accountLocked: true, revocationCount: 0 });
    expect(await h.caseRow(departure.id)).toEqual(before);
  });

  it('VD-G1f refuses a later last working day when only a queued case revocation exists', async () => {
    const { assignmentId, departure } = await handover('E-OLD-1F');
    setDay(lastDay);
    await insertRevocation(h.ctx.sql, assignmentId, departure.id);
    const refused = await moveLastDay(departure.id).expect(409);
    expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.REVOCATION_STARTED');
    expect(h.detailsOf(refused)).toEqual({ accountLocked: false, revocationCount: 1 });
    expect((await h.caseRow(departure.id)).last_working_day).toBe(lastDay);
  });

  it('VD-G1g moves a last working day despite an unrelated ghost-seat revocation and a cancelled case task', async () => {
    const { person, assignmentId, departure } = await handover('E-OLD-1G');
    const otherAssignment = await h.seatOf(person, { subscriptionId: await h.subscription(10, 'K2') }, 'E-OLD-1G');
    setDay(lastDay);
    await insertRevocation(h.ctx.sql, assignmentId, person.employeeId, 'GHOST_SEAT');
    await insertRevocation(h.ctx.sql, otherAssignment, departure.id, 'DEPARTURE', true);
    await moveLastDay(departure.id).expect(200);
    expect((await h.caseRow(departure.id)).last_working_day).toBe(movedDay);
  });

  it.each([true, false])(
    'VD-G1h waits for the case lock before judging a move (account lock: %s)',
    async (accountLocked) => {
      const { assignmentId, departure } = await handover(accountLocked ? 'E-OLD-1HA' : 'E-OLD-1HB');
      setDay(lastDay);
      const writer = new Client({ connectionString: h.ctx.database.url });
      await writer.connect();
      let pending: Promise<request.Response> | undefined;
      try {
        await writer.query('BEGIN');
        await writer.query('SELECT id FROM offboarding_cases WHERE id = $1 FOR UPDATE', [departure.id]);
        if (accountLocked) {
          await writer.query(
            `UPDATE offboarding_cases SET account_lock_at = now(), account_lock_by_app_user_id = $2,
                             account_lock_note = 'Đã khóa tài khoản' WHERE id = $1`,
            [departure.id, h.it1.appUserId],
          );
        } else {
          await insertRevocation(writer, assignmentId, departure.id);
        }
        pending = Promise.resolve(moveLastDay(departure.id).expect(409));
        void pending.catch(() => undefined);
        await waitForLockWaiters(h.ctx.sql, 1);
        await writer.query('COMMIT');

        const refused = await pending;
        expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.REVOCATION_STARTED');
        expect(h.detailsOf(refused)).toEqual({ accountLocked, revocationCount: accountLocked ? 0 : 1 });
        expect((await h.caseRow(departure.id)).last_working_day).toBe(lastDay);
      } finally {
        await writer.query('ROLLBACK').catch(() => undefined);
        await writer.end();
        await pending?.catch(() => undefined);
      }
    },
  );

  it('VD-G2 records the system mailbox lock only on the first sweep after the block', async () => {
    setDay('2026-12-04');
    const code = 'E-OLD-2';
    const person = await h.worker(department, code);
    const assignment = await h.seatOf(person, { subscriptionId: await h.subscription(10, 'K1') }, code);
    const departure = await h.recordedCase(person, { lastWorkingDay: lastDay });
    setDay(lastDay);
    await h.revokeRights(departure.id, { accountLock: await lockBody() }).expect(200);
    const task = (await h.liveTaskOf(assignment)) as string;
    await h.claim(task).expect(200);
    await h
      .revoked(task, {
        completion: 'RENEWAL_CANCELLED',
        paidThroughOn: '2026-12-31',
        accessState: 'UNTIL_PAID_END',
        k1Checklist: k1Checklist('DEPARTURE'),
      })
      .expect(200);
    expect((await h.caseRow(departure.id)).mailbox_lock_at).toBeNull();
    await h.departureClosurePass();
    expect((await h.caseRow(departure.id)).mailbox_lock_at).toBeNull();
    setDay('2026-12-06');
    await h.departureClosurePass();
    expect((await h.caseRow(departure.id)).mailbox_lock_at).not.toBeNull();
  });

  const cancellationNotices = async (caseId: string) =>
    (
      await h.ctx.sql.query<{ code: string; recipient_employee_id: string }>(
        `SELECT code, recipient_employee_id FROM in_app_notifications
        WHERE subject_id = $1 AND code IN ('DEPARTURE_CANCELLED_REOPEN_ACCOUNT', 'DEPARTURE_REVOCATION_IT_CLOSE')
        ORDER BY code, recipient_employee_id`,
        [caseId],
      )
    ).rows;

  it('VD-G3 cancels the waiting revocation, keeps the completed one and notifies IT of both follow-ups', async () => {
    const code = 'E-OLD-3';
    const { person, assignmentId, departure } = await handover(code);
    const active = await h.seatOf(person, { subscriptionId: await h.subscription(10, 'K2') }, code);
    const completed = await h.seatOf(person, { subscriptionId: await h.subscription(10, 'K2') }, code);
    setDay(lastDay);
    await h.revokeRights(departure.id, { accountLock: await lockBody() }).expect(200);
    await h.claim((await h.liveTaskOf(active)) as string).expect(200);
    const completedTask = (await h.liveTaskOf(completed)) as string;
    await h.claim(completedTask).expect(200);
    await h.revoked(completedTask, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã xóa tài khoản' }).expect(200);

    const response = await h.cancelCase(departure.id, { reason: 'Nhân sự ở lại' }).expect(200);
    expect(h.dataOf<{ revocationsWithdrawn: object }>(response).revocationsWithdrawn).toEqual({
      cancelled: 1,
      itAdminToClose: 1,
      continues: 0,
      alreadyDone: 1,
    });
    expect(await h.liveTaskOf(assignmentId)).toBeNull();
    expect(await h.liveTaskOf(completed)).toBe(completedTask);
    expect((await h.assignmentRow(completed)).valid_until).toBe(lastDay);
    expect(await cancellationNotices(departure.id)).toEqual([
      { code: 'DEPARTURE_CANCELLED_REOPEN_ACCOUNT', recipient_employee_id: h.it1.employeeId },
      { code: 'DEPARTURE_REVOCATION_IT_CLOSE', recipient_employee_id: h.it1.employeeId },
    ]);
  });

  it('VD-G3b keeps the revocation task when the ghost-seat reason still applies', async () => {
    const { person, assignmentId, departure } = await handover('E-OLD-3B');
    await insertRevocation(h.ctx.sql, assignmentId, person.employeeId, 'GHOST_SEAT');
    const task = await h.liveTaskOf(assignmentId);
    setDay(lastDay);
    await h.revokeRights(departure.id, { accountLock: await lockBody() }).expect(200);
    const response = await h.cancelCase(departure.id, { reason: 'Nhân sự ở lại' }).expect(200);
    expect(h.dataOf<{ revocationsWithdrawn: object }>(response).revocationsWithdrawn).toMatchObject({ continues: 1 });
    expect(await h.liveTaskOf(assignmentId)).toBe(task);
  });

  it.each([
    { day: lastDay, lock: true, code: 'E-OLD-3CD' },
    { day: '2026-12-06', lock: true, code: 'E-OLD-3CA' },
    { day: lastDay, lock: false, code: 'E-OLD-3CN' },
  ])('VD-G3c notifies IT to reopen only a recorded account lock ($code)', async ({ day, lock, code }) => {
    const { departure } = await handover(code);
    setDay(lastDay);
    if (lock) await h.lockAccount(departure.id, await lockBody()).expect(200);
    setDay(day);
    await h.cancelCase(departure.id, { reason: 'Nhân sự ở lại' }).expect(200);

    expect(await cancellationNotices(departure.id)).toEqual(
      lock ? [{ code: 'DEPARTURE_CANCELLED_REOPEN_ACCOUNT', recipient_employee_id: h.it1.employeeId }] : [],
    );
  });
});
