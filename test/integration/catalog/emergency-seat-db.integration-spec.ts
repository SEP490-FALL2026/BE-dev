import { Client } from 'pg';
import {
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';
import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_10 } from '../../support/emergency-seat-db';

describe('emergency seat intervals (PostgreSQL)', () => {
  let database: Awaited<ReturnType<typeof provisionDisposableDatabase>>;
  let sql: Client;

  beforeAll(async () => {
    database = await provisionDisposableDatabase();
    await migrateDisposableDatabase(database);
    sql = new Client({ connectionString: database.url });
    await sql.connect();
  }, 240_000);

  afterAll(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
  });

  it('VD-2(b) rejects a SQL assignment once an emergency seat fills the line', async () => {
    const fixture = await emergencySeatFixture(sql);
    await insertEmergencySeat(sql, fixture);
    const { world, subscriptionId, planId } = fixture;
    await expect(world.seat(subscriptionId, planId, await world.person('THIRD'), JAN_10)).rejects.toMatchObject({
      code: '23514',
      constraint: 'license_assignments_seat_capacity',
    });
  });

  it('VD-3(b) rejects an interval on a full line', async () => {
    const fixture = await emergencySeatFixture(sql, { rights: 3 });
    await expect(insertEmergencySeat(sql, fixture)).rejects.toMatchObject({
      code: '23514',
      constraint: 'workspace_emergency_seats_capacity',
    });
  });

  it('VD-3b permits an emergency seat when the line has exactly one seat left', async () => {
    await expect(insertEmergencySeat(sql, await emergencySeatFixture(sql))).resolves.toMatchObject({ rowCount: 1 });
  });

  it('VD-4b rejects a K4 line independently of the existing line guard', async () => {
    const fixture = await emergencySeatFixture(sql);
    const { world, vendorId, workspaceId, subscriptionId } = fixture;
    const planId = await world.plan(vendorId, 'Emergency K4', 'K4');
    await sql.query('BEGIN');
    let lineId: string;
    try {
      await sql.query('ALTER TABLE subscription_lines DISABLE TRIGGER subscription_lines_guard');
      lineId = await world.line(subscriptionId, workspaceId, planId);
      await sql.query('ALTER TABLE subscription_lines ENABLE TRIGGER subscription_lines_guard');
      await sql.query('COMMIT');
    } catch (error) {
      await sql.query('ROLLBACK');
      throw error;
    }
    const { rows } = await sql.query(`SELECT tgenabled FROM pg_trigger WHERE tgname = 'subscription_lines_guard'`);
    expect(rows).toEqual([{ tgenabled: 'O' }]);
    await expect(insertEmergencySeat(sql, { ...fixture, lineId, planId })).rejects.toMatchObject({
      code: '23514',
      constraint: 'workspace_emergency_seats_k2_only',
    });
  });

  it('VD-4c rejects a workspace different from the selected line workspace', async () => {
    const fixture = await emergencySeatFixture(sql);
    const { workspaceId } = await fixture.world.vendor('Other workspace');
    await expect(insertEmergencySeat(sql, { ...fixture, workspaceId })).rejects.toMatchObject({
      code: '23514',
      constraint: 'workspace_emergency_seats_line_mismatch',
    });
  });

  it.each(['a', 'b', 'c'])('VD-9(%s) checks the final workspace flag at commit', async (part) => {
    const fixture = await emergencySeatFixture(sql);
    const turnOff = () =>
      sql.query('UPDATE workspaces SET emergency_occupies_seat = false WHERE id = $1', [fixture.workspaceId]);
    if (part === 'b') await turnOff();
    const existing = part === 'b' ? null : (await insertEmergencySeat(sql, fixture)).rows[0].id;

    await sql.query('BEGIN');
    try {
      if (part === 'c') {
        await sql.query(
          `UPDATE workspace_emergency_seats SET valid_until = valid_from, ended_at = now(), end_reason = 'TURNED_OFF' WHERE id = $1`,
          [existing],
        );
      }
      if (part === 'b') await insertEmergencySeat(sql, fixture);
      else await turnOff();

      const commit = sql.query('COMMIT');
      if (part === 'c') await expect(commit).resolves.toMatchObject({ command: 'COMMIT' });
      else await expect(commit).rejects.toMatchObject({ code: '23514', constraint: 'workspace_emergency_seat_flag' });
    } finally {
      await sql.query('ROLLBACK');
    }
  });

  it('VD-24 only permits shortening and idempotent updates', async () => {
    const fixture = await emergencySeatFixture(sql);
    const open = (await insertEmergencySeat(sql, fixture)).rows[0].id;
    const ended = (await insertEmergencySeat(sql, fixture, { from: JAN_01, until: '2027-01-05' })).rows[0].id;
    const violation = { code: '23514', constraint: 'workspace_emergency_seats_immutable' };
    await expect(
      sql.query(`UPDATE workspace_emergency_seats SET valid_from = '2027-01-11' WHERE id = $1`, [open]),
    ).rejects.toMatchObject(violation);
    await expect(
      sql.query(`UPDATE workspace_emergency_seats SET valid_until = '2027-01-08' WHERE id = $1`, [ended]),
    ).rejects.toMatchObject(violation);
    await expect(sql.query(`DELETE FROM workspace_emergency_seats WHERE id = $1`, [open])).rejects.toMatchObject(
      violation,
    );
    const shorter = await sql.query(
      `UPDATE workspace_emergency_seats SET valid_until = '2027-01-03' WHERE id = $1 RETURNING end_reason`,
      [ended],
    );
    expect(shorter.rows).toEqual([{ end_reason: 'LINE_CLOSED' }]);
    await expect(
      sql.query(`UPDATE workspace_emergency_seats SET valid_until = valid_until WHERE id = $1`, [open]),
    ).resolves.toMatchObject({ rowCount: 1 });
  });

  it('VD-31 enforces READ COMMITTED', async () => {
    const fixture = await emergencySeatFixture(sql);
    await sql.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    try {
      await expect(insertEmergencySeat(sql, fixture)).rejects.toMatchObject({
        code: '55000',
        constraint: 'workspace_emergency_seats_capacity_isolation',
      });
    } finally {
      await sql.query('ROLLBACK');
    }
  });

  it.each([
    ['a', null, JAN_10, null, false],
    ['b', '2027-01-15', '2027-01-14', '2027-01-15', false],
    ['c', '2027-01-15', '2027-01-15', null, true],
  ] as const)('VD-32(%s) applies the fallback before ledger opening', async (_part, opens, from, until, fits) => {
    const fixture = await emergencySeatFixture(sql, { opens, seats: 4, rights: 3 });
    const inserted = insertEmergencySeat(sql, fixture, { from, until });
    if (fits) await expect(inserted).resolves.toMatchObject({ rowCount: 1 });
    else
      await expect(inserted).rejects.toMatchObject({ code: '23514', constraint: 'workspace_emergency_seats_capacity' });
  });

  it('VD-33(a) reports the overlap constraint before capacity', async () => {
    const fixture = await emergencySeatFixture(sql);
    await insertEmergencySeat(sql, fixture);
    await expect(insertEmergencySeat(sql, fixture)).rejects.toMatchObject({
      code: '23P01',
      constraint: 'workspace_emergency_seats_no_overlap',
    });
  });

  it('GAP-1 checks the ledger opening day even when its first entry is later', async () => {
    const fixture = await emergencySeatFixture(sql, { opens: '2027-01-15', seats: 0, rights: 0 });
    await fixture.world.adjust(fixture.lineId, '2027-01-20', 3);
    await expect(insertEmergencySeat(sql, fixture, { until: '2027-01-18' })).rejects.toMatchObject({
      code: '23514',
      constraint: 'workspace_emergency_seats_capacity',
    });
  });
});
