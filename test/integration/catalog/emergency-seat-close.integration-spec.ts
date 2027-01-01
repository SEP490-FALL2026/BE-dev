import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { SubscriptionPeriodLinesService } from '../../../src/modules/catalog/subscription-line/subscription-period-lines.service';
import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_20 } from '../../support/emergency-seat-db';
import { waitForLockShape } from '../../support/lock-wait';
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
    const { fixture, move } = await prepareMove();
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture);

    await move().expect(200);

    const view = await request(h.server())
      .get(`/api/v1/workspaces/${fixture.workspaceId}`)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf(view)).toMatchObject({ emergencyAccount: { seatState: 'LINE_NOT_CHOSEN' } });
    await expectMovedSeat(seat.id);
    expect(
      (
        await h.ctx.sql.query(
          'SELECT code FROM in_app_notifications WHERE event_key = $1 AND recipient_employee_id = $2',
          [seat.id, h.it1.employeeId],
        )
      ).rows,
    ).toEqual([{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
  });

  async function prepareMove() {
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
    const expectedUpdatedAt = await h.subscriptionVersionOf(fixture.subscriptionId);
    const move = () =>
      request(h.server())
        .post(`/api/v1/subscriptions/${fixture.subscriptionId}/workspace-change`)
        .set(h.as(h.it1))
        .send({ expectedUpdatedAt, workspaceId: target });
    return { fixture, move };
  }

  async function expectMovedSeat(seatId: string) {
    expect(
      (
        await h.ctx.sql.query('SELECT valid_until::text, end_reason FROM workspace_emergency_seats WHERE id = $1', [
          seatId,
        ])
      ).rows,
    ).toEqual([{ valid_until: JAN_20, end_reason: 'WORKSPACE_CHANGED' }]);
  }

  it('VD-27c ends an interval inserted before a concurrent subscription move', async () => {
    const { fixture, move } = await prepareMove();
    await insertEmergencySeat(h.ctx.sql, fixture, { from: JAN_01, until: '2027-01-05' });
    const writer = new Client({ connectionString: h.ctx.database.url });
    await writer.connect();
    try {
      await writer.query('BEGIN');
      const {
        rows: [{ pid }],
      } = await writer.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const {
        rows: [seat],
      } = await insertEmergencySeat(writer, fixture);
      const moving = move().then((response) => response);
      try {
        await waitForLockShape(
          h.ctx.sql,
          [],
          null,
          (wait) => wait.blockedBy.includes(pid),
          Date.now() + 4000,
          'insert first',
        );
      } finally {
        await writer.query('COMMIT');
        expect(await moving).toMatchObject({ status: 200 });
      }
      await expectMovedSeat(seat.id);
    } finally {
      await writer.end();
    }
  });

  it('VD-27c rejects an interval belonging to the previous workspace after a concurrent move', async () => {
    const { fixture, move } = await prepareMove();
    await insertEmergencySeat(h.ctx.sql, fixture, { from: JAN_01, until: '2027-01-05' });
    const lines = h.ctx.app.get(SubscriptionPeriodLinesService);
    const end = lines.endSeatsOfMovedLines.bind(lines);
    let arrived!: (pid: number) => void;
    let release!: () => void;
    const locked = new Promise<number>((resolve) => {
      arrived = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const spy = jest.spyOn(lines, 'endSeatsOfMovedLines').mockImplementationOnce(async (tx, ids) => {
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      arrived(pid);
      await proceed;
      await end(tx, ids);
    });
    const writer = new Client({ connectionString: h.ctx.database.url });
    await writer.connect();
    const moving = move().then((response) => response);
    try {
      const pid = await Promise.race([
        locked,
        moving.then((response) => {
          throw new Error(`Move finished with status ${response.status} before reaching the barrier`);
        }),
      ]);
      const inserted = insertEmergencySeat(writer, fixture).then(
        () => null,
        (error: unknown) => error,
      );
      try {
        await waitForLockShape(
          h.ctx.sql,
          [],
          null,
          (wait) => wait.blockedBy.includes(pid),
          Date.now() + 4000,
          'move first',
        );
      } finally {
        release();
      }
      expect(await inserted).toMatchObject({ code: '23514', constraint: 'workspace_emergency_seats_line_mismatch' });
    } finally {
      release();
      spy.mockRestore();
      await writer.end();
      expect(await moving).toMatchObject({ status: 200 });
    }
  });
});
