import { addDays } from '../../../src/core/business-date';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import { insertPendingEvidence } from '../../support/evidence-file';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';
import type { ApiAccount } from '../../support/api-accounts';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();

interface TaskRow {
  id: string;
  assignment_id: string;
  status: string;
  revocation_source: string | null;
  created_by_system: boolean;
  default_responsible_employee_id: string | null;
  due_on: string | null;
}

/** Finds the next Saturday on or after `day`. */
function nextSaturdayOnOrAfter(day: string): string {
  let cursor = day;
  while (new Date(`${cursor}T00:00:00Z`).getUTCDay() !== 6) cursor = addDays(cursor, 1);

  return cursor;
}

/**
 * Transfer revocation sweep (SPEC 0.10 §3.3, VD A-6..A-9): effective transfers open revocations immediately on sweep
 * with `due_on = max(effectiveOn, openedOn)` (calendar day), no new notification from sweep, and 0-right transfers close on sweep.
 */
describe('transfer revocation sweep (integration, real PostgreSQL)', () => {
  let k1: string;
  let k2: string;
  let k2b: string;
  let internal: string;
  let it2: ApiAccount;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    k1 = await h.subscription(40, 'K1');
    k2 = await h.subscription(40, 'K2');
    k2b = await h.subscription(40, 'K2');
    internal = await h.plan('K5');
    it2 = await handOthersToSecondItAdmin(h);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  const revocation = () => h.ctx.app.get(TransferRevocationService, { strict: false });
  const at = (day: string) => new Date(`${day}T12:00:00Z`);

  const example = async (): Promise<{ u: Unit; dest: Unit; person: Person; code: string }> => {
    counter += 1;
    const u = await h.departmentWithHead(`P-GS${counter}`);
    const dest = await h.departmentWithHead(`P-GS${counter}-DEST`);
    await h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(dest.department, { employeeId: it2.employeeId, account: it2 });
    const code = `GS-E${counter}`;

    return { u, dest, person: await h.worker(u.department, code), code };
  };
  const tasksOf = async (assignmentIds: string[]): Promise<TaskRow[]> =>
    (
      await h.ctx.sql.query<TaskRow>(
        `SELECT id, assignment_id, status::text, revocation_source::text, created_by_system,
                default_responsible_employee_id, to_char(due_on, 'YYYY-MM-DD') AS due_on
           FROM provisioning_tasks WHERE kind = 'REVOKE' AND assignment_id = ANY($1::uuid[]) ORDER BY assignment_id, created_at`,
        [assignmentIds],
      )
    ).rows;
  const reasonsOf = async (taskId: string) =>
    (
      await h.ctx.sql.query<{
        source: string;
        decided_role: string;
        reference_kind: string | null;
        reference_id: string | null;
        due_on: string | null;
      }>(
        `SELECT source::text, decided_role, reference_kind, reference_id, to_char(due_on, 'YYYY-MM-DD') AS due_on
           FROM provisioning_task_reasons WHERE task_id = $1 ORDER BY created_at, id`,
        [taskId],
      )
    ).rows;
  const noticeCountOf = async (transferId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM in_app_notifications WHERE subject_id = $1`,
          [transferId],
        )
      ).rows[0].n,
    );

  // VD A-6: sweep on effective day opens tasks due on effectiveOn in destination IT queue, phase REVOKING, 0 new notices.
  it('VD A-6: opens revocations on effective day with due_on = effectiveOn in destination IT queue and sends no new notice', async () => {
    const { dest, person, code } = await example();
    const seats = [
      await h.seatOf(person, { subscriptionId: k1 }, code),
      await h.seatOf(person, { subscriptionId: k2 }, code),
      await h.seatOf(person, { planId: internal }, code),
    ];
    const wire = await h.moveToday(person, dest.department);
    const noticesBeforeSweep = await noticeCountOf(wire.id);

    const pass = await revocation().sweep(at(h.today()));

    expect(pass).toMatchObject({ transfers: 1, rights: 3, failed: 0 });
    const tasks = await tasksOf(seats);
    expect(tasks.map((task) => task.assignment_id).sort()).toEqual([...seats].sort());
    for (const task of tasks) {
      expect(task).toMatchObject({
        status: 'QUEUED',
        revocation_source: 'TRANSFER',
        created_by_system: true,
        default_responsible_employee_id: it2.employeeId,
        due_on: h.today(),
      });
      expect(await reasonsOf(task.id)).toEqual([
        {
          source: 'TRANSFER',
          decided_role: 'TRANSFER_PROCESS',
          reference_kind: 'DEPARTMENT_TRANSFER',
          reference_id: wire.id,
          due_on: h.today(),
        },
      ]);
    }
    expect(h.dataOf<{ phase: string }>(await h.readTransfer(wire.id).expect(200)).phase).toBe('REVOKING');
    const events = await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', wire.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actor_kind: 'SYSTEM', actor_app_user_id: null });
    expect(events[0].after).toMatchObject({ tasksCreated: 3, reasonsAdded: 0 });
    expect(await noticeCountOf(wire.id)).toBe(noticesBeforeSweep);
  }, 240_000);

  // VD A-7: first sweep runs 2 days after effectiveOn -> due_on = sweep day (max(effectiveOn, openedOn)).
  it('VD A-7: sets due_on to the sweep day when the first sweep runs after effectiveOn', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2 }, code);
    const wire = await h.moveToday(person, dest.department);
    const later = addDays(h.today(), 2);

    const pass = await revocation().sweep(at(later));

    expect(pass).toMatchObject({ transfers: 1, rights: 1, failed: 0 });
    const tasks = await tasksOf([seat]);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].due_on).toBe(later);
    expect((await reasonsOf(tasks[0].id))[0].due_on).toBe(later);
    expect(wire.id).toBeTruthy();
  }, 240_000);

  // VD A-7b: seat granted via Request BEFORE effectiveOn, first sweep runs 2 days after effectiveOn -> due_on = sweep day (SPEC §3.3.4, §14.1).
  it('VD A-7b: uses sweep day (not effectiveOn) when a Request-granted seat has granted_on before effectiveOn and first sweep runs late', async () => {
    const { u, dest } = await example();
    const year = Number(h.today().slice(0, 4));
    await h.budgetFor(u, { total: 500_000_000, year });
    await h.budgetFor(u, { total: 500_000_000, year: year + 1 });
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2026-01-05' WHERE employee_id = $1`, [
      u.member.employeeId,
    ]);
    const planId = await h.planOf(k2);
    const reqId = await h.waitingForApprover(u, planId, { amount: 6_000_000 });
    await h.decideSpend(reqId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const grantTask = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await h.grant({ requestId: reqId, subscriptionId: k2 }).expect(201),
    ).task;
    const evidenceId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });
    await h
      .complete(grantTask.id, { evidence: 'Provisioned before transfer', evidenceDocumentIds: [evidenceId] }, h.it1)
      .expect(200);

    const grantedBefore = addDays(h.today(), -3);
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE license_assignments DISABLE TRIGGER USER');
      await h.ctx.sql.query(
        `UPDATE license_assignments SET valid_from = $2::date, granted_on = $2::date WHERE id = $1`,
        [grantTask.assignmentId, grantedBefore],
      );
      await h.ctx.sql.query('ALTER TABLE license_assignments ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    const wire = await h.moveToday(u.member, dest.department);
    const later = addDays(h.today(), 2);

    const pass = await revocation().sweep(at(later));

    expect(pass).toMatchObject({ transfers: 1, rights: 1, failed: 0 });
    const tasks = await tasksOf([grantTask.assignmentId]);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].due_on).toBe(later);
    expect((await reasonsOf(tasks[0].id))[0].due_on).toBe(later);
    expect(wire.id).toBeTruthy();
  }, 240_000);

  // VD A-8 (sweep part): Saturday effectiveOn swept on Saturday sets due_on to that Saturday (calendar day).
  it('VD A-8: sweeps on Saturday and keeps due_on on Saturday without shifting to Monday', async () => {
    const { dest, person, code } = await example();
    const seat = await h.seatOf(person, { subscriptionId: k2 }, code);
    const wire = await h.moveToday(person, dest.department);
    const sat = nextSaturdayOnOrAfter(h.today());
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query('UPDATE department_transfers SET effective_on = $2::date WHERE id = $1', [wire.id, sat]);
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    const pass = await revocation().sweep(at(sat));

    expect(pass.rights).toBeGreaterThanOrEqual(1);
    const tasks = await tasksOf([seat]);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].due_on).toBe(sat);
  }, 240_000);

  it('is idempotent: a second pass adds no task, reason, notice, or audit event', async () => {
    const { dest, person, code } = await example();
    const seats = [
      await h.seatOf(person, { subscriptionId: k2 }, code),
      await h.seatOf(person, { planId: internal }, code),
    ];
    const wire = await h.moveToday(person, dest.department);
    await revocation().sweep(at(h.today()));
    const before = {
      tasks: await tasksOf(seats),
      notices: await noticeCountOf(wire.id),
      events: await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', wire.id),
    };

    const again = await revocation().sweep(at(h.today()));
    await revocation().sweep(at(addDays(h.today(), 3)));

    expect(again).toMatchObject({ transfers: 0, rights: 0, failed: 0 });
    expect({
      tasks: await tasksOf(seats),
      notices: await noticeCountOf(wire.id),
      events: await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', wire.id),
    }).toEqual(before);
    expect(before.tasks).toHaveLength(2);
  }, 240_000);

  it('adds TRANSFER reason to an existing live task of another source without creating a second task', async () => {
    const { dest, person, code } = await example();
    const returned = await h.seatOf(person, { subscriptionId: k2 }, code);
    const other = await h.seatOf(person, { planId: internal }, code);
    const wire = await h.moveToday(person, dest.department);
    const live = await h.open(returned, 'RETURN', { decision: { decidedRole: 'EMPLOYEE' } });

    const pass = await revocation().sweep(at(h.today()));

    expect(pass.rights).toBe(2);
    const tasks = await tasksOf([returned, other]);
    expect(tasks).toHaveLength(2);
    expect(tasks.find((task) => task.assignment_id === returned)?.id).toBe(live.taskId);
    expect((await reasonsOf(live.taskId)).map((reason) => reason.source)).toEqual(['RETURN', 'TRANSFER']);
    expect((await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', wire.id))[0].after).toMatchObject({
      tasksCreated: 1,
      reasonsAdded: 1,
    });
  }, 240_000);

  it('takes back only open rights named in snapshot_before and ignores ended or newly granted rights', async () => {
    const { dest, person, code } = await example();
    const ended = await h.seatOf(person, { subscriptionId: k2 }, code);
    const held = await h.seatOf(person, { planId: internal }, code);
    const task = await h.open(ended, 'RETURN', { decision: { decidedRole: 'EMPLOYEE' } });
    await h.claim(task.taskId).expect(200);
    await h.revoked(task.taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Removed from the workspace' }).expect(200);
    const wire = await h.moveToday(person, dest.department);
    const later = await h.seatOf(person, { subscriptionId: k2b }, code);

    const pass = await revocation().sweep(at(h.today()));

    expect(pass).toMatchObject({ transfers: 1, rights: 1 });
    expect((await tasksOf([held])).map((row) => row.revocation_source)).toEqual(['TRANSFER']);
    expect(await tasksOf([later])).toEqual([]);
    expect((await tasksOf([ended])).map((row) => row.revocation_source)).toEqual(['RETURN']);
    expect((await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', wire.id))[0].after).toMatchObject({
      tasksCreated: 1,
    });
  }, 240_000);

  // VD A-9 (sweep part): 0 rights closes on sweep and opens no task; pending transfer is untouched.
  it('VD A-9: closes a 0-right transfer on sweep and ignores a pending transfer', async () => {
    const { dest, person } = await example();
    const wire = await h.moveToday(person, dest.department);
    const waiting = await example();
    const pending = await h.recorded({
      employeeId: waiting.person.employeeId,
      toDepartmentId: waiting.dest.department.id,
      effectiveOn: h.day(30),
      groundsNote: h.groundsNote,
    });

    const pass = await revocation().sweep(at(h.today()));

    expect(pass).toMatchObject({ rights: 0, closed: 1, failed: 0 });
    expect(h.dataOf<{ phase: string }>(await h.readTransfer(wire.id).expect(200)).phase).toBe('CLOSED');
    expect(await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', wire.id)).toEqual([]);
    expect(await h.auditEventsOf('DEPARTMENT_TRANSFER.REVOCATION_OPENED', pending.id)).toEqual([]);
  }, 240_000);
});
