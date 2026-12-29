import { Client } from 'pg';
import {
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';
import { emergencySeatFixture, insertEmergencySeat, JAN_10, JAN_15, JAN_20 } from '../../support/emergency-seat-db';
import { waitForLockWaiters } from '../../support/lock-wait';
import { DEPLOY_TIMEOUT_MS, deployMigrations } from '../../support/migration-history';
import { lineWorld } from '../../support/w3-lines-world';

const BASELINE = '20261231010600_licensing_in_place_plan_switch';

describe('emergency seat capacity (PostgreSQL)', () => {
  let database: Awaited<ReturnType<typeof provisionDisposableDatabase>>;
  let sql: Client;

  beforeAll(async () => {
    database = await provisionDisposableDatabase();
    await migrateDisposableDatabase(database);
    sql = new Client({ connectionString: database.url });
    await sql.connect();
  }, DEPLOY_TIMEOUT_MS);

  afterAll(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
  });

  it.each([
    ['a', JAN_10],
    ['c', JAN_20],
  ] as const)(
    'VD-18(%s) refuses a ledger reduction below occupancy including emergency seats',
    async (_part, start) => {
      const fixture = await emergencySeatFixture(sql);
      await insertEmergencySeat(sql, fixture, { from: start });
      await expect(fixture.world.adjust(fixture.lineId, JAN_15, -1)).rejects.toMatchObject({
        code: '23514',
        constraint: 'seat_changes_below_occupancy',
      });
    },
  );

  it('VD-18(b) accepts a reduction that still leaves room for the emergency seat', async () => {
    const fixture = await emergencySeatFixture(sql);
    await insertEmergencySeat(sql, fixture);
    await fixture.world.adjust(fixture.lineId, JAN_15, 1, 'TOP_UP');
    await expect(fixture.world.adjust(fixture.lineId, JAN_15, -1)).resolves.toBeUndefined();
  });

  it('VD-18(d) tests the start of a future emergency seat inside an assignment interval', async () => {
    const fixture = await emergencySeatFixture(sql);
    await insertEmergencySeat(sql, fixture, { from: JAN_20 });
    const { world, subscriptionId, planId } = fixture;
    const person = await world.person('THIRD');
    await expect(world.seat(subscriptionId, planId, person, JAN_10)).rejects.toMatchObject({
      code: '23514',
      constraint: 'license_assignments_seat_capacity',
    });
    await expect(world.seat(subscriptionId, planId, person, JAN_10, JAN_20)).resolves.toBeUndefined();
  });

  it.each(['emergency', 'assignment'] as const)(
    'VD-30 serializes both writers when %s goes first',
    async (first) => {
      const fixture = await emergencySeatFixture(sql);
      const { world, lineId, subscriptionId, planId } = fixture;
      const employeeId = await world.person('THIRD');
      const second = new Client({ connectionString: database.url });
      await second.connect();
      try {
        const otherWorld = await lineWorld(second);
        await sql.query('BEGIN');
        const emergencyFirst = first === 'emergency';
        if (emergencyFirst) await insertEmergencySeat(sql, fixture);
        else await world.seat(subscriptionId, planId, employeeId, JAN_10);

        const write = emergencyFirst
          ? otherWorld.seat(subscriptionId, planId, employeeId, JAN_10)
          : insertEmergencySeat(second, fixture);
        const result = write.then(
          () => null,
          (error: unknown) => error,
        );
        await waitForLockWaiters(sql, 1);
        await sql.query('COMMIT');
        expect(await result).toMatchObject({
          code: '23514',
          constraint: emergencyFirst ? 'license_assignments_seat_capacity' : 'workspace_emergency_seats_capacity',
        });
        const { rows } = await sql.query(
          `SELECT (SELECT count(*)::int FROM workspace_emergency_seats WHERE subscription_line_id = $1) AS emergency,
                (SELECT count(*)::int FROM license_assignments WHERE subscription_id = $2) AS assignments`,
          [lineId, subscriptionId],
        );
        expect(rows).toEqual([{ emergency: emergencyFirst ? 1 : 0, assignments: emergencyFirst ? 2 : 3 }]);
      } finally {
        await sql.query('ROLLBACK');
        await second.end();
      }
    },
    30_000,
  );

  it('VD-30b takes the line lock before reporting a workspace mismatch', async () => {
    const fixture = await emergencySeatFixture(sql);
    const { workspaceId } = await fixture.world.vendor('Wrong workspace');
    const waiter = new Client({ connectionString: database.url });
    await waiter.connect();
    try {
      await sql.query('BEGIN');
      await sql.query('SELECT id FROM subscription_lines WHERE id = $1 FOR UPDATE', [fixture.lineId]);
      const result = insertEmergencySeat(waiter, { ...fixture, workspaceId }).then(
        () => null,
        (error: unknown) => error,
      );
      await waitForLockWaiters(sql, 1);
      await sql.query('COMMIT');
      expect(await result).toMatchObject({ code: '23514', constraint: 'workspace_emergency_seats_line_mismatch' });
    } finally {
      await sql.query('ROLLBACK');
      await waiter.end();
    }
  }, 30_000);
});

it(
  'VD-22 migration preserves the existing flag without backfilling an interval',
  async () => {
    const database = await provisionDisposableDatabase();
    const sql = new Client({ connectionString: database.url });
    try {
      const before = await deployMigrations(database, { through: BASELINE });
      if (before.code !== 0) throw new Error(before.stdout);
      await sql.connect();
      const { workspaceId } = await emergencySeatFixture(sql);
      const after = await deployMigrations(database);
      if (after.code !== 0) throw new Error(after.stdout);
      expect((await sql.query('SELECT count(*)::int FROM workspace_emergency_seats')).rows).toEqual([{ count: 0 }]);
      const workspace = await sql.query('SELECT emergency_occupies_seat FROM workspaces WHERE id = $1', [workspaceId]);
      expect(workspace.rows).toEqual([{ emergency_occupies_seat: true }]);
    } finally {
      await sql.end();
      await dropDisposableDatabase(database);
    }
  },
  DEPLOY_TIMEOUT_MS,
);
