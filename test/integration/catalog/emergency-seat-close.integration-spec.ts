import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { SeatHarness } from '../../support/seat-baseline-harness';

describe('emergency seats of closed subscription lines', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterAll(async () => h.stop());

  it('VD-16 ends the reservation at the day after the effective close and sends one notice', async () => {
    const fixture = await emergencySeatFixture(h.ctx.sql);
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      h.it1.employeeId,
    ]);
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    const runner = h.ctx.app.get(TransactionRunner);
    for (const day of ['2027-01-20', '2027-01-22']) {
      await runner.run((tx) => catalog.closeExpiredLines(tx, fixture.subscriptionId, day));
    }
    const reservation = await h.ctx.sql.query(
      `SELECT valid_until::text, end_reason FROM workspace_emergency_seats WHERE id = $1`,
      [seat.id],
    );
    expect(reservation.rows).toEqual([{ valid_until: '2027-01-21', end_reason: 'LINE_CLOSED' }]);
    const notices = await h.ctx.sql.query(
      `SELECT recipient_employee_id, code FROM in_app_notifications WHERE event_key = $1`,
      [seat.id],
    );
    expect(notices.rows).toEqual([{ recipient_employee_id: h.it1.employeeId, code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
  });
});
