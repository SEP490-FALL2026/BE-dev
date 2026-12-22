import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { emergencySeatFixture, insertEmergencySeat, JAN_20 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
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

  it('VD-17 ends the seat on the move date and flags the original workspace', async () => {
    pretendBusinessToday(h.ctx.app, JAN_20);
    const fixture = await emergencySeatFixture(h.ctx.sql);
    const target = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, 'Destination', 'destination', $4, now())`,
      [target, fixture.world.organizationId, fixture.vendorId, h.it1.employeeId],
    );
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      h.it1.employeeId,
    ]);
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.subscriptionId,
      h.it1.employeeId,
    ]);
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture);

    await request(h.server())
      .patch(`/api/v1/subscriptions/${fixture.subscriptionId}`)
      .set(h.as(h.it1))
      .send({ expectedUpdatedAt: await h.subscriptionVersionOf(fixture.subscriptionId), workspaceId: target })
      .expect(200);

    const view = await request(h.server())
      .get(`/api/v1/workspaces/${fixture.workspaceId}`)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf(view)).toMatchObject({ emergencyAccount: { seatState: 'LINE_NOT_CHOSEN' } });
    expect(
      (
        await h.ctx.sql.query('SELECT valid_until::text, end_reason FROM workspace_emergency_seats WHERE id = $1', [
          seat.id,
        ])
      ).rows,
    ).toEqual([{ valid_until: JAN_20, end_reason: 'WORKSPACE_CHANGED' }]);
    expect(
      (
        await h.ctx.sql.query(
          'SELECT code FROM in_app_notifications WHERE event_key = $1 AND recipient_employee_id = $2',
          [seat.id, h.it1.employeeId],
        )
      ).rows,
    ).toEqual([{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
  });
});
