import request from 'supertest';
import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { OffboardingHarness } from '../../support/offboarding-harness';

describe('departure of the emergency account holder', () => {
  const h = new OffboardingHarness();
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);
  afterAll(async () => h.stop());

  async function prepare(code: string) {
    const department = await h.departmentWithUnit(`P-${code}`);
    const holder = await h.worker(department, code, ['IT_ADMIN']);
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
    await h.ctx.sql.query(
      `UPDATE workspaces SET emergency_holder_employee_id = $2, responsible_it_admin_employee_id = $3 WHERE id = $1`,
      [fixture.workspaceId, holder.employeeId, h.it1.employeeId],
    );
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture);
    const recorded = await h.recordedCase(holder);
    return { ...fixture, caseId: recorded.id, seatId: seat.id };
  }

  async function flags(caseId: string) {
    const { rows } = await h.ctx.sql.query<{ flags: string[] }>(
      'SELECT role_flags::text[] AS flags FROM offboarding_cases WHERE id = $1',
      [caseId],
    );
    return rows[0].flags;
  }

  async function expectSeatUnchanged(seatId: string) {
    const { rows } = await h.ctx.sql.query(
      'SELECT valid_until, end_reason FROM workspace_emergency_seats WHERE id = $1',
      [seatId],
    );
    expect(rows).toEqual([{ valid_until: null, end_reason: null }]);
  }

  it('VD-21(a2) refreshes the holder role after reassignment and a last-day change', async () => {
    const { workspaceId, lineId, caseId, seatId } = await prepare('VD21-A2');
    expect(await flags(caseId)).toEqual(['EMERGENCY_ACCOUNT_HOLDER']);
    const route = `/api/v1/workspaces/${workspaceId}`;
    const current = await request(h.server()).get(route).set(h.as(h.it1)).expect(200);
    await request(h.server())
      .patch(route)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: h.dataOf<{ updatedAt: string }>(current).updatedAt,
        emergencyAccount: {
          identity: 'breakglass@co',
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: '2027-01-10',
          occupiesSeat: true,
          subscriptionLineId: lineId,
        },
      })
      .expect(200);
    await h.changeLastDay(caseId, { lastWorkingDay: h.day(20), reason: 'Handover extended' }).expect(200);
    expect(await flags(caseId)).toEqual([]);
    await expectSeatUnchanged(seatId);
  });

  it('VD-21(a) and VD-21(a3) notify and retain the emergency-holder role at departure with normal priority', async () => {
    const { workspaceId, caseId, seatId } = await prepare('VD21-A3');
    expect(await flags(caseId)).toEqual(['EMERGENCY_ACCOUNT_HOLDER']);
    const recorded = await h.ctx.sql.query(
      `SELECT "after"->>'priority' AS priority FROM audit_events
       WHERE resource_id = $1 AND action = 'OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED' AND "after"->>'stage' = 'RECORDED'`,
      [caseId],
    );
    expect(recorded.rows).toEqual([{ priority: 'NORMAL' }]);
    const { rows: notices } = await h.ctx.sql.query(
      `SELECT code FROM in_app_notifications WHERE code = 'ROLE_HOLDER_LEAVING' AND event_key = $1`,
      [`ROLE_HOLDER_LEAVING:${caseId}:EMERGENCY_ACCOUNT_HOLDER:RECORDED`],
    );
    expect(notices).toEqual([{ code: 'ROLE_HOLDER_LEAVING' }]);
    await h.leaveOnLastDay(caseId).expect(200);
    expect(await flags(caseId)).toEqual(['EMERGENCY_ACCOUNT_HOLDER']);
    const high = await h.ctx.sql.query(
      `SELECT id FROM audit_events WHERE resource_id = $1 AND action = 'OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED'
       AND "after"->>'stage' = 'LEFT' AND "after"->>'priority' = 'HIGH'`,
      [caseId],
    );
    expect(high.rows).toEqual([]);
    const workspace = await request(h.server()).get(`/api/v1/workspaces/${workspaceId}`).set(h.as(h.it1)).expect(200);
    expect(h.dataOf(workspace)).toMatchObject({ flags: expect.arrayContaining(['EMERGENCY_HOLDER_NOT_WORKING']) });
    await expectSeatUnchanged(seatId);
  });
});
