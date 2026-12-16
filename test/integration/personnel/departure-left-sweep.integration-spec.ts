import { OffboardingHarness, type CaseWire } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Department } from '../../support/request-harness';

const h = new OffboardingHarness();

describe('the hourly sweep marks past departures left', () => {
  let department: Department;

  beforeAll(async () => {
    await h.start();
    const clock = pretendBusinessToday(h.ctx.app, '2026-12-09');
    const harnessClock = jest.spyOn(h, 'today').mockReturnValue('2026-12-09');
    try {
      department = await h.departmentWithUnit('P-D2B-AUTO-LEFT');
      await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    } finally {
      clock.mockRestore();
      harnessClock.mockRestore();
    }
  }, 300000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  function on(day: string) {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  }

  async function recorded(code: string, lastWorkingDay = '2026-12-11') {
    on('2026-12-09');
    const person = await h.worker(department, code);
    return h.recordedCase(person, { lastWorkingDay });
  }

  // B-18, B-19
  it('leaves on the last working day, audits as system and keeps the account lock as IT work', async () => {
    const record = await recorded('D2B-LEFT-AUTO');
    on('2026-12-12');
    await h.departureClosurePass();

    expect(await h.caseRow(record.id)).toMatchObject({
      state: 'LEFT',
      left_on: '2026-12-11',
      account_lock_at: null,
    });
    const employee = await h.ctx.sql.query<{ status: string }>('SELECT status FROM employees WHERE id = $1', [
      record.employee.id,
    ]);
    expect(employee.rows).toEqual([{ status: 'TERMINATED' }]);
    const audit = await h.auditEventsOf('OFFBOARDING_CASE.LEFT', record.id);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actor_kind: 'SYSTEM', actor_app_user_id: null, after: { leftOn: '2026-12-11' } });
    expect(await h.auditEventsOf('OFFBOARDING_CASE.ACCOUNT_LOCK_REMINDER', record.id)).toHaveLength(1);

    await h.departureClosurePass();
    expect(await h.auditEventsOf('OFFBOARDING_CASE.LEFT', record.id)).toEqual(audit);
  });

  // B-20
  it('leaves the handover open on the last working day itself', async () => {
    const record = await recorded('D2B-LEFT-TODAY', '2026-12-14');
    on('2026-12-14');
    await h.departureClosurePass();
    expect(await h.caseRow(record.id)).toMatchObject({ state: 'HANDING_OVER', left_on: null });
    expect(await h.auditEventsOf('OFFBOARDING_CASE.LEFT', record.id)).toEqual([]);
  });

  // B-21, B-22
  it('skips cancelled departures and cases a Super Admin already marked left', async () => {
    const cancelled = await recorded('D2B-LEFT-CANCEL');
    await h.cancelCase(cancelled.id, { reason: 'Departure withdrawn' }).expect(200);
    const manual = await recorded('D2B-LEFT-MANUAL', '2026-12-10');
    on('2026-12-10');
    await h.markLeft(manual.id).expect(200);
    on('2026-12-12');
    await h.departureClosurePass();

    expect(await h.caseRow(cancelled.id)).toMatchObject({ state: 'CANCELLED', left_on: null });
    expect(await h.auditEventsOf('OFFBOARDING_CASE.LEFT', cancelled.id)).toEqual([]);
    expect(await h.auditEventsOf('OFFBOARDING_CASE.LEFT', manual.id)).toMatchObject([
      { actor_kind: 'USER', actor_app_user_id: h.sa.appUserId },
    ]);
  });

  // B-22b
  it('tells IT about blocked access without asking the Super Admin to mark the person left', async () => {
    const record = await recorded('D2B-LEFT-BLOCK');
    on('2026-12-12');
    await h.blockPass();

    const { rows } = await h.ctx.sql.query<{ recipient_employee_id: string; params: { audience: string } }>(
      `SELECT recipient_employee_id, params FROM in_app_notifications
         WHERE code = 'DEPARTURE_ACCESS_BLOCKED' AND subject_id = $1`,
      [record.id],
    );
    expect(rows).toMatchObject([{ recipient_employee_id: h.it1.employeeId, params: { audience: 'IT_ADMIN' } }]);
  });

  // B-32
  it('shows system attribution in the detail and change history', async () => {
    const record = await recorded('D2B-LEFT-WIRE');
    on('2026-12-12');
    await h.departureClosurePass();

    const detail = h.dataOf<CaseWire>(await h.readCase(record.id).expect(200));
    expect(detail.left).toMatchObject({ leftOn: '2026-12-11', leftByAppUserId: null, leftBySystem: true });
    const changes = h.dataOf<{ items: { kind: string; changedBySystem: boolean }[] }>(
      await h.caseChanges(record.id).expect(200),
    );
    expect(changes.items).toContainEqual(
      expect.objectContaining({ kind: 'MARKED_LEFT_BY_SYSTEM', changedBySystem: true }),
    );
  });
});
