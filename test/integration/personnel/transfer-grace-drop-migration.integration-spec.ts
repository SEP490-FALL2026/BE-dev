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

const MIGRATION = migrationEndingWith('_personnel_drop_transfer_grace');

const DROPPED_COLUMNS: readonly { table: string; column: string }[] = [
  { table: 'department_transfers', column: 'grace_ends_on' },
  { table: 'department_transfers', column: 'grace_reminder_on' },
  { table: 'department_transfers', column: 'reminded_at' },
  { table: 'department_transfers', column: 'superseded_by_case_id' },
  { table: 'license_assignments', column: 'replaces_assignment_id' },
  { table: 'access_requests', column: 'replaces_assignment_id' },
];

describe('VD A-24: migration 20261231005200_personnel_drop_transfer_grace (integration, PostgreSQL)', () => {
  let database: DisposableDatabase;
  let sql: Client;

  afterEach(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
    stopCliProcesses();
  });

  async function sqlState(text: string, values: unknown[] = []): Promise<string | null> {
    try {
      await sql.query(text, values);

      return null;
    } catch (error) {
      return (error as { code?: string }).code ?? 'unknown';
    }
  }

  it(
    'drops the 6 grace/R-49 columns and keeps department_transfers closing and license_assignments ending working',
    async () => {
      database = await provisionDisposableDatabase();
      sql = new Client({ connectionString: database.url });
      await sql.connect();

      const before = await deployMigrations(database, { through: migrationBefore(MIGRATION) });
      expect(before.code).toBe(0);

      const orgId = randomUUID();
      const fromDeptId = randomUUID();
      const toDeptId = randomUUID();
      const employeeId = randomUUID();
      const appUserId = randomUUID();
      const vendorId = randomUUID();
      const groupId = randomUUID();
      const appId = randomUUID();
      const planId = randomUUID();
      const subscriptionId = randomUUID();
      const transferId = randomUUID();
      const assignmentId = randomUUID();

      await sql.query(
        `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Drop Test', 'Asia/Ho_Chi_Minh', 'VND')`,
        [orgId],
      );
      await sql.query(
        `INSERT INTO departments (id, organization_id, code, name, updated_at)
         VALUES ($1, $2, 'ENG', 'Engineering', now()), ($3, $2, 'DES', 'Design', now())`,
        [fromDeptId, orgId, toDeptId],
      );
      await sql.query(
        `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at)
         VALUES ($1, $2, 'E-A24', 'A24 Person', 'a24@corp.test', 'STAFF'::"EmploymentType", '2026-01-01'::date, now())`,
        [employeeId, orgId],
      );
      await sql.query(
        `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, status, updated_at)
         VALUES ($1, $2, $3, 'a24@corp.test', 'a24@corp.test', 'ACTIVE', now())`,
        [appUserId, orgId, employeeId],
      );
      await sql.query(`INSERT INTO vendors (id, organization_id, name, normalized_name) VALUES ($1, $2, 'V', 'v')`, [
        vendorId,
        orgId,
      ]);
      await sql.query(
        `INSERT INTO functional_groups (id, organization_id, name, normalized_name) VALUES ($1, $2, 'Khác', 'khác')`,
        [groupId, orgId],
      );
      await sql.query(
        `INSERT INTO applications (id, organization_id, kind, vendor_id, name, normalized_name, functional_group_id, data_sensitivity)
         VALUES ($1, $2, 'SAAS', $3, 'Figma', 'figma', $4, 'LOW')`,
        [appId, orgId, vendorId, groupId],
      );
      await sql.query(
        `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level)
         VALUES ($1, $2, $3, 'Pro', 'pro', 'K2'::"ProvisioningType", 'PER_SEAT'::"PricingModel", 'FULL'::"ControlLevel")`,
        [planId, orgId, appId],
      );
      await sql.query(
        `INSERT INTO subscriptions (id, organization_id, plan_id, kind, status, purchased_quantity)
         VALUES ($1, $2, $3, 'TERM', 'DRAFT', 5)`,
        [subscriptionId, orgId, planId],
      );
      await sql.query(
        `INSERT INTO department_transfers (id, organization_id, employee_id, from_department_id, to_department_id,
           effective_on, status, closes_placement_id, opens_placement_id, grounds_reference, recorded_by_app_user_id,
           effective_at, snapshot_before)
         VALUES ($1, $2, $3, $4, $5, '2026-12-14'::date, 'EFFECTIVE', $6, $7, 'QĐ-A24', $8, now(), '{"rights":[]}'::jsonb)`,
        [transferId, orgId, employeeId, fromDeptId, toDeptId, randomUUID(), randomUUID(), appUserId],
      );
      await sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
           account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'a24@corp.test', 'a24@corp.test', '2026-12-01'::date, 'RECORDED', $6)`,
        [assignmentId, orgId, planId, subscriptionId, employeeId, appUserId],
      );

      const applied = await deployMigrations(database, { through: MIGRATION });
      expect(applied.code).toBe(0);

      const remaining = await sql.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name
           FROM information_schema.columns
          WHERE table_schema = 'public'
            AND (table_name, column_name) IN (
              SELECT unnest($1::text[]), unnest($2::text[])
            )`,
        [DROPPED_COLUMNS.map((c) => c.table), DROPPED_COLUMNS.map((c) => c.column)],
      );
      expect(remaining.rows).toEqual([]);

      expect(
        await sqlState(
          `UPDATE department_transfers
              SET closed_at = now(), closed_by_system = true, snapshot_after = '{"rights":[]}'::jsonb
            WHERE id = $1`,
          [transferId],
        ),
      ).toBeNull();
      expect(
        await sqlState(`UPDATE license_assignments SET valid_until = '2026-12-15'::date WHERE id = $1`, [assignmentId]),
      ).toBeNull();
      expect(await sqlState(`UPDATE department_transfers SET closed_at = now() WHERE id = $1`, [transferId])).toBe(
        '23001',
      );
    },
    DEPLOY_TIMEOUT_MS,
  );
});
