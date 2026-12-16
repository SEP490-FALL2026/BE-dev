import { insertProvisioningEvidenceFor } from '../../support/evidence-file';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { nthWorkingDayFrom } from '../../../src/core/working-days';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import type { SystemActor } from '../../../src/modules/licensing/public/licensing.types';
import { RevocationOverdueService } from '../../../src/modules/personnel/departure-deadline/revocation-overdue.service';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { ApiAccount } from '../../support/api-accounts';
import { DashboardHarness } from '../../support/dashboard-harness';
import type { Department, Person } from '../../support/request-harness';

const h = new DashboardHarness();
const LOCK = { note: 'Đã khóa tài khoản công ty, phiên và token thiết bị' };
const NO_DAYS_OFF: ReadonlySet<string> = new Set();

interface ReportWire {
  from: string;
  to: string;
  source: string | null;
  groupBy: string;
  completed: number;
  onTime: number;
  overdueOpen: number;
  medianWorkingDays: number | null;
  onTimeRate: number | null;
  rows: {
    key: { id: string | null; name: string | null };
    completed: number;
    onTime: number;
    overdueOpen: number;
    medianWorkingDays: number | null;
    onTimeRate: number | null;
  }[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
}

/**
 * RD.2 (SPEC P22, R5 E3, E7, QĐ-110c): the report of the SLA of the revocations on real PostgreSQL. Departures and transfers are made through their routes, the
 * windows are aged by SQL where a test needs a deadline in the past, and the tasks are done through the route of the IT Admin: what the report says of
 * on time, late and overdue is what the IT Admin did. A transfer's tasks carry no deadline (D-99), so its deadline is worked out the same way as a
 * departure's; the sweeper of the overdue notices judges departures only and stays silent about a transfer (D-124).
 */
describe('the report of the SLA of the revocations (integration, real PostgreSQL)', () => {
  let des: { department: Department; head: Person };
  let eng: { department: Department; head: Person };
  let it1: ApiAccount;
  let it2: Person;
  let desPool: string;
  let engPool: string;
  let counter = 0;
  let transferOverdue: { id: string; mover: Person & { code: string }; tasks: string[] };
  let openDeparture: string;

  const today = () => h.today();
  const person = async (department: Department): Promise<Person & { code: string }> => {
    const code = `SLA-${(counter += 1)}`;

    return Object.assign(await h.employeeIn(department, code), { code });
  };
  const report = async (
    account: ApiAccount,
    query: Record<string, string | number> = {},
    status = 200,
  ): Promise<ReportWire> => {
    const response = await request(h.server())
      .get('/api/v1/reports/revocation-sla')
      .query({ from: addDays(today(), -30), to: addDays(today(), 5), ...query })
      .set(h.as(account));
    expect(response.status).toBe(status);

    return status === 200 ? h.dataOf<ReportWire>(response) : (response.body as ReportWire);
  };
  const taskIdsOf = async (referenceId: string): Promise<string[]> =>
    (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT t.id FROM provisioning_tasks t JOIN provisioning_task_reasons r ON r.task_id = t.id
          WHERE r.reference_id = $1 AND t.kind = 'REVOKE' ORDER BY t.id`,
        [referenceId],
      )
    ).rows.map((row) => row.id);
  const finish = async (taskId: string, by: ApiAccount): Promise<void> => {
    await h.claim(taskId, by).expect(200);
    await h
      .revoked(
        taskId,
        {
          completion: 'ACCOUNT_REMOVED',
          evidence: 'đã xóa tài khoản',
          evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, by)],
        },
        by,
      )
      .expect(200);
  };

  /** A departure blocked now whose person holds a K2 seat, the account locked and the rights opened for the IT Admin: the tasks exist and wait. */
  const departure = async (department: Department, pool: string, by: ApiAccount) => {
    const leaver = await person(department);
    await h.rightOf(leaver, leaver.code, { subscriptionId: pool });
    const wire = await h.recordedCase(leaver, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: today() });
    await h
      .lockAccount(
        wire.id,
        { ...LOCK, evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE', by)] },
        by,
      )
      .expect(200);
    await h.revokeRights(wire.id, {}, by).expect(200);

    return { leaver, id: wire.id, tasks: await taskIdsOf(wire.id) };
  };
  /** The window of the departure moved to a chosen last working day (disabling table guards in fixture). */
  const ageOn = async (caseId: string, lastDay: string): Promise<void> => {
    await h.ctx.sql.query('BEGIN');
    try {
      // A case of a person who has left keeps its days: only this fixture, to put its window in the past, turns the guard of the table off.
      await h.ctx.sql.query('ALTER TABLE offboarding_cases DISABLE TRIGGER USER');
      // A departure blocked now has no handover day: revocation_due_on equals last_working_day (SPEC §3.2).
      await h.ctx.sql.query(
        `UPDATE offboarding_cases SET last_working_day = $2, departure_effective_on = $3, revocation_due_on = $2 WHERE id = $1`,
        [caseId, lastDay, addDays(lastDay, 1)],
      );
      await h.ctx.sql.query('ALTER TABLE offboarding_cases ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
  };
  /** The window of the departure moved back so its deadline is in the past (the way the tests of the deadline age a case). */
  const age = (caseId: string, daysAgo: number): Promise<void> => ageOn(caseId, addDays(today(), -daysAgo));
  /** Moves a transfer's effective_on and its TRANSFER reason/task due_on to chosen days (disabling table guards in fixture). */
  const moveEffective = async (
    transferId: string,
    effectiveOn: string,
    reasonDueOn: string = effectiveOn,
  ): Promise<void> => {
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query('ALTER TABLE provisioning_task_reasons DISABLE TRIGGER USER');
      await h.ctx.sql.query('UPDATE department_transfers SET effective_on = $2 WHERE id = $1', [
        transferId,
        effectiveOn,
      ]);
      await h.ctx.sql.query(
        `UPDATE provisioning_task_reasons SET due_on = $2 WHERE reference_kind = 'DEPARTMENT_TRANSFER' AND reference_id = $1`,
        [transferId, reasonDueOn],
      );
      await h.ctx.sql.query(
        `UPDATE provisioning_tasks SET due_on = $2 WHERE id IN (
           SELECT task_id FROM provisioning_task_reasons WHERE reference_kind = 'DEPARTMENT_TRANSFER' AND reference_id = $1
         )`,
        [transferId, reasonDueOn],
      );
      await h.ctx.sql.query('ALTER TABLE provisioning_task_reasons ENABLE TRIGGER USER');
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }
  };
  /** A person with a K2 seat moves between departments; sweep opens revocation, then effective_on/due_on are aged by `daysAgo`. */
  const transfer = async (from: Department, to: Department, pool: string, daysAgo: number) => {
    const mover = await person(from);
    const assignmentId = await h.rightOf(mover, mover.code, { subscriptionId: pool });
    await h.moveToday(mover, to);
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM department_transfers WHERE employee_id = $1 ORDER BY recorded_at DESC LIMIT 1',
      [mover.employeeId],
    );
    await h.ctx.app.get(TransferRevocationService, { strict: false }).sweep(new Date());
    if (daysAgo > 0) await moveEffective(rows[0].id, addDays(today(), -daysAgo));

    return { id: rows[0].id, mover, assignmentId, tasks: await taskIdsOf(rows[0].id) };
  };

  beforeAll(async () => {
    await h.start();
    it1 = h.it1;
    des = await h.departmentWithHead('P-SLA-DES');
    eng = await h.departmentWithHead('P-SLA-ENG');
    it2 = await h.staff(eng.department, 'SLA-IT2', 'IT_ADMIN');
    await h.setItAdminInCharge(des.department, { employeeId: it1.employeeId, account: it1 });
    await h.setItAdminInCharge(eng.department, it2);
    desPool = await h.subscription(40, 'K2');
    engPool = await h.subscription(40, 'K2');

    // Departures: U1 late (done after the deadline), U2 on time, U3 open past the deadline, U4 on time in the other department.
    const u1 = await departure(des.department, desPool, it1);
    await age(u1.id, 8);
    for (const task of u1.tasks) await finish(task, it1);
    const u2 = await departure(des.department, desPool, it1);
    for (const task of u2.tasks) await finish(task, it1);
    const u3 = await departure(des.department, desPool, it1);
    await age(u3.id, 8);
    openDeparture = u3.id;
    const u4 = await departure(eng.department, engPool, it2.account);
    for (const task of u4.tasks) await finish(task, it2.account);

    // Transfers: T1 into ENG effective 9 days ago and done late; T2 into DES effective today and done on time; T3 into DES effective 9 days ago and still open.
    const t1 = await transfer(des.department, eng.department, desPool, 9);
    for (const task of t1.tasks) await finish(task, it2.account);
    const t2 = await transfer(eng.department, des.department, engPool, 0);
    for (const task of t2.tasks) await finish(task, it1);
    transferOverdue = await transfer(eng.department, des.department, engPool, 9);
  }, 600000);

  afterAll(async () => {
    await h.stop();
  });

  it('gives the figures of the whole company to the Super Admin: completed, on time, overdue open, the median and the share', async () => {
    const all = await report(h.sa);

    // Completed: U1 (late), U2, U4, T1 (late), T2; open past the deadline: U3 and T3.
    expect([all.completed, all.onTime, all.overdueOpen]).toEqual([5, 3, 2]);
    expect(all.onTimeRate).toBeCloseTo(3 / 7, 10);
    expect(all.medianWorkingDays).toEqual(expect.any(Number));
    expect(all.source).toBeNull();
    expect(all.groupBy).toBe('department');
  });

  it('tells departures from transfers with `source`, and gives each its own figures', async () => {
    const departures = await report(h.sa, { source: 'OFFBOARDING' });
    const transfers = await report(h.sa, { source: 'TRANSFER' });

    expect([departures.completed, departures.onTime, departures.overdueOpen]).toEqual([3, 2, 1]);
    expect([transfers.completed, transfers.onTime, transfers.overdueOpen]).toEqual([2, 1, 1]);
    expect(departures.source).toBe('OFFBOARDING');
    expect(transfers.source).toBe('TRANSFER');
  });

  it('an IT Admin reads only the departments in charge: no row, no figure of another department', async () => {
    const asIt1 = await report(it1);
    const asIt2 = await report(it2.account);

    // DES: U1, U2, U3 and the transfers into DES (T2 done on time, T3 open past the deadline).
    expect([asIt1.completed, asIt1.onTime, asIt1.overdueOpen]).toEqual([3, 2, 2]);
    // ENG: U4 and T1.
    expect([asIt2.completed, asIt2.onTime, asIt2.overdueOpen]).toEqual([2, 1, 0]);
    expect(asIt1.rows.map((row) => row.key.name)).toEqual([`Department ${des.department.code}`]);
    expect(asIt2.rows.map((row) => row.key.name)).toEqual([`Department ${eng.department.code}`]);
  });

  it('groups by department or by IT Admin, the ones with the most overdue first, named, and pages the rows', async () => {
    const byDepartment = await report(h.sa, { groupBy: 'department' });
    const byItAdmin = await report(h.sa, { groupBy: 'itAdmin' });

    expect(byDepartment.rows.map((row) => [row.key.id, row.completed, row.onTime, row.overdueOpen])).toEqual([
      [des.department.id, 3, 2, 2],
      [eng.department.id, 2, 1, 0],
    ]);
    expect(byDepartment.pagination).toEqual({ page: 1, pageSize: 20, totalItems: 2, totalPages: 1 });
    // The tasks go to the IT Admin in charge of the department of the departure, and of the new department of a transfer.
    expect(byItAdmin.rows.map((row) => [row.key.id, row.completed, row.overdueOpen])).toEqual([
      [it1.employeeId, 3, 2],
      [it2.employeeId, 2, 0],
    ]);
    expect(byItAdmin.rows.every((row) => typeof row.key.name === 'string')).toBe(true);

    const second = await report(h.sa, { groupBy: 'department', pageSize: 1, page: 2 });
    expect(second.rows.map((row) => row.key.id)).toEqual([eng.department.id]);
    expect(second.pagination).toEqual({ page: 2, pageSize: 1, totalItems: 2, totalPages: 2 });
  });

  it('counts a window by the day it opens on: a range that holds none reports nothing, not a zero rate', async () => {
    const none = await report(h.sa, { from: addDays(today(), -200), to: addDays(today(), -190) });

    expect([none.completed, none.onTime, none.overdueOpen, none.rows.length]).toEqual([0, 0, 0, 0]);
    expect([none.medianWorkingDays, none.onTimeRate]).toEqual([null, null]);
    expect('transferReRequests' in none).toBe(false);
  });

  it('refuses a range that ends before it starts or lasts over a year, a source or a grouping that does not exist, with 422', async () => {
    const refusals: Record<string, string | number>[] = [
      { from: addDays(today(), 3), to: addDays(today(), 1) },
      { from: addDays(today(), -400), to: today() },
      { source: 'RETURN' },
      { groupBy: 'person' },
      { pageSize: 101 },
      { from: 'soon' },
    ];
    for (const query of refusals) await report(h.sa, query, 422);
  });

  it('answers the Super Admin and the IT Admin only', async () => {
    const answers: number[] = [];
    for (const account of [h.sa, it1, des.head.account, h.finance, h.employee])
      answers.push((await request(h.server()).get('/api/v1/reports/revocation-sla').set(h.as(account))).status);

    expect(answers).toEqual([200, 200, 403, 403, 403]);
    expect((await request(h.server()).get('/api/v1/reports/revocation-sla')).status).toBe(401);
  });

  describe('SPEC §3.8 & 0.5 §3.8: TRANSFER reason dueOn (A-8, A-17, A-22) and standalone TASK units (A-21)', () => {
    const setTaskCompletedAt = async (taskId: string, day: string): Promise<void> => {
      await h.ctx.sql.query('BEGIN');
      try {
        await h.ctx.sql.query('ALTER TABLE provisioning_tasks DISABLE TRIGGER USER');
        await h.ctx.sql.query(`UPDATE provisioning_tasks SET completed_at = $2::timestamptz WHERE id = $1`, [
          taskId,
          `${day}T05:00:00.000Z`,
        ]);
        await h.ctx.sql.query('ALTER TABLE provisioning_tasks ENABLE TRIGGER USER');
        await h.ctx.sql.query('COMMIT');
      } catch (error) {
        await h.ctx.sql.query('ROLLBACK');
        throw error;
      }
    };

    it('VD A-22: TRANSFER unit uses effectiveOn as startOn and TRANSFER reason due_on as dueOn, with no transferReRequests', async () => {
      const effectiveDay = addDays(today(), -21);
      const tr = await transfer(des.department, eng.department, desPool, 0);
      // Simulates A-7: effective 21 days ago, sweep opened revocation with due_on = today; completing today is on time.
      await moveEffective(tr.id, effectiveDay, today());
      for (const task of tr.tasks) await finish(task, it2.account);

      const res = await report(h.sa, { source: 'TRANSFER', from: effectiveDay, to: effectiveDay });

      expect(res).toMatchObject({ completed: 1, onTime: 1, overdueOpen: 0, source: 'TRANSFER' });
      expect('transferReRequests' in res).toBe(false);
    });

    it('VD A-8 (SLA): transfer effective on a Saturday with due_on = that Saturday completed on Monday is late', async () => {
      // Find a Saturday at least 14 days ago (disjoint from beforeAll transfers) so Monday = sat + 2 <= today.
      let sat = addDays(today(), -15);
      while (new Date(`${sat}T00:00:00.000Z`).getUTCDay() !== 6) sat = addDays(sat, -1);
      const mon = addDays(sat, 2);
      const tr = await transfer(des.department, eng.department, desPool, 0);
      await moveEffective(tr.id, sat, sat);
      for (const task of tr.tasks) {
        await finish(task, it2.account);
        await setTaskCompletedAt(task, mon);
      }

      const res = await report(h.sa, { source: 'TRANSFER', from: sat, to: sat });

      expect(res).toMatchObject({ completed: 1, onTime: 0, overdueOpen: 0, source: 'TRANSFER' });
    });

    it('VD A-17 (SLA): TRANSFER unit uses TRANSFER reason due_on even when same task has an earlier DEPARTURE reason', async () => {
      const effectiveDay = addDays(today(), -25);
      const transferReasonDue = addDays(today(), -22);
      const departureReasonDue = addDays(today(), -26);
      const completedDay = addDays(today(), -23);
      const tr = await transfer(des.department, eng.department, desPool, 0);
      await moveEffective(tr.id, effectiveDay, transferReasonDue);
      // Record departure for same person in ENG and open revocation on same assignment -> adds DEPARTURE reason on the same task.
      const wire = await h.recordedCase(tr.mover, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: today() });
      await h
        .lockAccount(
          wire.id,
          { ...LOCK, evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE', it2.account)] },
          it2.account,
        )
        .expect(200);
      await h.revokeRights(wire.id, {}, it2.account).expect(200);

      // Force task.due_on = departureReasonDue (earlier than completedDay), while TRANSFER reason due_on stays transferReasonDue (after completedDay).
      await h.ctx.sql.query('BEGIN');
      try {
        await h.ctx.sql.query('ALTER TABLE provisioning_task_reasons DISABLE TRIGGER USER');
        await h.ctx.sql.query(
          `UPDATE provisioning_task_reasons SET due_on = $2 WHERE reference_kind = 'OFFBOARDING_CASE' AND reference_id = $1`,
          [wire.id, departureReasonDue],
        );
        await h.ctx.sql.query(`UPDATE provisioning_tasks SET due_on = $2 WHERE id = ANY($1::uuid[])`, [
          tr.tasks,
          departureReasonDue,
        ]);
        await h.ctx.sql.query('ALTER TABLE provisioning_task_reasons ENABLE TRIGGER USER');
        await h.ctx.sql.query('COMMIT');
      } catch (error) {
        await h.ctx.sql.query('ROLLBACK');
        throw error;
      }

      for (const task of tr.tasks) {
        await finish(task, it2.account);
        await setTaskCompletedAt(task, completedDay);
      }

      const res = await report(h.sa, { source: 'TRANSFER', from: effectiveDay, to: effectiveDay });

      // Completed on D-23 <= TRANSFER reason due_on (D-22) -> onTime: 1 (even though task.due_on was D-26).
      expect(res).toMatchObject({ completed: 1, onTime: 1, overdueOpen: 0, source: 'TRANSFER' });
    });

    it('VD A-40 (D15-19): TRANSFER dueOn still uses earliest reason due_on from a CLOSED_FAILED task after reopen', async () => {
      const effectiveDay = addDays(today(), -6);
      const tr = await transfer(des.department, eng.department, desPool, 0);
      await moveEffective(tr.id, effectiveDay, effectiveDay);

      // IT fails and closes the first task as CLOSED_FAILED through the normal routes.
      const [firstTaskId] = tr.tasks;
      await h.claim(firstTaskId, it2.account).expect(200);
      await h.fail(firstTaskId, { reason: 'Vendor unreachable' }, it2.account).expect(200);
      await h.closeFailed(firstTaskId, { reason: 'Vendor unreachable' }, it2.account).expect(200);

      // Destination IT Admin reopens revocation on today() -> new task gets due_on = today(), completed today().
      await request(h.server())
        .post(`/api/v1/department-transfers/${tr.id}/revocations`)
        .set(h.as(it2.account))
        .expect(200);
      const reopenedTasks = (await taskIdsOf(tr.id)).filter((id) => id !== firstTaskId);
      expect(reopenedTasks).toHaveLength(1);
      for (const task of reopenedTasks) await finish(task, it2.account);

      const res = await report(h.sa, { source: 'TRANSFER', from: effectiveDay, to: effectiveDay });

      // Earliest reason due_on is effectiveDay (from the CLOSED_FAILED task), so completing today() is late (onTime = 0).
      expect(res).toMatchObject({ completed: 1, onTime: 0, overdueOpen: 0, source: 'TRANSFER' });
    });

    it('VD A-41 (D15-20): OFFBOARDING startOn = dueOn = lastWorkingDay (before = 0 wd onTime, Fri->Mon = 2 wd late, day-before-from excluded)', async () => {
      // Pick a Friday at least 50 days ago so the [windowFrom, windowTo] slice is completely disjoint from beforeAll and other tests.
      let fri = addDays(today(), -50);
      while (new Date(`${fri}T00:00:00.000Z`).getUTCDay() !== 5) fri = addDays(fri, -1);
      const thu = addDays(fri, -1);
      const mon = addDays(fri, 3);
      const windowFrom = addDays(fri, -17);
      const windowTo = addDays(fri, 13);
      const dayBeforeFrom = addDays(windowFrom, -1);

      // Case X (ENG): lastWorkingDay = Friday, completed Thursday -> onTime = true, workingDays = 0.
      const caseX = await departure(eng.department, engPool, it2.account);
      await ageOn(caseX.id, fri);
      for (const task of caseX.tasks) {
        await finish(task, it2.account);
        await setTaskCompletedAt(task, thu);
      }

      // Case Y (DES): lastWorkingDay = Friday, completed Monday -> onTime = false, workingDays = 2 (Fri, Mon).
      const caseY = await departure(des.department, desPool, it1);
      await ageOn(caseY.id, fri);
      for (const task of caseY.tasks) {
        await finish(task, it1);
        await setTaskCompletedAt(task, mon);
      }

      // Case Z (DES): lastWorkingDay = windowFrom - 1 -> outside [windowFrom, windowTo], must not be counted.
      const caseZ = await departure(des.department, desPool, it1);
      await ageOn(caseZ.id, dayBeforeFrom);
      for (const task of caseZ.tasks) {
        await finish(task, it1);
        await setTaskCompletedAt(task, dayBeforeFrom);
      }

      const res = await report(h.sa, {
        source: 'OFFBOARDING',
        from: windowFrom,
        to: windowTo,
        groupBy: 'department',
      });

      expect(res).toMatchObject({
        completed: 2,
        onTime: 1,
        overdueOpen: 0,
        medianWorkingDays: 1,
        source: 'OFFBOARDING',
      });
      const engRow = res.rows.find((row) => row.key.id === eng.department.id);
      const desRow = res.rows.find((row) => row.key.id === des.department.id);
      expect(engRow).toMatchObject({ completed: 1, onTime: 1, overdueOpen: 0, medianWorkingDays: 0 });
      expect(desRow).toMatchObject({ completed: 1, onTime: 0, overdueOpen: 0, medianWorkingDays: 2 });
    });

    it('VD A-21: source=TASK counts standalone RETURN (late) and PLAN_SWITCH (on time) and excludes a task that also has a TRANSFER reason', async () => {
      const system: SystemActor = { kind: 'SYSTEM', correlationId: 'sla-vd-a21' };
      const runner = h.ctx.app.get(TransactionRunner);
      const licensing = h.ctx.app.get(LicensingApi);

      // 1) RETURN task with due_on = today - 4, completed today -> late.
      const p1 = await person(des.department);
      const seat1 = await h.rightOf(p1, p1.code, { subscriptionId: desPool });
      const retTask = await runner.run((tx) =>
        licensing.openRevocation(tx, system, {
          assignmentId: seat1,
          source: 'RETURN',
          decision: { decidedRole: 'EMPLOYEE', decidedByEmployeeId: p1.employeeId },
          timing: { dueOn: addDays(today(), -4) },
        }),
      );
      await finish(retTask.taskId, it1);

      // 2) PLAN_SWITCH task with due_on = today, completed today -> on time.
      const p2 = await person(des.department);
      const seat2 = await h.rightOf(p2, p2.code, { subscriptionId: desPool });
      const switchTask = await runner.run((tx) =>
        licensing.openRevocation(tx, system, {
          assignmentId: seat2,
          source: 'PLAN_SWITCH',
          decision: { decidedRole: 'SYSTEM' },
          timing: { dueOn: today() },
        }),
      );
      await finish(switchTask.taskId, it1);

      // 3) Task with BOTH TRANSFER and RETURN reasons -> belongs to TRANSFER, NOT TASK.
      const tr = await transfer(des.department, eng.department, desPool, 0);
      await runner.run((tx) =>
        licensing.openRevocation(tx, system, {
          assignmentId: tr.assignmentId,
          source: 'RETURN',
          decision: { decidedRole: 'EMPLOYEE', decidedByEmployeeId: tr.mover.employeeId },
          timing: { dueOn: today() },
        }),
      );
      for (const task of tr.tasks) await finish(task, it2.account);

      const res = await report(h.sa, { source: 'TASK', from: today(), to: today() });

      expect(res).toMatchObject({ completed: 2, onTime: 1, overdueOpen: 0, source: 'TASK' });
    });
  });

  it('D-124: the sweeper of the overdue notices tells of the late departure and says nothing of the transfer past its deadline', async () => {
    // The sweeper tells on a working day only: judge the pass at the next working day, when both the departure and the transfer are overdue.
    const nextWorkingDay = nthWorkingDayFrom(addDays(today(), 1), 1, NO_DAYS_OFF);
    const told = await h.ctx.app
      .get(RevocationOverdueService, { strict: false })
      .noticeOverdue(new Date(`${nextWorkingDay}T12:00:00Z`));
    const notices = async (subjectId: string) =>
      (
        await h.ctx.sql.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM in_app_notifications WHERE code = 'REVOCATION_OVERDUE' AND subject_id = $1`,
          [subjectId],
        )
      ).rows[0].n;

    expect(told).toBe(1);
    expect(await notices(openDeparture)).toBeGreaterThan(0);
    // The transfer has open tasks past the deadline the report counts, and no notice is made for it: it has no case, and no deadline of its own (D-99).
    expect(transferOverdue.tasks.length).toBeGreaterThan(0);
    expect(await notices(transferOverdue.id)).toBe(0);
    expect((await report(h.sa, { source: 'TRANSFER' })).overdueOpen).toBe(1);
  });

  it('RD-R1: a departure of a person with no department is in the report of the Super Admin, grouped under the key with no id, and in the report of no IT Admin', async () => {
    const before = { all: await report(h.sa), asIt1: await report(it1), asIt2: await report(it2.account) };
    const unplaced = await departure(des.department, desPool, it1);
    for (const task of unplaced.tasks) await finish(task, it1);
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE offboarding_cases DISABLE TRIGGER USER');
      await h.ctx.sql.query('UPDATE offboarding_cases SET department_id = NULL WHERE id = $1', [unplaced.id]);
      await h.ctx.sql.query('ALTER TABLE offboarding_cases ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    const all = await report(h.sa);

    expect([all.completed, all.onTime, all.overdueOpen]).toEqual([
      before.all.completed + 1,
      before.all.onTime + 1,
      before.all.overdueOpen,
    ]);
    expect(all.rows.filter((row) => row.key.id === null)).toEqual([
      expect.objectContaining({ key: { id: null, name: null }, completed: 1, onTime: 1, overdueOpen: 0 }),
    ]);
    // An IT Admin reads the departments in charge: the person with no department is in no one's scope.
    expect(await report(it1)).toEqual(before.asIt1);
    expect(await report(it2.account)).toEqual(before.asIt2);
  });

  it('RD-R2: a departure with one task done and a right that never got a task is not finished before its deadline either; the day the deadline passes it is overdue, never finished and then overdue', async () => {
    const secondPool = await h.subscription(40, 'K2');
    const leaver = await person(des.department);
    const first = await h.rightOf(leaver, leaver.code, { subscriptionId: desPool });
    await h.rightOf(leaver, leaver.code, { subscriptionId: secondPool });
    const before = await report(h.sa);
    const wire = await h.recordedCase(leaver, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: today() });
    await h
      .lockAccount(wire.id, { ...LOCK, evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')] })
      .expect(200);
    // The IT Admin opens a task for one of the two rights only, and completes it.
    await h.revokeRights(wire.id, { assignmentIds: [first] }).expect(200);
    const firstTasks = await taskIdsOf(wire.id);
    for (const task of firstTasks) await finish(task, it1);

    const inTime = await report(h.sa);

    // Not finished, not on time, not overdue yet: the figures are the ones before the departure was recorded.
    expect([inTime.completed, inTime.onTime, inTime.overdueOpen]).toEqual([
      before.completed,
      before.onTime,
      before.overdueOpen,
    ]);

    await age(wire.id, 8);
    const late = await report(h.sa);

    expect([late.completed, late.onTime, late.overdueOpen]).toEqual([
      before.completed,
      before.onTime,
      before.overdueOpen + 1,
    ]);

    // The IT Admin takes the other right away too: the departure is finished, late.
    await h.revokeRights(wire.id, {}).expect(200);
    for (const task of (await taskIdsOf(wire.id)).filter((id) => !firstTasks.includes(id))) await finish(task, it1);
    const done = await report(h.sa);

    expect([done.completed, done.onTime, done.overdueOpen]).toEqual([
      before.completed + 1,
      before.onTime,
      before.overdueOpen,
    ]);
  });
});
