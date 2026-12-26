import { Client } from 'pg';
import { stopCliProcesses } from '../../support/cli-process';
import { dropDisposableDatabase, provisionDisposableDatabase } from '../../support/disposable-database';
import { deployMigrations, migrationEndingWith } from '../../support/migration-history';
import { SeatHarness } from '../../support/seat-baseline-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new SeatHarness();

describe('VD-G10 capacity when a subscription line starts its ledger', () => {
  beforeAll(async () => h.start(), 240000);
  afterAll(async () => h.stop());

  it('changes only the set of dates examined by the existing assignment trigger', async () => {
    const database = await provisionDisposableDatabase();
    const sql = new Client({ connectionString: database.url });
    const definition = async () =>
      (
        await sql.query<{ code: string }>(
          "SELECT pg_get_functiondef('license_assignment_check_capacity()'::regprocedure) AS code",
        )
      ).rows[0].code.replaceAll('\r\n', '\n');
    try {
      await sql.connect();
      const beforeDeploy = await deployMigrations(database, {
        through: migrationEndingWith('_catalog_workspace_emergency_seats'),
      });
      expect(beforeDeploy.code).toBe(0);
      const before = await definition();
      const afterDeploy = await deployMigrations(database);
      expect(afterDeploy.code).toBe(0);
      const switchDay = [
        '            UNION',
        '            SELECT line."ledger_opened_on"',
        '             WHERE line."ledger_opened_on" > NEW."valid_from"',
        '               AND (NEW."valid_until" IS NULL OR line."ledger_opened_on" < NEW."valid_until")',
        '',
      ].join('\n');
      const after = await definition();
      expect(after).toContain(switchDay);
      expect(after.replace(switchDay, '')).toBe(before);
    } finally {
      await sql.end();
      await dropDisposableDatabase(database);
      stopCliProcesses();
    }
  }, 240000);

  it('rejects a right covering the opening day of a ledger that has no seats', async () => {
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Capacity at opening');
    const planId = await world.plan(vendorId, 'Capacity at opening');
    const subscriptionId = await world.period(planId, workspaceId, {
      quantity: 1,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    await world.line(subscriptionId, workspaceId, planId, { ledgerOpenedOn: '2026-12-15' });

    await expect(world.seat(subscriptionId, planId, world.nam, '2026-12-05')).rejects.toMatchObject({
      code: '23514',
      constraint: 'license_assignments_seat_capacity',
    });
    await expect(world.seat(subscriptionId, planId, world.khoa, '2026-12-05', '2026-12-15')).resolves.toBeUndefined();
  });
});
