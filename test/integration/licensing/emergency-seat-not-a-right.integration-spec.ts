import request from 'supertest';
import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_10, JAN_20 } from '../../support/emergency-seat-db';
import { OffboardingHarness, type RightWire } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

describe('emergency seats in personal-rights workflows', () => {
  const h = new OffboardingHarness();

  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop(), 120_000);

  async function prepare(part: string) {
    const { department } = await h.departmentWithHead(`P-VD20-${part}`);
    const holder = await h.worker(department, `H-VD20-${part}`, ['IT_ADMIN']);
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
    await h.ctx.sql.query('UPDATE workspaces SET emergency_holder_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      holder.employeeId,
    ]);
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture);
    pretendBusinessToday(h.ctx.app, JAN_10);
    return { ...fixture, department, holder, seatId: seat.id };
  }

  it('VD-20(a) lets the emergency holder submit a personal request for the plan', async () => {
    const { holder, planId } = await prepare('A');
    expect(await h.sent(holder, planId, { termMonths: 3 })).toMatchObject({ plan: { planId } });
  });

  it('VD-20(b) excludes the reservation from the holder’s software rights', async () => {
    const { holder, planId } = await prepare('B');
    const software = await request(h.server()).get('/api/v1/me/software-rights').set(h.as(holder.account)).expect(200);
    const { items } = h.dataOf<{ items: Array<{ plan: { id: string } }> }>(software);
    expect(items.some(({ plan }) => plan.id === planId)).toBe(false);
  });

  it('VD-20(c) excludes the reservation from the departing holder’s revocation list', async () => {
    const { holder } = await prepare('C');
    const { id } = await h.recordedCase(holder, { lastWorkingDay: JAN_20 });
    const { items } = h.dataOf<{ items: RightWire[] }>(await h.rightsOf(id).expect(200));
    expect(items).toEqual([]);
  });

  it('VD-20(d) recommends the departed employee’s personal right for review', async () => {
    const { world, holder, department, planId, subscriptionId } = await prepare('D');
    const control = await h.worker(department, 'E-VD20-D');
    await world.seat(subscriptionId, planId, control.employeeId, JAN_01);
    await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = ANY($1::uuid[])`, [
      [control.employeeId, holder.employeeId],
    ]);

    await request(h.server())
      .post('/api/v1/ghost-seat-rule-runs')
      .set(h.as(h.it1))
      .send({ rules: ['G1G2'] })
      .expect(201);
    const { rows } = await h.ctx.sql.query<{ employee_id: string }>(
      `SELECT employee_id FROM ghost_seat_recommendations WHERE plan_id = $1 AND "group" = 'G2'`,
      [planId],
    );
    expect(rows).toEqual([{ employee_id: control.employeeId }]);
  });

  it('VD-20(f) refuses renewal and return requests for a reservation ID', async () => {
    const { holder, seatId } = await prepare('F');
    const renewal = await request(h.server())
      .post('/api/v1/access-requests/renewals')
      .set(h.as(holder.account))
      .send({ assignmentId: seatId, extensionMonths: 3, businessReason: 'Tiếp tục công việc chuyên môn' })
      .expect(404);
    expect(h.codeOf(renewal)).toBe('RENEWAL_REQUEST.ASSIGNMENT_NOT_FOUND');

    const returned = await request(h.server())
      .post('/api/v1/return-requests')
      .set(h.as(holder.account))
      .send({ assignmentId: seatId, reason: 'Không còn nhu cầu sử dụng' })
      .expect(404);
    expect(h.codeOf(returned)).toBe('RETURN_REQUEST.ASSIGNMENT_NOT_FOUND');
  });
});
