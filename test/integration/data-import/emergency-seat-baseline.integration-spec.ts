import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_10 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

describe('emergency seats in seat baseline import', () => {
  const h = new SeatHarness();

  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-25 reports the existing baseline seat limit before confirming a new row', async () => {
    pretendBusinessToday(h.ctx.app, JAN_10);
    const fixture = await emergencySeatFixture(h.ctx.sql);
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.subscriptionId,
      h.it1.employeeId,
    ]);
    await insertEmergencySeat(h.ctx.sql, fixture);
    await h.crowd('EMG', 1);
    const preview = await h.preview({ subscriptionId: fixture.subscriptionId }, [
      {
        employee_code: 'EMG0',
        account_identifier: 'emg0@acme.vn',
      },
    ]);

    expect(preview.summary).toMatchObject({
      valid: 0,
      errors: 1,
      byCode: { SEAT_LIMIT_EXCEEDED: 1 },
      seats: { purchased: 3, occupiedBefore: 3, freeBefore: 0 },
    });
  });

  it('VD-46(c) imports the last free seat of the target plan while another plan has an emergency seat', async () => {
    pretendBusinessToday(h.ctx.app, JAN_10);
    const fixture = await emergencySeatFixture(h.ctx.sql);
    const { world, subscriptionId, workspaceId, vendorId, planId } = fixture;
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      subscriptionId,
      h.it1.employeeId,
    ]);
    const otherPlan = await world.plan(vendorId, 'Emergency other plan');
    const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: JAN_01 });
    await world.adjust(otherLine, JAN_01, 1);
    await insertEmergencySeat(h.ctx.sql, { ...fixture, lineId: otherLine, planId: otherPlan });
    await h.crowd('VD46', 1);

    const written = await h.written({ subscriptionId }, [
      { employee_code: 'VD460', account_identifier: 'vd460@acme.vn' },
    ]);
    expect(written.preview.summary).toMatchObject({ valid: 1, errors: 0, seats: { freeBefore: 1, freeAfter: 0 } });
    expect(written.import.result).toMatchObject({ created: 1, errors: 0 });
    expect(await h.assignmentsOf({ subscriptionId, planId })).toEqual(
      expect.arrayContaining([expect.objectContaining({ accountIdentifier: 'vd460@acme.vn', planId })]),
    );
  });
});
