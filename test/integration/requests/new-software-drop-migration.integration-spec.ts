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

const MIGRATION = migrationEndingWith('_requests_drop_new_software');

interface Seed {
  orgId: string;
  deptId: string;
  costCenterId: string;
  empId: string;
  appUserId: string;
  planId: string;
}

describe('drop retired case-B flow tables and enum values in M4 (VD-19, VD-20, integration, PostgreSQL)', () => {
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
    const groupId = randomUUID();
    const appId = randomUUID();
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme Corp', 'Asia/Ho_Chi_Minh', 'VND')`,
      [seed.orgId],
    );
    await sql.query(
      `INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, 'DEPT-M4', 'Engineering', now())`,
      [seed.deptId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO cost_centers (id, organization_id, code, name, kind, status, department_id, linked_at) VALUES ($1, $2, 'CC-M4', 'Engineering CC', 'UNIT', 'ACTIVE', $3, now())`,
      [seed.costCenterId, seed.orgId, seed.deptId],
    );
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at) VALUES ($1, $2, 'EMP-M4', 'Test Person', 'empm4@corp.test', 'STAFF'::"EmploymentType", now()::date, now())`,
      [seed.empId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, status, updated_at) VALUES ($1, $2, $3, 'userm4@acme.test', 'userm4@acme.test', 'ACTIVE', now())`,
      [seed.appUserId, seed.orgId, seed.empId],
    );
    await sql.query(
      `INSERT INTO functional_groups (id, organization_id, name, normalized_name, system_key) VALUES ($1, $2, 'Khác', 'khac', 'OTHER')`,
      [groupId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO applications (id, organization_id, kind, name, normalized_name, functional_group_id)
       VALUES ($1, $2, 'INTERNAL', 'Internal App', 'internal app', $3)`,
      [appId, seed.orgId, groupId],
    );
    await sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type)
       VALUES ($1, $2, $3, 'Internal Plan', 'internal plan', 'K5')`,
      [seed.planId, seed.orgId, appId],
    );

    return seed;
  }

  async function insertRequest(
    seed: Seed,
    over: { branch?: string; state?: string; planId?: string | null; pricingStatus?: string } = {},
  ): Promise<string> {
    const requestId = randomUUID();
    const branch = over.branch ?? 'INTERNAL_FREE';
    const state = over.state ?? 'PENDING';
    const planId = over.planId === undefined ? seed.planId : over.planId;
    const pricingStatus = over.pricingStatus ?? (branch === 'INTERNAL_FREE' ? 'NOT_APPLICABLE' : 'MISSING');
    await sql.query(
      `INSERT INTO access_requests (
         id, organization_id, branch, state, plan_id, requester_employee_id,
         department_id, cost_center_id, business_reason, term_months, policy,
         created_by_app_user_id, pricing_status, price_missing_reason, budget_year, submitted_at
       ) VALUES (
         $1, $2, $3::"AccessRequestBranch", $4::"AccessRequestState", $5, $6,
         $7, $8, 'Testing', 6, '{"version": 1}'::jsonb,
         $9, $10::"AccessRequestPricingStatus", $11, $12, now()
       )`,
      [
        requestId,
        seed.orgId,
        branch,
        state,
        planId,
        seed.empId,
        seed.deptId,
        seed.costCenterId,
        seed.appUserId,
        pricingStatus,
        pricingStatus === 'MISSING' ? 'AWAITING_QUOTE' : null,
        pricingStatus === 'MISSING' ? 2026 : null,
      ],
    );

    return requestId;
  }

  async function assertBlockedBeforeDdl(expectedToken: string): Promise<void> {
    const attempt = await deployMigrations(database, { through: MIGRATION });

    expect(attempt.code).not.toBe(0);
    const output = attempt.stderr + attempt.stdout;
    expect(output).toContain('P0001');
    expect(output).toContain(expectedToken);
    expect(
      (await sql.query<{ t: string | null }>(`SELECT to_regclass('public.access_request_proposals') AS t`)).rows[0].t,
    ).toBe('access_request_proposals');
    expect(
      (await sql.query<{ t: string | null }>(`SELECT to_regclass('public.access_request_assessments') AS t`)).rows[0].t,
    ).toBe('access_request_assessments');
    const branches = await sql.query<{ enumlabel: string }>(
      `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'AccessRequestBranch'`,
    );
    expect(branches.rows.map((r) => r.enumlabel)).toContain('NEW_SOFTWARE');
  }

  it(
    'VD-19 (branch): stops with P0001 and count when a request has branch = NEW_SOFTWARE, keeping schema intact (MUT-16)',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      await insertRequest(seed, { branch: 'NEW_SOFTWARE', state: 'PENDING', planId: null, pricingStatus: 'MISSING' });

      await assertBlockedBeforeDdl('access_requests.branch(NEW_SOFTWARE)=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it.each(['AWAITING_IT_ASSESSMENT', 'IT_REJECTED'] as const)(
    'VD-19 (state %s): stops with P0001 and count before DDL',
    async (state) => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      await insertRequest(seed, { branch: 'INTERNAL_FREE', state });

      await assertBlockedBeforeDdl('access_requests.state(AWAITING_IT_ASSESSMENT|IT_REJECTED)=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-19 (access_request_proposals): stops with P0001 and count before DDL',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      const requestId = await insertRequest(seed);
      await sql.query(
        `INSERT INTO access_request_proposals (request_id, software_name, homepage_url, purpose, data_description, expected_users)
         VALUES ($1, 'Miro', 'https://miro.example', 'Boards', 'None', 3)`,
        [requestId],
      );

      await assertBlockedBeforeDdl('access_request_proposals=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-19 (access_request_assessments): stops with P0001 and count before DDL',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      const requestId = await insertRequest(seed);
      await sql.query(`INSERT INTO access_request_assessments (request_id, status) VALUES ($1, 'DRAFT')`, [requestId]);

      await assertBlockedBeforeDdl('access_request_assessments=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-19 (access_request_steps.kind): stops with P0001 and count before DDL',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      const requestId = await insertRequest(seed);
      await sql.query(
        `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, assigned_at, routing_row, sla_working_days)
         VALUES (gen_random_uuid(), $1, 'IT_ASSESSMENT'::"AccessRequestStepKind", 1, 'PENDING'::"AccessRequestStepState", $2, now(), 9, 3)`,
        [requestId, seed.empId],
      );

      await assertBlockedBeforeDdl('access_request_steps.kind(IT_ASSESSMENT)=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-19 (controlled_wait_alerts.step_kind): stops with P0001 and count before DDL',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      const requestId = await insertRequest(seed);
      const stepId = randomUUID();
      await sql.query(
        `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, waiting_reason, routing_row, sla_working_days)
         VALUES ($1, $2, 'NEED'::"AccessRequestStepKind", 1, 'WAITING'::"AccessRequestStepState", 'NO_DEPARTMENT_HEAD', 4, 3)`,
        [stepId, requestId],
      );
      await sql.query(
        `INSERT INTO controlled_wait_alerts (id, organization_id, request_id, step_id, step_kind, waiting_reason, waiting_since)
         VALUES (gen_random_uuid(), $1, $2, $3, 'IT_ASSESSMENT'::"AccessRequestStepKind", 'NO_IT_ADMIN_IN_CHARGE', now())`,
        [seed.orgId, requestId, stepId],
      );

      await assertBlockedBeforeDdl('controlled_wait_alerts.step_kind(IT_ASSESSMENT)=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-19 (step_sla_reminders.step_kind): stops with P0001 and count before DDL',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      const requestId = await insertRequest(seed);
      const stepId = randomUUID();
      await sql.query(
        `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, assigned_at, routing_row, sla_working_days)
         VALUES ($1, $2, 'NEED'::"AccessRequestStepKind", 1, 'PENDING'::"AccessRequestStepState", $3, now(), 1, 3)`,
        [stepId, requestId, seed.empId],
      );
      await sql.query(
        `INSERT INTO step_sla_reminders (id, organization_id, request_id, subject_kind, subject_id, step_kind, business_date, sequence, holder_employee_id, due_at, age_working_days, overdue_working_days)
         VALUES (gen_random_uuid(), $1, $2, 'STEP'::"SlaSubjectKind", $3, 'IT_ASSESSMENT'::"AccessRequestStepKind", now()::date, 1, $4, now(), 3, 1)`,
        [seed.orgId, requestId, stepId, seed.empId],
      );

      await assertBlockedBeforeDdl('step_sla_reminders.step_kind(IT_ASSESSMENT)=1');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-20: succeeds on a clean database, drops tables/enums, and recreates constraints, partial indexes and triggers',
    async () => {
      const seed = await startThrough(MIGRATION);

      expect(
        (await sql.query<{ t: string | null }>(`SELECT to_regclass('public.access_request_proposals') AS t`)).rows[0].t,
      ).toBeNull();
      expect(
        (await sql.query<{ t: string | null }>(`SELECT to_regclass('public.access_request_assessments') AS t`)).rows[0]
          .t,
      ).toBeNull();

      const droppedTypes = await sql.query<{ typname: string }>(
        `SELECT typname FROM pg_type WHERE typname = ANY($1::text[])`,
        [['AssessmentClassification', 'AssessmentStatus', 'ItRejectionKind', 'OpinionStatus']],
      );
      expect(droppedTypes.rows).toEqual([]);

      const enumValues = async (name: string) =>
        (
          await sql.query<{ enumlabel: string }>(
            `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = $1`,
            [name],
          )
        ).rows.map((r) => r.enumlabel);

      expect(await enumValues('AccessRequestBranch')).toEqual(['INTERNAL_FREE', 'PAID_IN_CATALOG']);
      const states = await enumValues('AccessRequestState');
      expect(states).not.toContain('AWAITING_IT_ASSESSMENT');
      expect(states).not.toContain('IT_REJECTED');
      expect(await enumValues('AccessRequestStepKind')).not.toContain('IT_ASSESSMENT');

      // Recreated partial indexes exist.
      for (const idx of [
        'access_requests_spend_queue_idx',
        'access_requests_no_need_approver_idx',
        'access_request_steps_one_open_spend_step',
      ]) {
        expect(
          (await sql.query<{ idx: string | null }>(`SELECT to_regclass($1) AS idx`, [`public.${idx}`])).rows[0].idx,
        ).toBe(idx);
      }

      // Recreated queue_clock trigger sets spend_queued_at.
      const queuedId = await insertRequest(seed, { state: 'AWAITING_SPEND_SUBMISSION' });
      expect(
        (
          await sql.query<{ spend_queued_at: Date | null }>(
            `SELECT spend_queued_at FROM access_requests WHERE id = $1`,
            [queuedId],
          )
        ).rows[0].spend_queued_at,
      ).not.toBeNull();

      // Recreated access_requests_plan_check refuses NULL plan_id even for INTERNAL_FREE.
      let planCheckCode: string | null = null;
      try {
        await insertRequest(seed, { planId: null });
      } catch (error) {
        planCheckCode = (error as { code?: string }).code ?? 'unknown';
      }
      expect(planCheckCode).toBe('23514');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );
});
