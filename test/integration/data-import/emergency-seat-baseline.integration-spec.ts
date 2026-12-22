import { emergencySeatFixture, insertEmergencySeat, JAN_10 } from '../../support/emergency-seat-db';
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
});
