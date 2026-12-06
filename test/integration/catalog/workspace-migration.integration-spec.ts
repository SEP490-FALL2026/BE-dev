import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { dropDisposableDatabase, provisionDisposableDatabase } from '../../support/disposable-database';
import { DEPLOY_TIMEOUT_MS, deployMigrations } from '../../support/migration-history';

/** The world M4 part 1 meets: an organization, three IT Admins and a way to make a vendor, an application and a plan. */
async function world(sql: Client) {
  const organizationId = randomUUID();
  await sql.query(
    `INSERT INTO currencies (code, name, minor_unit) VALUES ('VND', 'Vietnamese Dong', 0) ON CONFLICT (code) DO NOTHING`,
  );
  await sql.query(
    `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme', 'UTC', 'VND')`,
    [organizationId],
  );
  const vendor = async (name: string | null): Promise<string | null> => {
    if (name === null) return null;
    const id = randomUUID();
    await sql.query(`INSERT INTO vendors (id, organization_id, name, normalized_name) VALUES ($1, $2, $3, lower($3))`, [
      id,
      organizationId,
      name,
    ]);

    return id;
  };
  return { organizationId, vendor };
}

/** T7 retains current workspace uniqueness and nonblank-name database constraints. */
describe('M4 part 1 w3_workspaces migration (integration, real PostgreSQL)', () => {
  it(
    'keeps one workspace of a name for each vendor, ignoring case, and refuses a blank name',
    async () => {
      const database = await provisionDisposableDatabase();
      const sql = new Client({ connectionString: database.url });
      await sql.connect();
      try {
        const deployed = await deployMigrations(database);
        if (deployed.code !== 0) throw new Error(`Deploying history failed: ${deployed.stdout}`);
        const w = await world(sql);
        const vendor = (await w.vendor('Anthropic')) as string;
        const insert = (name: string, normalized: string) =>
          sql
            .query(
              `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, updated_at)
               VALUES (gen_random_uuid(), $1, $2, $3, $4, now())`,
              [w.organizationId, vendor, name, normalized],
            )
            .then(
              () => null,
              (error: { code?: string; constraint?: string }) => error.constraint ?? error.code ?? 'unknown',
            );

        expect(await insert('Anthropic', 'anthropic')).toBeNull();
        expect(await insert('ANTHROPIC', 'anthropic')).toBe('workspaces_organization_id_vendor_id_normalized_name_key');
        expect(await insert('   ', '')).toBe('workspaces_name_check');
      } finally {
        await sql.end();
        await dropDisposableDatabase(database);
      }
    },
    DEPLOY_TIMEOUT_MS,
  );
});
