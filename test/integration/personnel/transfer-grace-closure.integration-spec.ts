import { insertProvisioningEvidenceFor } from '../../support/evidence-file';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { graceOf } from '../../../src/modules/personnel/transfer-effect/transfer-effect.policy';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { ApiAccount } from '../../support/api-accounts';
import { OffboardingHarness } from '../../support/offboarding-harness';
import type { Person } from '../../support/request-harness';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();
const NONE: ReadonlySet<string> = new Set();

interface DetailWire {
  phase: string;
  closure: {
    closedAt: string;
    closedByAppUserId: string | null;
    closedBySystem: boolean;
    supersededByCaseId: string | null;
  } | null;
  snapshot: { after: { takenOn: string; rights: { assignmentId: string; outcome: string }[] } | null } | null;
}

interface ClosedRow {
  closed: boolean;
  closed_by_system: boolean;
  closed_by_app_user_id: string | null;
  superseded_by_case_id: string | null;
  snapshot_after: { takenOn: string; rights: { assignmentId: string; outcome: string }[] } | null;
}

/**
 * `MF3-C.2` (`QĐ-110r`, SPEC MF3-C.2): the system closes the transfer with no account and a picture of what became of each right — when the last task
 * of revocation is completed, and also when the grace is over and nothing is left to take back (the person held nothing, or the transfer is from
 * before the grace) — and a departure recorded in the grace takes the old rights over and closes it as superseded. A person whose transfer is
 * closed can be moved again. On real PostgreSQL.
 */
