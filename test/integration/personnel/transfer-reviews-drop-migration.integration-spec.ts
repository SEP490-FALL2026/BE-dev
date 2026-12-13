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

const MIGRATION = migrationEndingWith('_personnel_drop_transfer_reviews');

describe('drop transfer_reviews migration (VD-12, integration, PostgreSQL)', () => {
  let database: DisposableDatabase;
  let sql: Client;

  afterEach(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
    stopCliProcesses();
  });

  async function startFromBefore(): Promise<void> {
    database = await provisionDisposableDatabase();
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    const before = await deployMigrations(database, { through: migrationBefore(MIGRATION) });
    expect(before.code).toBe(0);
  }

  async function seedPlacement(): Promise<{
    orgId: string;
    deptId: string;
    empId: string;
    placementId: string;
  }> {
    const orgId = randomUUID();
    const deptId = randomUUID();
    const empId = randomUUID();
    const placementId = randomUUID();
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme Corp', 'Asia/Ho_Chi_Minh', 'VND')`,
      [orgId],
    );
    await sql.query(
      `INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, 'DEPT-TR', 'Engineering', now())`,
      [deptId, orgId],
    );
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'EMP-TR-1', 'Transfer Person', 'tr1@corp.test', 'STAFF'::"EmploymentType", '2026-01-01'::date, now())`,
      [empId, orgId],
    );
    await sql.query(
      `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from)
       VALUES ($1, $2, $3, $4, '2026-01-01'::date)`,
      [placementId, orgId, empId, deptId],
    );

    return { orgId, deptId, empId, placementId };
  }

  it(
    'drops transfer_review_items, transfer_reviews and their enums when both tables are empty',
    async () => {
      await startFromBefore();

      const deploy = await deployMigrations(database, { through: MIGRATION });
      expect(deploy.code).toBe(0);

      const tables = await sql.query<{ reviews: string | null; items: string | null }>(
        `SELECT to_regclass('public.transfer_reviews') AS reviews, to_regclass('public.transfer_review_items') AS items`,
      );
      expect(tables.rows[0]).toEqual({ reviews: null, items: null });
      const types = await sql.query<{ status: string | null; decision: string | null }>(
        `SELECT to_regtype('public."TransferReviewStatus"') AS status, to_regtype('public."TransferReviewDecision"') AS decision`,
      );
      expect(types.rows[0]).toEqual({ status: null, decision: null });
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-12: stops with P0001 and keeps both tables intact when transfer_reviews has a row',
    async () => {
      await startFromBefore();
      const { orgId, deptId, empId, placementId } = await seedPlacement();
      const reviewId = randomUUID();
      await sql.query(
        `INSERT INTO transfer_reviews (id, organization_id, employee_id, placement_id, department_id, effective_on, due_on)
         VALUES ($1, $2, $3, $4, $5, '2026-01-01'::date, '2026-01-15'::date)`,
        [reviewId, orgId, empId, placementId, deptId],
      );

      const attempt = await deployMigrations(database, { through: MIGRATION });

      expect(attempt.code).not.toBe(0);
      const output = attempt.stderr + attempt.stdout;
      expect(output).toContain('P0001');
      expect(output).toContain('transfer_reviews: 1');
      const tables = await sql.query<{ reviews: string | null; items: string | null }>(
        `SELECT to_regclass('public.transfer_reviews') AS reviews, to_regclass('public.transfer_review_items') AS items`,
      );
      expect(tables.rows[0]).toEqual({ reviews: 'transfer_reviews', items: 'transfer_review_items' });
      const rows = await sql.query(`SELECT 1 FROM transfer_reviews WHERE id = $1`, [reviewId]);
      expect(rows.rowCount).toBe(1);
    },
    DEPLOY_TIMEOUT_MS * 2,
  );
});
