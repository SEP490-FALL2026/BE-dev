import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import {
  DisposableDatabase,
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';

async function sqlState(sql: Client, text: string, values: unknown[] = []): Promise<string | null> {
  try {
    await sql.query(text, values);

    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown';
  }
}

/**
 * VD A-37 (SPEC 0.10 §13.2, §14.2): migration `20261231005010_licensing_task_cancelled_by_system` allows
 * `status = 'CANCELLED'` with `closed_by_app_user_id IS NULL` ONLY when `close_reason = 'TRANSFER_EFFECTIVE'`,
 * while still rejecting any other `close_reason` and keeping `CLOSED_FAILED` requiring `closed_by_app_user_id`.
 */
describe('migration 20261231005010_licensing_task_cancelled_by_system (VD A-37)', () => {
  let database: DisposableDatabase;
  let sql: Client;
  let organizationId: string;
  let planId: string;
  let counter = 0;

  const newEmployee = async (): Promise<string> => {
    const id = randomUUID();
    counter += 1;
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, employment_type, hire_date, updated_at)
       VALUES ($1, $2, $3, $3, 'STAFF', '2026-01-01', now())`,
      [id, organizationId, `E-SYS-CAN-${counter}`],
    );

    return id;
  };

  const newQueuedGrantTask = async (): Promise<string> => {
    const assignmentId = randomUUID();
    counter += 1;
    await sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, employee_id, account_identifier,
         normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $5, '2026-10-01', 'ACTUAL', $6)`,
      [assignmentId, organizationId, planId, await newEmployee(), `sys-can-${counter}@acme.vn`, randomUUID()],
    );
    const taskId = randomUUID();
    await sql.query(
      `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, request_id, max_attempts, created_by_app_user_id)
       VALUES ($1, $2, $3, 'GRANT', 'MANUAL', gen_random_uuid(), 4, $4)`,
      [taskId, organizationId, assignmentId, randomUUID()],
    );

    return taskId;
  };

  beforeAll(async () => {
    database = await provisionDisposableDatabase();
    await migrateDisposableDatabase(database);
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    organizationId = randomUUID();
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme', 'UTC', 'VND')`,
      [organizationId],
    );
    const applicationId = randomUUID();
    await sql.query(
      `INSERT INTO applications (id, organization_id, kind, name, normalized_name, data_sensitivity)
       VALUES ($1, $2, 'INTERNAL', 'Portal', 'portal', 'LOW')`,
      [applicationId, organizationId],
    );
    planId = randomUUID();
    await sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type)
       VALUES ($1, $2, $3, 'Standard', 'standard', 'K5')`,
      [planId, organizationId, applicationId],
    );
  }, 180000);

  afterAll(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
  });

  it('allows CANCELLED with null closed_by_app_user_id when close_reason is TRANSFER_EFFECTIVE, and rejects other reasons', async () => {
    const allowed = await newQueuedGrantTask();
    const rejected = await newQueuedGrantTask();

    expect(
      await sqlState(
        sql,
        `UPDATE provisioning_tasks
            SET status = 'CANCELLED', closed_by_app_user_id = NULL, closed_at = now(), close_reason = 'TRANSFER_EFFECTIVE'
          WHERE id = $1`,
        [allowed],
      ),
    ).toBeNull();

    expect(
      await sqlState(
        sql,
        `UPDATE provisioning_tasks
            SET status = 'CANCELLED', closed_by_app_user_id = NULL, closed_at = now(), close_reason = 'REQUESTER_WITHDREW'
          WHERE id = $1`,
        [rejected],
      ),
    ).toBe('23514');
  });

  it('still rejects CLOSED_FAILED with null closed_by_app_user_id even when close_reason is TRANSFER_EFFECTIVE', async () => {
    const taskId = await newQueuedGrantTask();
    await sql.query(
      `UPDATE provisioning_tasks
          SET status = 'IN_PROGRESS', claimed_by_app_user_id = $2, claimed_at = now()
        WHERE id = $1`,
      [taskId, randomUUID()],
    );
    await sql.query(
      `UPDATE provisioning_tasks
          SET status = 'FAILED', failed_by_app_user_id = $2, failed_at = now(),
              failure_kind = 'NOT_DONE', failure_reason = 'Vendor unavailable'
        WHERE id = $1`,
      [taskId, randomUUID()],
    );

    expect(
      await sqlState(
        sql,
        `UPDATE provisioning_tasks
            SET status = 'CLOSED_FAILED', closed_by_app_user_id = NULL, closed_at = now(), close_reason = 'TRANSFER_EFFECTIVE'
          WHERE id = $1`,
        [taskId],
      ),
    ).toBe('23514');
  });
});
