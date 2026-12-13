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

const MIGRATION = migrationEndingWith('_requests_drop_retired_enum_values');

interface Seed {
  orgId: string;
  deptId: string;
  costCenterId: string;
  empId: string;
  appUserId: string;
  planId: string;
}

describe('drop retired AccessRequestState and ApprovalDeciderRole enum values (VD-13, VD-17, integration, PostgreSQL)', () => {
  let database: DisposableDatabase;
  let sql: Client;

  afterEach(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
    stopCliProcesses();
  });

  async function startThrough(through: string): Promise<Seed> {
    database = await provisionDisposableDatabase();
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    const before = await deployMigrations(database, { through });
    expect(before.code).toBe(0);

    const seed: Seed = {
      orgId: randomUUID(),
      deptId: randomUUID(),
      costCenterId: randomUUID(),
      empId: randomUUID(),
      appUserId: randomUUID(),
      planId: randomUUID(),
    };
    const appId = randomUUID();
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme Corp', 'Asia/Ho_Chi_Minh', 'VND')`,
      [seed.orgId],
    );
    await sql.query(
      `INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, 'DEPT-E', 'Engineering', now())`,
      [seed.deptId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO cost_centers (id, organization_id, code, name, kind, status, department_id, linked_at) VALUES ($1, $2, 'CC-E', 'Engineering CC', 'UNIT', 'ACTIVE', $3, now())`,
      [seed.costCenterId, seed.orgId, seed.deptId],
    );
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at) VALUES ($1, $2, 'EMP-E1', 'Test Person', 'empe1@corp.test', 'STAFF'::"EmploymentType", now()::date, now())`,
      [seed.empId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, status, updated_at) VALUES ($1, $2, $3, 'usere@acme.test', 'usere@acme.test', 'ACTIVE', now())`,
      [seed.appUserId, seed.orgId, seed.empId],
    );
    await sql.query(
      `INSERT INTO applications (
        id, organization_id, kind, name, normalized_name,
        business_owner_employee_id, data_sensitivity,
        comm_person_to_person_messaging, comm_calls_or_meetings, comm_mailbox,
        is_communication_service
      ) VALUES ($1, $2, 'INTERNAL', 'Internal App', 'internal app', $3, 'LOW', false, false, false, false)`,
      [appId, seed.orgId, seed.empId],
    );
    await sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type)
       VALUES ($1, $2, $3, 'Internal Plan', 'internal plan', 'K5')`,
      [seed.planId, seed.orgId, appId],
    );

    return seed;
  }

  it(
    'VD-13: stops with P0001 before any DROP/ALTER when a row carries AWAITING_BUDGET, keeping the enum intact',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      await sql.query(`ALTER TABLE access_requests DROP CONSTRAINT access_requests_state_not_retired_check`);
      const requestId = randomUUID();
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months, policy,
          created_by_app_user_id, submitted_at
        ) VALUES ($1, $2, 'INTERNAL_FREE', 'AWAITING_BUDGET'::"AccessRequestState", $3, $4, $5, $6, 'Testing', 6, '{"version": 1}'::jsonb, $7, now())`,
        [requestId, seed.orgId, seed.planId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
      );

      const attempt = await deployMigrations(database, { through: MIGRATION });

      expect(attempt.code).not.toBe(0);
      const output = attempt.stderr + attempt.stdout;
      expect(output).toContain('P0001');
      expect(output).toContain('access_requests.state = AWAITING_BUDGET: 1');
      const enumLabels = await sql.query<{ enumlabel: string }>(
        `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'AccessRequestState'`,
      );
      expect(enumLabels.rows.map((r) => r.enumlabel)).toContain('AWAITING_BUDGET');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-17: recreates access_requests_submitted_unless_draft CHECK, partial index and queue clock trigger after dropping retired values',
    async () => {
      const seed = await startThrough(MIGRATION);

      // (a) Queue clock trigger sets spend_queued_at on AWAITING_SPEND_SUBMISSION and partial index exists.
      const queuedId = randomUUID();
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months, policy,
          created_by_app_user_id, submitted_at
        ) VALUES ($1, $2, 'INTERNAL_FREE', 'AWAITING_SPEND_SUBMISSION'::"AccessRequestState", $3, $4, $5, $6, 'Testing', 6, '{"version": 1}'::jsonb, $7, now())`,
        [queuedId, seed.orgId, seed.planId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
      );
      const queuedRow = await sql.query<{ spend_queued_at: Date | null }>(
        `SELECT spend_queued_at FROM access_requests WHERE id = $1`,
        [queuedId],
      );
      expect(queuedRow.rows[0].spend_queued_at).not.toBeNull();
      const idx = await sql.query<{ idx: string | null }>(
        `SELECT to_regclass('public.access_requests_spend_queue_idx') AS idx`,
      );
      expect(idx.rows[0].idx).toBe('access_requests_spend_queue_idx');

      // (b) DRAFT with non-null submitted_at is rejected with 23514 by access_requests_submitted_unless_draft.
      let code: string | null = null;
      try {
        await sql.query(
          `INSERT INTO access_requests (
            id, organization_id, branch, state, plan_id, requester_employee_id,
            department_id, cost_center_id, business_reason, term_months, policy,
            created_by_app_user_id, submitted_at
          ) VALUES ($1, $2, 'INTERNAL_FREE', 'DRAFT'::"AccessRequestState", $3, $4, $5, $6, 'Testing', 6, '{"version": 1}'::jsonb, $7, now())`,
          [randomUUID(), seed.orgId, seed.planId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
        );
      } catch (error) {
        code = (error as { code?: string }).code ?? 'unknown';
      }
      expect(code).toBe('23514');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );
});
