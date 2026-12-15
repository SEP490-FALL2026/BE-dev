import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { stopCliProcesses } from '../../support/cli-process';
import {
  DisposableDatabase,
  dropDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';
import {
  DEPLOY_TIMEOUT_MS,
  deployMigrations,
  migrationBefore,
  migrationEndingWith,
} from '../../support/migration-history';

const MIGRATION = migrationEndingWith('_personnel_departure_due_on_last_day');
const CHECK = '23514';

/**
 * VD A-1 (CHECK part): migration `20261231005000_personnel_departure_due_on_last_day` relaxes
 * `offboarding_cases_revocation_due_check` from `>` to `>=` so `revocation_due_on` may equal `last_working_day`,
 * while still refusing a deadline before `last_working_day`.
 */
describe('migration personnel_departure_due_on_last_day (PostgreSQL)', () => {
  let database: DisposableDatabase;
  let sql: Client;

  afterEach(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
    stopCliProcesses();
  });

  async function seedUpTo(through: string) {
    database = await provisionDisposableDatabase();
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    const deployed = await deployMigrations(database, { through });
    expect(deployed.code).toBe(0);

    const orgId = randomUUID();
    const empId = randomUUID();
    const appUserId = randomUUID();
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme', 'Asia/Ho_Chi_Minh', 'VND')`,
      [orgId],
    );
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'EMP-A1', 'Leaver A1', 'a1@corp.test', 'STAFF'::"EmploymentType", '2026-01-01', now())`,
      [empId, orgId],
    );
    await sql.query(
      `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, status, updated_at)
       VALUES ($1, $2, $3, 'sa@corp.test', 'sa@corp.test', 'ACTIVE', now())`,
      [appUserId, orgId, empId],
    );

    return { orgId, empId, appUserId };
  }

  const sqlErr = async (
    query: string,
    params: unknown[],
  ): Promise<{ code: string; constraint: string | null } | null> => {
    try {
      await sql.query(query, params);

      return null;
    } catch (error) {
      const err = error as { code?: string; constraint?: string };
      return { code: err.code ?? 'unknown', constraint: err.constraint ?? null };
    }
  };

  it(
    'refuses revocation_due_on = last_working_day before the migration, accepts it after, and still refuses earlier days',
    async () => {
      const { orgId, empId, appUserId } = await seedUpTo(migrationBefore(MIGRATION));
      const insertCase = (dueOn: string) =>
        sqlErr(
          `INSERT INTO offboarding_cases (
            id, organization_id, employee_id, state, access_block_mode, prior_work_state,
            last_working_day, departure_effective_on, handover_due_on, revocation_due_on,
            grounds_reference, recorded_by_app_user_id
          ) VALUES (
            gen_random_uuid(), $1, $2, 'HANDING_OVER'::"OffboardingState", 'WITH_LAST_DAY'::"OffboardingAccessBlockMode",
            'WORKING'::"EmployeeWorkState", '2026-12-18', '2026-12-19', '2026-12-18', $3::date, 'QĐ-A1', $4
          )`,
          [orgId, empId, dueOn, appUserId],
        );

      expect(await insertCase('2026-12-18')).toEqual({
        code: CHECK,
        constraint: 'offboarding_cases_revocation_due_check',
      });

      const after = await deployMigrations(database, { through: MIGRATION });
      expect(after.code).toBe(0);

      expect(await insertCase('2026-12-17')).toEqual({
        code: CHECK,
        constraint: 'offboarding_cases_revocation_due_check',
      });
      expect(await insertCase('2026-12-18')).toBeNull();
    },
    DEPLOY_TIMEOUT_MS * 2,
  );
});