describe('the system closes the transfer of a person who moved (integration, real PostgreSQL)', () => {
  let k2a: string;
  let k2b: string;
  let it2: ApiAccount;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    k2a = await h.subscription(40, 'K2');
    k2b = await h.subscription(40, 'K2');
    it2 = await handOthersToSecondItAdmin(h);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  /** A pass looks at every transfer: the reminders the tests before left owed are marked as done, so each test sees only its own. */
  beforeEach(async () => {
    await h.ctx.sql.query(
      `UPDATE department_transfers SET reminded_at = now()
        WHERE status = 'EFFECTIVE' AND closed_at IS NULL AND grace_ends_on IS NOT NULL AND reminded_at IS NULL`,
    );
  });

  const revocation = () => h.ctx.app.get(TransferRevocationService, { strict: false });
  const at = (day: string) => new Date(`${day}T12:00:00Z`);
  const grace = () =>
    graceOf({
      effectiveOn: h.today(),
      notedOn: h.today(),
      workingDays: 5,
      reminderWorkingDays: 2,
      nonWorkingDates: NONE,
    });
  const afterGrace = (): string => addDays(grace().endsOn, 1);

  const example = async (): Promise<{ u: Unit; dest: Unit; person: Person; code: string }> => {
    counter += 1;
    const u = await h.departmentWithHead(`P-GC${counter}`);
    const dest = await h.departmentWithHead(`P-GC${counter}-DEST`);
    await h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(dest.department, { employeeId: it2.employeeId, account: it2 });
    const code = `GC-E${counter}`;

    return { u, dest, person: await h.worker(u.department, code), code };
  };
  /** The grace of the transfer is over by the real clock too (the route that completes a task reads the real day). */
  const graceOverNow = async (transferId: string): Promise<void> => {
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query(
        `UPDATE department_transfers SET effective_on = $2, grace_ends_on = $3, grace_reminder_on = $4 WHERE id = $1`,
        [transferId, addDays(h.today(), -10), addDays(h.today(), -1), addDays(h.today(), -3)],
      );
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
  };
  const rowOf = async (id: string): Promise<ClosedRow> =>
    (
      await h.ctx.sql.query<ClosedRow>(
        `SELECT closed_at IS NOT NULL AS closed, closed_by_system, closed_by_app_user_id, superseded_by_case_id, snapshot_after
           FROM department_transfers WHERE id = $1`,
        [id],
      )
    ).rows[0];
  const detailOf = async (id: string): Promise<DetailWire> =>
    h.dataOf<DetailWire>(await h.readTransfer(id).expect(200));
  const taskOf = async (assignmentId: string): Promise<string> =>
    (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM provisioning_tasks WHERE kind = 'REVOKE' AND assignment_id = $1 AND status NOT IN ('CLOSED_FAILED', 'CANCELLED')`,
        [assignmentId],
      )
    ).rows[0].id;
  const complete = async (assignmentId: string): Promise<void> => {
    const task = await taskOf(assignmentId);
    await h.claim(task, it2).expect(200);
    await h
      .revoked(
        task,
        {
          completion: 'ACCOUNT_REMOVED',
          evidence: 'Removed from the workspace',
          evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, it2)],
        },
        it2,
      )
      .expect(200);
  };
  const another = async (): Promise<Unit> => h.departmentWithHead(`P-GC-NEXT${(counter += 1)}`);

  it('closes when the last task of revocation is completed, not before: no account, the picture of what became of each right, the phase and the audit event', async () => {
    const { dest, person, code } = await example();
    const first = await h.seatOf(person, { subscriptionId: k2a }, code);
    const second = await h.seatOf(person, { subscriptionId: k2b }, code);
    const wire = await h.moveToday(person, dest.department);
    await graceOverNow(wire.id);
    await revocation().sweep();
    expect((await detailOf(wire.id)).phase).toBe('REVOKING');

    await complete(first);

    expect((await rowOf(wire.id)).closed).toBe(false);
    expect((await detailOf(wire.id)).phase).toBe('REVOKING');
    await complete(second);

    const closed = await rowOf(wire.id);
    expect(closed).toMatchObject({
      closed: true,
      closed_by_system: true,
      closed_by_app_user_id: null,
      superseded_by_case_id: null,
    });
    expect(closed.snapshot_after?.takenOn).toBe(h.today());
    expect(
      [...(closed.snapshot_after?.rights ?? [])].sort((a, b) => a.assignmentId.localeCompare(b.assignmentId)),
    ).toEqual(
      [
        { assignmentId: first, outcome: 'REVOKED' },
        { assignmentId: second, outcome: 'REVOKED' },
      ].sort((a, b) => a.assignmentId.localeCompare(b.assignmentId)),
    );
    const detail = await detailOf(wire.id);
    expect(detail.phase).toBe('CLOSED');
    expect(detail.closure).toMatchObject({ closedByAppUserId: null, closedBySystem: true, supersededByCaseId: null });
    expect(detail.snapshot?.after?.rights).toHaveLength(2);
    const events = await h.auditEventsOf('DEPARTMENT_TRANSFER.CLOSED', wire.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actor_kind: 'SYSTEM', actor_app_user_id: null });
    expect(events[0].after).toMatchObject({ closedBySystem: true, rights: 2, revoked: 2 });
  }, 240_000);

  it('closes at once a transfer whose person held nothing, the day after the last day, with an empty picture, and the person can be moved again', async () => {
    const { dest, person } = await example();
    const next = await another();
    const wire = await h.moveToday(person, dest.department);
    const later = () =>
      h.recordTransfer({
        employeeId: person.employeeId,
        toDepartmentId: next.department.id,
        effectiveOn: h.day(30),
        groundsNote: h.groundsNote,
      });
    // The transfer is not closed: a new one is refused (409 TRANSFER_SETTLING).
    const refused = await later();
    expect([refused.status, h.codeOf(refused), h.detailsOf(refused)]).toEqual([
      409,
      'DEPARTMENT_TRANSFER.PENDING_EVENT_EXISTS',
      { kind: 'TRANSFER_SETTLING', effectiveOn: h.today(), eventId: wire.id },
    ]);
    // The last day is still the grace: nothing is closed yet.
    const pass = await revocation().sweep(at(grace().endsOn));
    expect(pass.closed).toBe(0);
    expect((await rowOf(wire.id)).closed).toBe(false);

    const closing = await revocation().sweep(at(afterGrace()));

    expect(closing).toMatchObject({ closed: 1, rights: 0, failed: 0 });
    expect(await rowOf(wire.id)).toMatchObject({
      closed: true,
      closed_by_system: true,
      closed_by_app_user_id: null,
      snapshot_after: { takenOn: afterGrace(), rights: [] },
    });
    expect((await later()).status).toBe(201);
    // Closed once: the pass again closes nothing and writes no second audit event.
    expect((await revocation().sweep(at(afterGrace()))).closed).toBe(0);
    expect(await h.auditEventsOf('DEPARTMENT_TRANSFER.CLOSED', wire.id)).toHaveLength(1);
  }, 240_000);

  it('m-17: closes a transfer from before the grace that held nothing, with no picture before and an empty one after', async () => {
    const { dest, person } = await example();
    const wire = await h.moveToday(person, dest.department);
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query('UPDATE department_transfers SET snapshot_before = NULL WHERE id = $1', [wire.id]);
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    await revocation().sweep(at(afterGrace()));

    expect(await rowOf(wire.id)).toMatchObject({
      closed: true,
      closed_by_system: true,
      snapshot_after: { rights: [] },
    });
  }, 240_000);

  it('keeps the transfer open while a right is left to take back, and closes it with no task to complete when the rights ended another way', async () => {
    const { dest, person, code } = await example();
    const kept = await h.seatOf(person, { subscriptionId: k2a }, code);
    const returned = await h.seatOf(person, { subscriptionId: k2b }, code);
    const wire = await h.moveToday(person, dest.department);
    // One right is returned by the person in the grace: a task of another source takes it away and is completed.
    const task = await h.open(returned, 'RETURN', { decision: { decidedRole: 'EMPLOYEE' } });
    // The person is in the new department now: the IT Admin in charge of it works the task of the right returned in the grace (QĐ-118d).
    await h.claim(task.taskId, it2).expect(200);
    await h
      .revoked(
        task.taskId,
        {
          completion: 'ACCOUNT_REMOVED',
          evidence: 'Removed from the workspace',
          evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, it2)],
        },
        it2,
      )
      .expect(200);

    await revocation().sweep(at(afterGrace()));
    await graceOverNow(wire.id);

    // The other right has a task of the transfer waiting: the transfer stays open.
    expect((await rowOf(wire.id)).closed).toBe(false);
    expect((await detailOf(wire.id)).phase).toBe('REVOKING');
    await complete(kept);
    const closed = await rowOf(wire.id);
    expect(closed.closed).toBe(true);
    expect(closed.snapshot_after?.rights.find((right) => right.assignmentId === kept)?.outcome).toBe('REVOKED');
    expect(closed.snapshot_after?.rights.find((right) => right.assignmentId === returned)?.outcome).toBe('ENDED');
  }, 240_000);

  it('QĐ-110r: a departure recorded in the grace closes the transfer as superseded by that case, takes nothing back itself, and the sweep opens no revocation for it', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);

    const departure = await h.recordedCase(person);

    expect(await rowOf(wire.id)).toMatchObject({
      closed: true,
      closed_by_system: true,
      closed_by_app_user_id: null,
      superseded_by_case_id: departure.id,
      snapshot_after: { rights: [{ assignmentId: seat, outcome: 'TAKEN_OVER' }] },
    });
    const detail = await detailOf(wire.id);
    expect(detail.phase).toBe('SUPERSEDED');
    expect(detail.closure).toMatchObject({ closedBySystem: true, supersededByCaseId: departure.id });
    const events = await h.auditEventsOf('DEPARTMENT_TRANSFER.SUPERSEDED', wire.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actor_kind: 'SYSTEM' });
    expect(events[0].after).toMatchObject({ supersededByCaseId: departure.id, takenOver: 1 });
    // The sweep leaves the old rights to the departure: no task of the source TRANSFER, the seat is still held.
    await revocation().sweep(at(afterGrace()));
    const tasks = await h.ctx.sql.query(
      `SELECT 1 FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasks.rowCount).toBe(0);
    expect((await h.assignmentRow(seat)).valid_until).toBeNull();
  }, 240_000);

  it('a departure recorded once the grace is over does not supersede: the revocation is open and the transfer stays in force', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);
    await graceOverNow(wire.id);
    await revocation().sweep();

    await h.recordedCase(person);

    expect(await rowOf(wire.id)).toMatchObject({ closed: false, superseded_by_case_id: null });
    expect(await taskOf(seat)).toBeTruthy();
  }, 240_000);

  it('QĐ-110r: cancelling the departure that superseded the transfer opens it again — nothing is taken back at the cancellation, the grace goes on, and the sweep takes the old rights back when it is over', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);
    const departure = await h.recordedCase(person);
    expect((await detailOf(wire.id)).phase).toBe('SUPERSEDED');

    await h.cancelCase(departure.id, { reason: 'Người ở lại làm việc' }).expect(200);

    // The transfer is as it was before the departure: in force, with its grace and its picture before, and no closing, no departure, no picture after.
    expect(await rowOf(wire.id)).toMatchObject({
      closed: false,
      closed_by_system: false,
      closed_by_app_user_id: null,
      superseded_by_case_id: null,
      snapshot_after: null,
    });
    const reopened = await detailOf(wire.id);
    expect(reopened.phase).toBe('IN_GRACE');
    expect(reopened.closure).toBeNull();
    const events = await h.auditEventsOf('DEPARTMENT_TRANSFER.REOPENED', wire.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actor_kind: 'SYSTEM', actor_app_user_id: null });
    expect(events[0].after).toMatchObject({ closed: false, reopenedByCaseId: departure.id });
    // Nothing was taken back at the cancellation, and the person still cannot be moved again until the transfer closes.
    expect((await h.assignmentRow(seat)).valid_until).toBeNull();
    const none = await h.ctx.sql.query(
      `SELECT 1 FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(none.rowCount).toBe(0);
    const again = await h.recordTransfer({
      employeeId: person.employeeId,
      toDepartmentId: (await another()).department.id,
      effectiveOn: h.day(30),
      groundsNote: h.groundsNote,
    });
    expect([again.status, h.codeOf(again), (h.detailsOf(again) as { kind: string }).kind]).toEqual([
      409,
      'DEPARTMENT_TRANSFER.PENDING_EVENT_EXISTS',
      'TRANSFER_SETTLING',
    ]);

    // The grace is over: the transfer opens the revocation of its old right as it does for any transfer, and closes when it is done.
    await graceOverNow(wire.id);
    const pass = await revocation().sweep();

    expect(pass).toMatchObject({ transfers: 1, rights: 1 });
    await complete(seat);
    expect(await rowOf(wire.id)).toMatchObject({
      closed: true,
      closed_by_system: true,
      superseded_by_case_id: null,
      snapshot_after: { rights: [{ assignmentId: seat, outcome: 'REVOKED' }] },
    });
  }, 240_000);

  it('a transfer superseded by a departure is not opened again when the person was moved again meanwhile', async () => {
    const { dest, person, code } = await example();
    await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);
    const departure = await h.recordedCase(person);
    const next = await another();
    // A newer transfer of the same person (recorded under the departure): the older one is history and stays closed.
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query(
        `INSERT INTO department_transfers (id, organization_id, employee_id, from_department_id, to_department_id, effective_on, status,
                                           closes_placement_id, opens_placement_id, grounds_reference, recorded_by_app_user_id)
         SELECT gen_random_uuid(), organization_id, employee_id, to_department_id, $2::uuid, effective_on + 40, 'PENDING',
                gen_random_uuid(), gen_random_uuid(), grounds_reference, recorded_by_app_user_id
           FROM department_transfers WHERE id = $1`,
        [wire.id, next.department.id],
      );
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    await h.cancelCase(departure.id, { reason: 'Người ở lại làm việc' }).expect(200);

    expect(await rowOf(wire.id)).toMatchObject({ closed: true, superseded_by_case_id: departure.id });
    expect(await h.auditEventsOf('DEPARTMENT_TRANSFER.REOPENED', wire.id)).toHaveLength(0);
  }, 240_000);

  it('cancelling a departure that superseded nothing leaves the transfers alone', async () => {
    const { dest, person, code } = await example();
    await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);
    await graceOverNow(wire.id);
    await revocation().sweep();
    const departure = await h.recordedCase(person);

    await h.cancelCase(departure.id, { reason: 'Người ở lại làm việc' }).expect(200);

    expect(await rowOf(wire.id)).toMatchObject({ closed: false, superseded_by_case_id: null });
    expect(await h.auditEventsOf('DEPARTMENT_TRANSFER.REOPENED', wire.id)).toHaveLength(0);
  }, 240_000);

  it('the guard of the table lets a superseded transfer open again, whole, and nothing else of a closed transfer change', async () => {
    const { dest, person } = await example();
    const wire = await h.moveToday(person, dest.department);
    const departure = await h.recordedCase(person);
    const statement = (sql: string) => h.ctx.sql.query(sql, [wire.id]);
    const refused = async (sql: string): Promise<string> => {
      try {
        await statement(sql);
      } catch (error) {
        return (error as Error).message;
      }

      return 'accepted';
    };

    // Half a reopening, or a reopening that touches another column, is refused.
    expect(await refused('UPDATE department_transfers SET closed_at = NULL WHERE id = $1')).toMatch(
      /cannot change again|closure|check/i,
    );
    expect(
      await refused(
        `UPDATE department_transfers SET closed_at = NULL, closed_by_system = false, superseded_by_case_id = NULL, snapshot_after = NULL,
                grace_ends_on = grace_ends_on + 1 WHERE id = $1`,
      ),
    ).toMatch(/cannot change again|reopen|restrict/i);
    // The whole reopening is accepted, and only once: the transfer is then in force again and closes as any other.
    await statement(
      `UPDATE department_transfers SET closed_at = NULL, closed_by_system = false, closed_by_app_user_id = NULL, superseded_by_case_id = NULL,
              snapshot_after = NULL WHERE id = $1`,
    );
    expect(await rowOf(wire.id)).toMatchObject({ closed: false, superseded_by_case_id: null });
    expect(departure.id).toBeTruthy();

    // A transfer closed the ordinary way (every right taken back) never opens again.
    const plain = await example();
    const closedWire = await h.moveToday(plain.person, plain.dest.department);
    await revocation().sweep(at(afterGrace()));
    expect((await rowOf(closedWire.id)).closed).toBe(true);
    const plainReopen = await h.ctx.sql
      .query(
        `UPDATE department_transfers SET closed_at = NULL, closed_by_system = false, closed_by_app_user_id = NULL, snapshot_after = NULL WHERE id = $1`,
        [closedWire.id],
      )
      .then(() => 'accepted')
      .catch((error: Error) => error.message);
    expect(plainReopen).toMatch(/cannot change again/i);
  }, 240_000);

  it('a departure of a person with no transfer, or whose transfer waits, supersedes nothing', async () => {
    const plain = await example();
    const waiting = await example();
    const pending = await h.recorded({
      employeeId: waiting.person.employeeId,
      toDepartmentId: waiting.dest.department.id,
      effectiveOn: h.day(30),
      groundsNote: h.groundsNote,
    });

    await h.recordedCase(plain.person);
    await h.recordedCase(waiting.person, { cancelPendingTransfer: true });

    // The transfer that waited is cancelled with the departure, not superseded by it.
    expect(h.dataOf<{ status: string }>(await h.readTransfer(pending.id).expect(200)).status).toBe('CANCELLED');
    expect((await rowOf(pending.id)).superseded_by_case_id).toBeNull();
    const count = await h.ctx.sql.query(
      `SELECT 1 FROM audit_events WHERE action = 'DEPARTMENT_TRANSFER.SUPERSEDED' AND resource_id = $1`,
      [pending.id],
    );
    expect(count.rowCount).toBe(0);
  }, 240_000);

  it('does not reopen a closed-failed revocation automatically on sweep, and lets IT_ADMIN reopen it via POST /revocations', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);

    await revocation().sweep(at(afterGrace()));

    const tasksAfterFirstSweep = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasksAfterFirstSweep.rowCount).toBe(1);
    const firstTaskId = tasksAfterFirstSweep.rows[0].id;

    await h.claim(firstTaskId, it2).expect(200);
    await h.fail(firstTaskId, { reason: 'Không liên lạc được nhà cung cấp' }, it2).expect(200);
    await h.closeFailed(firstTaskId, { reason: 'Không liên lạc được nhà cung cấp' }, it2).expect(200);

    // Sweeping again must not reopen a new revocation task after CLOSED_FAILED.
    await revocation().sweep(at(addDays(afterGrace(), 1)));
    const tasksAfterSecondSweep = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasksAfterSecondSweep.rowCount).toBe(1);
    expect((await rowOf(wire.id)).closed).toBe(false);

    // SUPER_ADMIN is forbidden (403); IT_ADMIN reopens (200) and a second call returns 409 NOTHING_TO_REVOKE.
    await graceOverNow(wire.id);
    await request(h.server()).post(`/api/v1/department-transfers/${wire.id}/revocations`).set(h.as(h.sa)).expect(403);
    const reopened = await request(h.server())
      .post(`/api/v1/department-transfers/${wire.id}/revocations`)
      .set(h.as(it2))
      .expect(200);
    expect(h.dataOf<{ created: number; reasonAdded: number }>(reopened)).toEqual({ created: 1, reasonAdded: 0 });
    const again = await request(h.server())
      .post(`/api/v1/department-transfers/${wire.id}/revocations`)
      .set(h.as(it2))
      .expect(409);
    expect(h.codeOf(again)).toBe('DEPARTMENT_TRANSFER.NOTHING_TO_REVOKE');

    const tasksAfterReopen = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasksAfterReopen.rowCount).toBe(2);
  }, 240_000);

  it('refuses the reopening of the revocations while the grace of the transfer has not ended: 409 REVOCATION_NOT_DUE, nothing written', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);

    const refused = await request(h.server())
      .post(`/api/v1/department-transfers/${wire.id}/revocations`)
      .set(h.as(it2))
      .expect(409);

    expect(h.codeOf(refused)).toBe('DEPARTMENT_TRANSFER.REVOCATION_NOT_DUE');
    const tasks = await h.ctx.sql.query(
      `SELECT 1 FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasks.rowCount).toBe(0);
  }, 240_000);
});
