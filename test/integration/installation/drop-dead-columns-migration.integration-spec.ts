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

const MIGRATION = migrationEndingWith('_drop_dead_columns');

interface Seed {
  orgId: string;
  deptId: string;
  costCenterId: string;
  empId: string;
  appUserId: string;
  groupId: string;
  appId: string;
  planId: string;
  subscriptionId: string;
}

describe('Phase B drop dead columns migration (VD-16, VD-19..VD-23, integration, PostgreSQL)', () => {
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

  async function startThrough(through: string, postDrop = false): Promise<Seed> {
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
      groupId: randomUUID(),
      appId: randomUUID(),
      planId: randomUUID(),
      subscriptionId: randomUUID(),
    };
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme Corp', 'Asia/Ho_Chi_Minh', 'VND')`,
      [seed.orgId],
    );
    await sql.query(
      `INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, 'DEPT-B', 'Engineering', now())`,
      [seed.deptId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO cost_centers (id, organization_id, code, name, kind, status, department_id, linked_at) VALUES ($1, $2, 'CC-B', 'Engineering CC', 'UNIT', 'ACTIVE', $3, now())`,
      [seed.costCenterId, seed.orgId, seed.deptId],
    );
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'EMP-B1', 'Phase B Person', 'empb1@corp.test', 'STAFF'::"EmploymentType", '2026-01-01'::date, now())`,
      [seed.empId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, status, updated_at)
       VALUES ($1, $2, $3, 'userb@acme.test', 'userb@acme.test', 'ACTIVE', now())`,
      [seed.appUserId, seed.orgId, seed.empId],
    );
    await sql.query(
      `INSERT INTO functional_groups (id, organization_id, name, normalized_name)
       VALUES ($1, $2, 'Khác', 'khác')`,
      [seed.groupId, seed.orgId],
    );
    const vendorId = randomUUID();
    const saasAppId = randomUUID();
    const saasPlanId = randomUUID();
    await sql.query(
      `INSERT INTO vendors (id, organization_id, name, normalized_name)
       VALUES ($1, $2, 'Phase B Vendor', 'phase b vendor')`,
      [vendorId, seed.orgId],
    );
    if (postDrop) {
      await sql.query(
        `INSERT INTO applications (id, organization_id, kind, name, normalized_name, functional_group_id, data_sensitivity)
         VALUES ($1, $2, 'INTERNAL', 'Phase B App', 'phase b app', $3, 'LOW')`,
        [seed.appId, seed.orgId, seed.groupId],
      );
      await sql.query(
        `INSERT INTO applications (id, organization_id, kind, vendor_id, name, normalized_name, functional_group_id, data_sensitivity)
         VALUES ($1, $2, 'SAAS', $3, 'Phase B SaaS', 'phase b saas', $4, 'LOW')`,
        [saasAppId, seed.orgId, vendorId, seed.groupId],
      );
    } else {
      await sql.query(
        `INSERT INTO applications (id, organization_id, kind, name, normalized_name, functional_group_id, data_sensitivity,
           comm_person_to_person_messaging, comm_calls_or_meetings, comm_mailbox, is_communication_service)
         VALUES ($1, $2, 'INTERNAL', 'Phase B App', 'phase b app', $3, 'LOW', false, false, false, false)`,
        [seed.appId, seed.orgId, seed.groupId],
      );
      await sql.query(
        `INSERT INTO applications (id, organization_id, kind, vendor_id, name, normalized_name, functional_group_id, data_sensitivity,
           comm_person_to_person_messaging, comm_calls_or_meetings, comm_mailbox, is_communication_service)
         VALUES ($1, $2, 'SAAS', $3, 'Phase B SaaS', 'phase b saas', $4, 'LOW', false, false, false, false)`,
        [saasAppId, seed.orgId, vendorId, seed.groupId],
      );
    }
    await sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type)
       VALUES ($1, $2, $3, 'Phase B Plan', 'phase b plan', 'K5')`,
      [seed.planId, seed.orgId, seed.appId],
    );
    await sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level)
       VALUES ($1, $2, $3, 'Phase B SaaS Plan', 'phase b saas plan', 'K2', 'PER_SEAT', 'FULL')`,
      [saasPlanId, seed.orgId, saasAppId],
    );
    await sql.query(
      `INSERT INTO subscriptions (id, organization_id, plan_id, kind, status, start_date, billing_cycle, auto_renew, updated_at)
       VALUES ($1, $2, $3, 'TERM', 'ACTIVE', '2026-01-01'::date, 'MONTHLY', true, now())`,
      [seed.subscriptionId, seed.orgId, saasPlanId],
    );

    return seed;
  }

  it(
    'VD-16a: refuses with P0001 naming applications.communication_note and keeps column when non-null',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      await sql.query(`UPDATE applications SET communication_note = 'x' WHERE id = $1`, [seed.appId]);

      const attempt = await deployMigrations(database, { through: MIGRATION });

      expect(attempt.code).not.toBe(0);
      const output = attempt.stderr + attempt.stdout;
      expect(output).toContain('P0001');
      expect(output).toContain('applications.communication_note: 1');
      const col = await sql.query(
        `SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'communication_note'`,
      );
      expect(col.rowCount).toBe(1);
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-16b: refuses with P0001 naming applications.comm_mailbox and keeps column when comm_mailbox and is_communication_service are true',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      await sql.query(`UPDATE applications SET comm_mailbox = true, is_communication_service = true WHERE id = $1`, [
        seed.appId,
      ]);

      const attempt = await deployMigrations(database, { through: MIGRATION });

      expect(attempt.code).not.toBe(0);
      const output = attempt.stderr + attempt.stdout;
      expect(output).toContain('P0001');
      expect(output).toContain('applications.comm_mailbox: 1');
      const col = await sql.query(
        `SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'comm_mailbox'`,
      );
      expect(col.rowCount).toBe(1);
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-19: succeeds with 26 spend_decisions rows having empty override_years = {} and all dead booleans false',
    async () => {
      const seed = await startThrough(migrationBefore(MIGRATION));
      for (let i = 0; i < 26; i += 1) {
        const reqId = randomUUID();
        const stepId = randomUUID();
        await sql.query(
          `INSERT INTO access_requests (
             id, organization_id, branch, state, plan_id, requester_employee_id,
             department_id, cost_center_id, business_reason, term_months, policy,
             created_by_app_user_id, submitted_at
           ) VALUES ($1, $2, 'INTERNAL_FREE', 'PENDING'::"AccessRequestState", $3, $4, $5, $6, 'VD-19', 6, '{"version": 1}'::jsonb, $7, now())`,
          [reqId, seed.orgId, seed.planId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
        );
        await sql.query(
          `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, sla_working_days, assigned_at, decided_at)
           VALUES ($1, $2, 'SPEND_APPROVAL', 1, 'REJECTED', $3, 1, 2, now(), now())`,
          [stepId, reqId, seed.empId],
        );
        await sql.query(
          `INSERT INTO spend_decisions (step_id, request_id, decision, override_years, decided_by_employee_id, decided_at)
           VALUES ($1, $2, 'REJECTED'::"ApprovalDecision", '{}'::int[], $3, now())`,
          [stepId, reqId, seed.empId],
        );
      }

      const deploy = await deployMigrations(database, { through: MIGRATION });
      expect(deploy.code).toBe(0);

      const pfType = await sql.query<{ typ: string | null }>(`SELECT to_regtype('public."PaymentFrequency"') AS typ`);
      expect(pfType.rows[0].typ).toBeNull();
      const announcedAt = await sql.query(
        `SELECT 1 FROM information_schema.columns WHERE table_name = 'organization_change_announcements' AND column_name = 'announced_at'`,
      );
      expect(announcedAt.rowCount).toBe(1);
    },
    DEPLOY_TIMEOUT_MS * 2,
  );

  it(
    'VD-20, VD-21, VD-22, VD-23: recreated CHECKs and rewritten trigger functions work after dropping dead columns',
    async () => {
      const seed = await startThrough(MIGRATION, true);

      // VD-20: subscription_renewals_texts_not_blank rejects blank proposal_note with 23514.
      expect(
        await sqlState(
          `INSERT INTO subscription_renewals (
             id, organization_id, subscription_id, notice_basis, notice_base_date,
             proposed_choice, proposal_note, proposed_by_employee_id, proposed_by_app_user_id
           ) VALUES ($1, $2, $3, 'END_DATE', '2026-12-31'::date, 'RENEW', ' ', $4, $5)`,
          [randomUUID(), seed.orgId, seed.subscriptionId, seed.empId, seed.appUserId],
        ),
      ).toBe('23514');

      // VD-21: application_retirement_is_final allows normal UPDATE, refuses changing retired catalog_status (55000).
      expect(await sqlState(`UPDATE applications SET name = 'x' WHERE id = $1`, [seed.appId])).toBeNull();
      expect(
        await sqlState(
          `UPDATE applications SET catalog_status = 'RETIRED', retired_at = now(), retired_by_app_user_id = $2 WHERE id = $1`,
          [seed.appId, seed.appUserId],
        ),
      ).toBeNull();
      expect(await sqlState(`UPDATE applications SET catalog_status = 'APPROVED' WHERE id = $1`, [seed.appId])).toBe(
        '55000',
      );

      // VD-22: access_request_steps_retired_flags allows normal step, refuses same_person_as_spend = true (23514).
      const reqId = randomUUID();
      await sql.query(
        `INSERT INTO access_requests (
           id, organization_id, branch, state, plan_id, requester_employee_id,
           department_id, cost_center_id, business_reason, term_months, policy,
           created_by_app_user_id, submitted_at
         ) VALUES ($1, $2, 'INTERNAL_FREE', 'PENDING'::"AccessRequestState", $3, $4, $5, $6, 'VD-22', 6, '{"version": 1}'::jsonb, $7, now())`,
        [reqId, seed.orgId, seed.planId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
      );
      expect(
        await sqlState(
          `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, sla_working_days, assigned_at)
           VALUES ($1, $2, 'NEED', 1, 'PENDING', $3, 1, 2, now())`,
          [randomUUID(), reqId, seed.empId],
        ),
      ).toBeNull();
      expect(
        await sqlState(
          `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, same_person_as_spend, sla_working_days, assigned_at)
           VALUES ($1, $2, 'SPEND_APPROVAL', 2, 'PENDING', $3, 1, true, 2, now())`,
          [randomUUID(), reqId, seed.empId],
        ),
      ).toBe('23514');

      // VD-23: subscription_renewals_guard allows valid PROPOSED -> DECIDED, refuses editing proposal_note (55000).
      const renewalId = randomUUID();
      expect(
        await sqlState(
          `INSERT INTO subscription_renewals (
             id, organization_id, subscription_id, notice_basis, notice_base_date,
             proposed_choice, proposal_note, proposed_by_employee_id, proposed_by_app_user_id
           ) VALUES ($1, $2, $3, 'END_DATE', '2026-12-31'::date, 'RENEW', 'Keep plan', $4, $5)`,
          [renewalId, seed.orgId, seed.subscriptionId, seed.empId, seed.appUserId],
        ),
      ).toBeNull();
      expect(
        await sqlState(
          `UPDATE subscription_renewals
              SET state = 'DECIDED',
                  decided_choice = 'RENEW',
                  decided_by_employee_id = $2,
                  decided_by_app_user_id = $3,
                  decider_role = 'SPENDING_APPROVER',
                  decided_at = now(),
                  decided_on = '2026-12-13'::date,
                  decided_after_deadline = false,
                  execution_point = 'AT_RENEWAL',
                  active_seats_at_decision = 1,
                  decision_snapshot = '{}'::jsonb
            WHERE id = $1`,
          [renewalId, seed.empId, seed.appUserId],
        ),
      ).toBeNull();
      expect(
        await sqlState(`UPDATE subscription_renewals SET proposal_note = 'Tampered' WHERE id = $1`, [renewalId]),
      ).toBe('55000');
    },
    DEPLOY_TIMEOUT_MS * 2,
  );
});
