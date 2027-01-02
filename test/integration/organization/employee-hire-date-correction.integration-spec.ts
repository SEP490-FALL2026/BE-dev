import request from 'supertest';
import { NoticeHarness } from '../../support/notice-harness';
import type { Department } from '../../support/request-harness';
import { superAdminEventService } from '../../support/super-admin-event-runner';

const h = new NoticeHarness();
const BASIS = { type: 'DECISION', reference: 'QD-S12/2026', issuer: 'Board of Directors', issuedOn: '2026-12-20' };

describe('Task 10 (S12) past hire-date correction over PostgreSQL (VD-S12a, b, d, e, g)', () => {
  let dept: Department;

  beforeAll(async () => {
    await h.start();
    dept = await h.departmentWithUnit('S12-ENG');
  }, 240000);

  afterAll(async () => h.stop());

  const postCorrection = (employeeId: string, body: object, token = h.admin) =>
    request(h.server())
      .post(`/api/v1/employees/${employeeId}/hire-date-corrections`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const reasonsOf = (res: request.Response) =>
    (res.body as { error: { details: { reasons: { field: string; code: string }[] } } }).error.details.reasons;

  const hireDateOf = async (employeeId: string) =>
    (await h.ctx.sql.query<{ hire_date: string }>(`SELECT hire_date::text FROM employees WHERE id = $1`, [employeeId]))
      .rows[0].hire_date;

  const firstPlacementOf = async (employeeId: string) =>
    (
      await h.ctx.sql.query<{ valid_from: string }>(
        `SELECT valid_from::text FROM employee_placements WHERE employee_id = $1 ORDER BY valid_from ASC LIMIT 1`,
        [employeeId],
      )
    ).rows[0].valid_from;

  it('VD-S12a corrects a past hire date, leaves first placement untouched, and writes before/after/reason to audit only', async () => {
    const worker = await h.veteran(dept, 'S12-A');
    const currentHire = h.day(-15);
    const targetHire = h.day(-16);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [worker.employeeId, currentHire]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2::date WHERE employee_id = $1`, [
      worker.employeeId,
      currentHire,
    ]);
    const reason = 'Dieu chinh ngay vao lam theo HDLD-S12A';

    const res = await postCorrection(worker.employeeId, { hireDate: targetHire, reason }).expect(201);

    expect((res.body as { message: string; data: { hireDate: string } }).message).toBe('EMPLOYEE.HIRE_DATE_CORRECTED');
    expect((res.body as { data: { hireDate: string } }).data.hireDate).toBe(targetHire);
    expect(await hireDateOf(worker.employeeId)).toBe(targetHire);
    expect(await firstPlacementOf(worker.employeeId)).toBe(currentHire);

    const audits = await h.auditEventsOf('EMPLOYEE.HIRE_DATE_CORRECTED', worker.employeeId);
    expect(audits).toHaveLength(1);
    expect(audits[0].before).toMatchObject({ hireDate: currentHire });
    expect(audits[0].after).toEqual({ hireDate: targetHire, reason });

    const notices = await h.ctx.sql.query<{ params: Record<string, unknown> }>(
      `SELECT params FROM in_app_notifications WHERE code = 'EMPLOYEE_PROFILE_UPDATED' AND subject_id = $1`,
      [worker.employeeId],
    );
    expect(notices.rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(notices.rows)).not.toContain(reason);
  });

  it('VD-S12b refuses HIRE_DATE_AFTER_PLACEMENT and HIRE_DATE_IN_FUTURE in order', async () => {
    const worker = await h.veteran(dept, 'S12-B');
    const placedOn = h.day(-15);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [worker.employeeId, placedOn]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2::date WHERE employee_id = $1`, [
      worker.employeeId,
      placedOn,
    ]);

    const afterPlacement = await postCorrection(worker.employeeId, {
      hireDate: h.day(-14),
      reason: 'Thu sai sau ngay xep phong',
    }).expect(422);
    expect((afterPlacement.body as { error: { code: string } }).error.code).toBe('EMPLOYEE.ROW_INVALID');
    expect(reasonsOf(afterPlacement)).toEqual([{ field: 'hireDate', code: 'HIRE_DATE_AFTER_PLACEMENT' }]);

    const inFuture = await postCorrection(worker.employeeId, {
      hireDate: h.day(2),
      reason: 'Thu sai tuong lai',
    }).expect(422);
    expect((inFuture.body as { error: { code: string } }).error.code).toBe('EMPLOYEE.ROW_INVALID');
    expect(reasonsOf(inFuture)).toEqual([{ field: 'hireDate', code: 'HIRE_DATE_IN_FUTURE' }]);
    expect(await hireDateOf(worker.employeeId)).toBe(placedOn);
  });

  it('VD-S12d refuses HIRE_DATE_NOT_PASSED when current hireDate is still in the future', async () => {
    const futureWorker = await h.veteran(dept, 'S12-D');
    const futureHire = h.day(10);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [
      futureWorker.employeeId,
      futureHire,
    ]);

    const res = await postCorrection(futureWorker.employeeId, {
      hireDate: h.day(-1),
      reason: 'Ngay hien tai con o tuong lai',
    }).expect(422);

    expect((res.body as { error: { code: string } }).error.code).toBe('EMPLOYEE.ROW_INVALID');
    expect(reasonsOf(res)).toEqual([{ field: 'hireDate', code: 'HIRE_DATE_NOT_PASSED' }]);
    expect(await hireDateOf(futureWorker.employeeId)).toBe(futureHire);
  });

  it('VD-S12e refuses Super Admin correcting own hire date with 403 EMPLOYEE.SELF_CHANGE_FORBIDDEN', async () => {
    const res = await postCorrection(h.sa.employeeId, {
      hireDate: h.day(-30),
      reason: 'Tu sua ngay vao lam cua chinh minh',
    }).expect(403);

    expect((res.body as { error: { code: string } }).error.code).toBe('EMPLOYEE.SELF_CHANGE_FORBIDDEN');
  });

  it('VD-S12g allows ops:record-super-admin-event profile-correct to move a past Super Admin hireDate earlier', async () => {
    const currentSaHire = await hireDateOf(h.sa.employeeId);
    const earlierDate = h.day(-400);
    expect(earlierDate < currentSaHire).toBe(true);

    const result = await superAdminEventService(h.ctx.app).run({
      context: {
        ticketRef: 'R-S12G-001',
        approvedBy: 'cto-office',
        operator: 'ops-s12',
        environment: 'SHARED',
        subjectCode: 'E-ADMIN',
        basis: BASIS,
      },
      parameters: { mode: 'profile-correct', hireDate: earlierDate },
    });

    expect(result.outcome).toBe('RECORDED');
    expect(await hireDateOf(h.sa.employeeId)).toBe(earlierDate);
  });
});
