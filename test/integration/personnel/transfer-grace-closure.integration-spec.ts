import { insertProvisioningEvidenceFor } from '../../support/evidence-file';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { ApiAccount } from '../../support/api-accounts';
import { OffboardingHarness } from '../../support/offboarding-harness';
import type { Person } from '../../support/request-harness';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();

interface DetailWire {
  phase: string;
  closure: {
    closedAt: string;
    closedByAppUserId: string | null;
    closedBySystem: boolean;
  } | null;
  snapshot: { after: { takenOn: string; rights: { assignmentId: string; outcome: string }[] } | null } | null;
}

interface ClosedRow {
  closed: boolean;
  closed_by_system: boolean;
  closed_by_app_user_id: string | null;
  snapshot_after: { takenOn: string; rights: { assignmentId: string; outcome: string }[] } | null;
}

/**
 * Transfer closure and departure overlap (SPEC 0.10 §3.3, VD A-17): closes when no old right remains open,
 * a departure recorded while REVOKING adds DEPARTURE reason without superseding, and reopen works on REVOKING transfers.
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

  const revocation = () => h.ctx.app.get(TransferRevocationService, { strict: false });
  const at = (day: string) => new Date(`${day}T12:00:00Z`);

  const example = async (): Promise<{ u: Unit; dest: Unit; person: Person; code: string }> => {
    counter += 1;
    const u = await h.departmentWithHead(`P-GC${counter}`);
    const dest = await h.departmentWithHead(`P-GC${counter}-DEST`);
    await h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(dest.department, { employeeId: it2.employeeId, account: it2 });
    const code = `GC-E${counter}`;

    return { u, dest, person: await h.worker(u.department, code), code };
  };
  const rowOf = async (id: string): Promise<ClosedRow> =>
    (
      await h.ctx.sql.query<ClosedRow>(
        `SELECT closed_at IS NOT NULL AS closed, closed_by_system, closed_by_app_user_id, snapshot_after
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

  it('closes when the last task of revocation is completed, not before', async () => {
    const { dest, person, code } = await example();
    const first = await h.seatOf(person, { subscriptionId: k2a }, code);
    const second = await h.seatOf(person, { subscriptionId: k2b }, code);
    const wire = await h.moveToday(person, dest.department);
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
    expect(detail.closure).toMatchObject({ closedByAppUserId: null, closedBySystem: true });
    expect(detail.snapshot?.after?.rights).toHaveLength(2);
    const events = await h.auditEventsOf('DEPARTMENT_TRANSFER.CLOSED', wire.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actor_kind: 'SYSTEM', actor_app_user_id: null });
    expect(events[0].after).toMatchObject({ closedBySystem: true, rights: 2, revoked: 2 });
  }, 240_000);

  it('closes at once on sweep when the person held nothing, and the person can be moved again', async () => {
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
    const refused = await later();
    expect([refused.status, h.codeOf(refused), h.detailsOf(refused)]).toEqual([
      409,
      'DEPARTMENT_TRANSFER.PENDING_EVENT_EXISTS',
      { kind: 'TRANSFER_SETTLING', effectiveOn: h.today(), eventId: wire.id },
    ]);

    const closing = await revocation().sweep(at(h.today()));

    expect(closing).toMatchObject({ closed: 1, rights: 0, failed: 0 });
    expect(await rowOf(wire.id)).toMatchObject({
      closed: true,
      closed_by_system: true,
      closed_by_app_user_id: null,
      snapshot_after: { takenOn: h.today(), rights: [] },
    });
    expect((await later()).status).toBe(201);
    expect((await revocation().sweep(at(h.today()))).closed).toBe(0);
    expect(await h.auditEventsOf('DEPARTMENT_TRANSFER.CLOSED', wire.id)).toHaveLength(1);
  }, 240_000);

  it('keeps the transfer open while a right is left and records ENDED for a right returned separately', async () => {
    const { dest, person, code } = await example();
    const kept = await h.seatOf(person, { subscriptionId: k2a }, code);
    const returned = await h.seatOf(person, { subscriptionId: k2b }, code);
    const wire = await h.moveToday(person, dest.department);
    const task = await h.open(returned, 'RETURN', { decision: { decidedRole: 'EMPLOYEE' } });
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

    await revocation().sweep(at(h.today()));

    expect((await rowOf(wire.id)).closed).toBe(false);
    expect((await detailOf(wire.id)).phase).toBe('REVOKING');
    await complete(kept);
    const closed = await rowOf(wire.id);
    expect(closed.closed).toBe(true);
    expect(closed.snapshot_after?.rights.find((right) => right.assignmentId === kept)?.outcome).toBe('REVOKED');
    expect(closed.snapshot_after?.rights.find((right) => right.assignmentId === returned)?.outcome).toBe('ENDED');
  }, 240_000);

  // VD A-17 (non-SLA part): departure recorded while transfer is REVOKING adds DEPARTURE reason with later due_on;
  // task due_on stays at earlier transfer due_on; transfer stays REVOKING and closes when task completes.
  it('VD A-17: departure recorded during REVOKING adds DEPARTURE reason without superseding and keeps earliest task due_on', async () => {
    const { dest, person, code } = await example();
    const figma = await h.seatOf(person, { subscriptionId: k2a }, code);
    const jira = await h.seatOf(person, { subscriptionId: k2b }, code);
    const transferDue = addDays(h.today(), -2);
    const wire = await h.moveToday(person, dest.department);
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query('UPDATE department_transfers SET effective_on = $2::date WHERE id = $1', [
        wire.id,
        transferDue,
      ]);
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
    await revocation().sweep(at(transferDue));
    await complete(jira);
    expect((await rowOf(wire.id)).closed).toBe(false);

    const departure = await h.recordedCase(person, { accessBlockMode: 'WITH_LAST_DAY', lastWorkingDay: h.today() });
    await h.leaveOnLastDay(departure.id).expect(200);
    await h
      .revokeRights(
        departure.id,
        {
          assignmentIds: [figma],
          accountLock: {
            note: 'Locked',
            evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE', it2)],
          },
        },
        it2,
      )
      .expect(200);

    expect((await rowOf(wire.id)).closed).toBe(false);
    expect((await detailOf(wire.id)).phase).toBe('REVOKING');
    const figmaTaskId = await taskOf(figma);
    const taskRow = (
      await h.ctx.sql.query<{ due_on: string }>(
        `SELECT to_char(due_on, 'YYYY-MM-DD') AS due_on FROM provisioning_tasks WHERE id = $1`,
        [figmaTaskId],
      )
    ).rows[0];
    expect(taskRow.due_on).toBe(transferDue);
    const reasons = (
      await h.ctx.sql.query<{ source: string; due_on: string }>(
        `SELECT source::text, to_char(due_on, 'YYYY-MM-DD') AS due_on FROM provisioning_task_reasons WHERE task_id = $1 ORDER BY created_at, id`,
        [figmaTaskId],
      )
    ).rows;
    expect(reasons).toEqual([
      { source: 'TRANSFER', due_on: transferDue },
      { source: 'DEPARTURE', due_on: h.today() },
    ]);

    await complete(figma);
    expect((await rowOf(wire.id)).closed).toBe(true);
    expect((await detailOf(wire.id)).phase).toBe('CLOSED');
  }, 240_000);

  it('does not reopen a closed-failed revocation automatically on sweep, lets IT_ADMIN reopen via POST /revocations with 0 new notices', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const wire = await h.moveToday(person, dest.department);

    await revocation().sweep(at(h.today()));

    const tasksAfterFirstSweep = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasksAfterFirstSweep.rowCount).toBe(1);
    const firstTaskId = tasksAfterFirstSweep.rows[0].id;

    await h.claim(firstTaskId, it2).expect(200);
    await h.fail(firstTaskId, { reason: 'Không liên lạc được nhà cung cấp' }, it2).expect(200);
    await h.closeFailed(firstTaskId, { reason: 'Không liên lạc được nhà cung cấp' }, it2).expect(200);

    await revocation().sweep(at(addDays(h.today(), 1)));
    const tasksAfterSecondSweep = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [seat],
    );
    expect(tasksAfterSecondSweep.rowCount).toBe(1);
    expect((await rowOf(wire.id)).closed).toBe(false);

    const noticesBeforeReopen = Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM in_app_notifications WHERE subject_id = $1 AND code = 'TRANSFER_RIGHTS_REVOKING'`,
          [wire.id],
        )
      ).rows[0].n,
    );
    await request(h.server()).post(`/api/v1/department-transfers/${wire.id}/revocations`).set(h.as(h.sa)).expect(403);
    const reopened = await request(h.server())
      .post(`/api/v1/department-transfers/${wire.id}/revocations`)
      .set(h.as(it2))
      .expect(200);
    expect(h.dataOf<{ created: number; reasonAdded: number }>(reopened)).toEqual({ created: 1, reasonAdded: 0 });
    const noticesAfterReopen = Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM in_app_notifications WHERE subject_id = $1 AND code = 'TRANSFER_RIGHTS_REVOKING'`,
          [wire.id],
        )
      ).rows[0].n,
    );
    expect(noticesAfterReopen).toBe(noticesBeforeReopen);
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

  it('refuses reopening revocations for a PENDING transfer: 409 REVOCATION_NOT_DUE, nothing written', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2a }, code);
    const pending = await h.recorded({
      employeeId: person.employeeId,
      toDepartmentId: dest.department.id,
      effectiveOn: h.day(30),
      groundsNote: h.groundsNote,
    });

    const refused = await request(h.server())
      .post(`/api/v1/department-transfers/${pending.id}/revocations`)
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
