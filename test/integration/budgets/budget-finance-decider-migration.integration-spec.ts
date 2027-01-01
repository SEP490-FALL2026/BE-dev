import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { PROJECT_ROOT, stopCliProcesses } from '../../support/cli-process';
import { dropDisposableDatabase, provisionDisposableDatabase } from '../../support/disposable-database';
import { deployMigrations, migrationBefore, migrationEndingWith } from '../../support/migration-history';

const migration = migrationEndingWith('_budgets_review_pool_and_finance_decider');

async function seedActor(sql: Client) {
  const organization = randomUUID();
  const employee = randomUUID();
  const account = randomUUID();
  await sql.query(
    "INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme', 'UTC', 'VND')",
    [organization],
  );
  await sql.query(
    `INSERT INTO employees (id, organization_id, employee_code, full_name, employment_type, hire_date, updated_at)
     VALUES ($1, $2, 'FIN-1', 'Former Finance', 'STAFF', '2026-01-01', now())`,
    [employee, organization],
  );
  await sql.query(
    `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, updated_at)
     VALUES ($1, $2, $3, 'former@acme.vn', 'former@acme.vn', now())`,
    [account, organization, employee],
  );
  return { organization, employee, account };
}

async function addAdjustment(sql: Client, actor: Awaited<ReturnType<typeof seedActor>>, proof: boolean) {
  const version = randomUUID();
  const adjustment = randomUUID();
  const costCenter = randomUUID();
  const department = randomUUID();
  const code = proof ? 'PROVEN' : 'UNPROVEN';
  await sql.query(
    'INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, $3, $3, now())',
    [department, actor.organization, code],
  );
  await sql.query(
    `INSERT INTO cost_centers (id, organization_id, code, name, kind, department_id, linked_at)
     VALUES ($1, $2, $3, $3, 'UNIT', $4, now())`,
    [costCenter, actor.organization, code, department],
  );
  await sql.query(
    `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin,
       base_minor, reserve_minor, total_minor, currency, created_by_employee_id)
     VALUES ($1, $2, $3, 2026, 1, 'INITIAL', 'DRAFT', 'ADJUSTMENT', 500000, 0, 500000, 'VND', $4)`,
    [version, actor.organization, costCenter, actor.employee],
  );
  await sql.query(
    `INSERT INTO budget_adjustments (id, organization_id, year, kind, to_cost_center_id, amount_minor, currency,
       reason, state, created_by_employee_id, created_at, decided_by_employee_id, decided_at, created_version_id)
     VALUES ($1, $2, 2026, 'FROM_SHARED_POOL', $3, 500000, 'VND', 'New unit budget', 'APPROVED', $4, now(), $4, now(), $5)`,
    [adjustment, actor.organization, costCenter, actor.employee, version],
  );
  await sql.query(
    `INSERT INTO budget_version_decisions (id, organization_id, version_id, decision, decided_by_employee_id,
       total_minor, currency, decided_at)
     VALUES (gen_random_uuid(), $1, $2, 'APPROVED', $3, 500000, 'VND', now())`,
    [actor.organization, version, actor.employee],
  );
  if (proof) {
    await sql.query(
      `INSERT INTO audit_events (id, organization_id, actor_kind, actor_app_user_id, actor_roles, action,
         resource_type, resource_id, "after", correlation_id)
       VALUES (gen_random_uuid(), $1, 'USER', $2, ARRAY['FINANCE'], 'BUDGET_ADJUSTMENT.TRANSFERRED',
               'BUDGET_ADJUSTMENT', $3, jsonb_build_object('createdVersionId', $4::text), $3)`,
      [actor.organization, actor.account, adjustment, version],
    );
  }
  return version;
}

afterAll(() => stopCliProcesses());

it('VD-F10b corrects only the historical decision backed by Finance audit evidence and restores the guard', async () => {
  const database = await provisionDisposableDatabase();
  const sql = new Client({ connectionString: database.url });
  await sql.connect();
  try {
    const before = await deployMigrations(database, { through: migrationBefore(migration) });
    if (before.code !== 0) throw new Error(before.stdout);
    // The former Finance employee has no current role grants.
    const actor = await seedActor(sql);
    const proven = await addAdjustment(sql, actor, true);
    const unproven = await addAdjustment(sql, actor, false);
    const notices: string[] = [];
    sql.on('notice', (notice) => notices.push(notice.message ?? ''));
    await sql.query(readFileSync(join(PROJECT_ROOT, 'prisma', 'migrations', migration, 'migration.sql'), 'utf8'));

    expect(notices).toContain('Finance adjustment decisions corrected: 1, without audit proof: 1');
    const { rows } = await sql.query<{ version_id: string; decider_role: string }>(
      'SELECT version_id, decider_role FROM budget_version_decisions WHERE version_id = ANY($1::uuid[])',
      [[proven, unproven]],
    );
    expect(new Map(rows.map(({ version_id, decider_role }) => [version_id, decider_role]))).toEqual(
      new Map([
        [proven, 'FINANCE'],
        [unproven, 'SPENDING_APPROVER'],
      ]),
    );
    await expect(
      sql.query('UPDATE budget_version_decisions SET reason = NULL WHERE version_id = $1', [proven]),
    ).rejects.toMatchObject({
      code: '23001',
    });
    await expect(
      sql.query('DELETE FROM budget_version_decisions WHERE version_id = $1', [proven]),
    ).rejects.toMatchObject({
      code: '23001',
    });
  } finally {
    await sql.end();
    await dropDisposableDatabase(database);
  }
}, 240000);
