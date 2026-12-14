import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { seatCountsOn } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.policy';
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

const MIGRATION = migrationEndingWith('_requests_term_until_year_end');
const MIGRATION_SQL_PATH = join(process.cwd(), 'prisma', 'migrations', MIGRATION, 'migration.sql');

interface Seed {
  orgId: string;
  deptId: string;
  costCenterId: string;
  empId: string;
  emp2Id: string;
  emp3Id: string;
  appUserId: string;
  k1MonthlyPlanId: string;
  k1AnnualPlanId: string;
  k2PlanId: string;
  k4PlanId: string;
  k5PlanId: string;
  subId: string;
}

describe('migration 20261231003000_requests_term_until_year_end (VD-27..VD-30, VD-28e, VD-28f, PostgreSQL)', () => {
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

  async function setupBeforeMigration(): Promise<Seed> {
    database = await provisionDisposableDatabase();
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    const before = await deployMigrations(database, { through: migrationBefore(MIGRATION) });
    expect(before.code).toBe(0);

    const seed: Seed = {
      orgId: randomUUID(),
      deptId: randomUUID(),
      costCenterId: randomUUID(),
      empId: randomUUID(),
      emp2Id: randomUUID(),
      emp3Id: randomUUID(),
      appUserId: randomUUID(),
      k1MonthlyPlanId: randomUUID(),
      k1AnnualPlanId: randomUUID(),
      k2PlanId: randomUUID(),
      k4PlanId: randomUUID(),
      k5PlanId: randomUUID(),
      subId: randomUUID(),
    };
    const groupId = randomUUID();
    const vendorId = randomUUID();
    const saasAppId = randomUUID();
    const internalAppId = randomUUID();

    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme Corp', 'Asia/Ho_Chi_Minh', 'VND')`,
      [seed.orgId],
    );
    await sql.query(
      `INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, 'ENG', 'Engineering', now())`,
      [seed.deptId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO cost_centers (id, organization_id, code, name, kind, status, department_id, linked_at)
       VALUES ($1, $2, 'CC-ENG', 'Engineering CC', 'UNIT', 'ACTIVE', $3, now())`,
      [seed.costCenterId, seed.orgId, seed.deptId],
    );
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'E1', 'User One', 'e1@corp.test', 'STAFF'::"EmploymentType", '2025-01-01'::date, now()),
              ($3, $2, 'E2', 'User Two', 'e2@corp.test', 'STAFF'::"EmploymentType", '2025-01-01'::date, now()),
              ($4, $2, 'E3', 'User Three', 'e3@corp.test', 'STAFF'::"EmploymentType", '2025-01-01'::date, now())`,
      [seed.empId, seed.orgId, seed.emp2Id, seed.emp3Id],
    );
    await sql.query(
      `INSERT INTO app_users (id, organization_id, employee_id, login_email, normalized_login_email, status, updated_at)
       VALUES ($1, $2, $3, 'e1@corp.test', 'e1@corp.test', 'ACTIVE', now())`,
      [seed.appUserId, seed.orgId, seed.empId],
    );
    await sql.query(
      `INSERT INTO functional_groups (id, organization_id, name, normalized_name) VALUES ($1, $2, 'Khác', 'khác')`,
      [groupId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO vendors (id, organization_id, name, normalized_name) VALUES ($1, $2, 'Vendor A', 'vendor a')`,
      [vendorId, seed.orgId],
    );
    await sql.query(
      `INSERT INTO applications (id, organization_id, kind, vendor_id, name, normalized_name, functional_group_id, data_sensitivity)
       VALUES ($1, $2, 'SAAS', $3, 'SaaS App', 'saas app', $4, 'LOW')`,
      [saasAppId, seed.orgId, vendorId, groupId],
    );
    await sql.query(
      `INSERT INTO applications (id, organization_id, kind, name, normalized_name, functional_group_id, data_sensitivity)
       VALUES ($1, $2, 'INTERNAL', 'Internal App', 'internal app', $3, 'LOW')`,
      [internalAppId, seed.orgId, groupId],
    );
    await sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level, reference_commitment_months, key_binding)
       VALUES ($1, $6, $7, 'K1 Monthly', 'k1 monthly', 'K1', 'PER_SEAT', 'FULL', 1, NULL),
              ($2, $6, $7, 'K1 Annual', 'k1 annual', 'K1', 'PER_SEAT', 'FULL', 12, NULL),
              ($3, $6, $7, 'K2 Seat', 'k2 seat', 'K2', 'PER_SEAT', 'FULL', NULL, NULL),
              ($4, $6, $7, 'K4 Key', 'k4 key', 'K4', 'PER_SEAT', 'FULL', NULL, 'ACCOUNT'),
              ($5, $6, $8, 'K5 Internal', 'k5 internal', 'K5', NULL, NULL, NULL, NULL)`,
      [
        seed.k1MonthlyPlanId,
        seed.k1AnnualPlanId,
        seed.k2PlanId,
        seed.k4PlanId,
        seed.k5PlanId,
        seed.orgId,
        saasAppId,
        internalAppId,
      ],
    );
    await sql.query(
      `INSERT INTO subscriptions (id, organization_id, plan_id, kind, status, purchased_quantity)
       VALUES ($1, $2, $3, 'TERM', 'DRAFT', 20)`,
      [seed.subId, seed.orgId, seed.k2PlanId],
    );
    return seed;
  }

  async function insertAssignment(
    seed: Seed,
    opts: {
      planId: string;
      subscriptionId?: string | null;
      employeeId?: string;
      account: string;
      validFrom?: string;
      validUntil?: string | null;
      expectedEndDate?: string | null;
      isMachineAccount?: boolean;
      personalCommitmentMonths?: 1 | 12 | null;
      billingAnchorOn?: string | null;
      failedAt?: Date | null;
      cancelledAt?: Date | null;
    },
  ): Promise<string> {
    const id = randomUUID();
    await sql.query(
      `INSERT INTO license_assignments (
        id, organization_id, kind, source, plan_id, subscription_id, employee_id,
        account_identifier, normalized_account_identifier, cost_center_id,
        valid_from, valid_from_basis, valid_until, expected_end_date,
        is_machine_account, machine_account_note, personal_commitment_months, billing_anchor_on,
        failed_at, cancelled_at, created_by_app_user_id
      ) VALUES (
        $1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5,
        $6, lower($6), NULL,
        $7::date, 'RECORDED', $8::date, $9::date,
        $10, $11, $12, $13::date,
        $14, $15, $16
      )`,
      [
        id,
        seed.orgId,
        opts.planId,
        opts.subscriptionId ?? null,
        opts.employeeId ?? seed.empId,
        opts.account,
        opts.validFrom ?? '2026-03-01',
        opts.validUntil ?? null,
        opts.expectedEndDate ?? null,
        opts.isMachineAccount ?? false,
        opts.isMachineAccount ? 'CI bot account' : null,
        opts.personalCommitmentMonths ?? null,
        opts.billingAnchorOn ?? null,
        opts.failedAt ?? null,
        opts.cancelledAt ?? null,
        seed.appUserId,
      ],
    );
    return id;
  }

  it(
    'VD-27, VD-28..VD-30, VD-28e, VD-28f: backfills open long-term records, leaves excluded rows untouched, re-enables triggers, and is idempotent',
    async () => {
      const seed = await setupBeforeMigration();

      // VD-27: K2 AWAITING_EXECUTION, term_months NULL, submitted 2026-10-10, next_year_amount_minor 7_500_000.
      const vd27Id = randomUUID();
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, type, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months, next_year_amount_minor,
          pricing_status, amount_minor, amount_currency, unit_price_minor, billing_cycle, budget_year,
          policy, created_by_app_user_id, submitted_at
        ) VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', $3, $4, $5, $6, 'Need K2', NULL, 7500000, 'PRICED', 3000000, 'VND', 1000000, 'MONTHLY', 2026, '{"version":1}'::jsonb, $7, '2026-10-10T03:00:00Z')`,
        [vd27Id, seed.orgId, seed.k2PlanId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
      );

      // VD-28b: running K2 assignment with expected_end_date NULL, valid_from 2026-03-01.
      const vd28bId = await insertAssignment(seed, {
        planId: seed.k2PlanId,
        subscriptionId: seed.subId,
        account: 'k2-running@corp.test',
      });

      // VD-28 exclusions on assignments: K4, K5, revoked (valid_until set), cancelled_at, failed_at, K1 annual, machine account (VD-28f).
      const k4SeatId = await insertAssignment(seed, { planId: seed.k4PlanId, account: 'k4@corp.test' });
      const k5SeatId = await insertAssignment(seed, { planId: seed.k5PlanId, account: 'k5@corp.test' });
      const revokedSeatId = await insertAssignment(seed, {
        planId: seed.k2PlanId,
        subscriptionId: seed.subId,
        employeeId: seed.emp2Id,
        account: 'revoked@corp.test',
        validUntil: '2026-06-01',
      });
      const cancelledSeatId = await insertAssignment(seed, {
        planId: seed.k2PlanId,
        subscriptionId: seed.subId,
        employeeId: seed.emp2Id,
        account: 'cancelled@corp.test',
        validUntil: '2026-03-01',
        cancelledAt: new Date('2026-05-01T00:00:00Z'),
      });
      const failedSeatId = await insertAssignment(seed, {
        planId: seed.k2PlanId,
        subscriptionId: seed.subId,
        employeeId: seed.emp3Id,
        account: 'failed@corp.test',
        validUntil: '2026-03-01',
        failedAt: new Date('2026-05-02T00:00:00Z'),
      });
      const k1AnnualSeatId = await insertAssignment(seed, {
        planId: seed.k1AnnualPlanId,
        account: 'k1-annual@corp.test',
        personalCommitmentMonths: 12,
        billingAnchorOn: '2026-03-01',
      });
      const vd28fMachineId = await insertAssignment(seed, {
        planId: seed.k2PlanId,
        subscriptionId: seed.subId,
        account: 'machine@corp.test',
        isMachineAccount: true,
      });

      // VD-28 exclusions on requests: COMPLETED, DRAFT, NEW_SOFTWARE (plan_id NULL), request with expected_end_date.
      const completedReqId = randomUUID();
      const draftReqId = randomUUID();
      const proposalReqId = randomUUID();
      const fixedEndReqId = randomUUID();
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, type, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months, expected_end_date,
          pricing_status, amount_minor, amount_currency, unit_price_minor, billing_cycle, budget_year, price_missing_reason,
          policy, created_by_app_user_id, submitted_at
        ) VALUES
          ($1, $5, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $6, $7, $8, $9, 'Done', NULL, NULL, 'PRICED', 1000000, 'VND', 1000000, 'MONTHLY', 2026, NULL, '{"version":1}'::jsonb, $10, '2026-04-01T00:00:00Z'),
          ($2, $5, 'GRANT', 'PAID_IN_CATALOG', 'DRAFT', $6, $7, $8, NULL, 'Draft', NULL, NULL, 'NOT_APPLICABLE', NULL, NULL, NULL, NULL, NULL, NULL, '{"version":1,"draft":{}}'::jsonb, $10, NULL),
          ($3, $5, 'GRANT', 'NEW_SOFTWARE', 'PENDING', NULL, $7, $8, $9, 'New tool', NULL, NULL, 'MISSING', NULL, NULL, NULL, NULL, 2026, 'NO_PRICED_SUBSCRIPTION', '{"version":1}'::jsonb, $10, '2026-05-01T00:00:00Z'),
          ($4, $5, 'GRANT', 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', $6, $7, $8, $9, 'Fixed end', NULL, '2026-11-30'::date, 'PRICED', 1000000, 'VND', 1000000, 'MONTHLY', 2026, NULL, '{"version":1}'::jsonb, $10, '2026-05-01T00:00:00Z')`,
        [
          completedReqId,
          draftReqId,
          proposalReqId,
          fixedEndReqId,
          seed.orgId,
          seed.k2PlanId,
          seed.empId,
          seed.deptId,
          seed.costCenterId,
          seed.appUserId,
        ],
      );

      // VD-28c & VD-28e: open RENEWAL with previous_expected_end_date 2026-11-15, new_expected_end_date NULL.
      const renewalBaseSeatId = await insertAssignment(seed, {
        planId: seed.k2PlanId,
        subscriptionId: seed.subId,
        employeeId: seed.emp2Id,
        account: 'renewal-base@corp.test',
        validFrom: '2026-06-01',
        expectedEndDate: '2026-11-15',
      });
      const vd28cReqId = randomUUID();
      await sql.query('BEGIN');
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, type, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months,
          pricing_status, amount_minor, amount_currency, unit_price_minor, billing_cycle, budget_year,
          policy, created_by_app_user_id, submitted_at
        ) VALUES ($1, $2, 'RENEWAL', 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', $3, $4, $5, $6, 'Renew', NULL, 'PRICED', 2000000, 'VND', 1000000, 'MONTHLY', 2026, '{"version":1}'::jsonb, $7, '2026-11-01T00:00:00Z')`,
        [vd28cReqId, seed.orgId, seed.k2PlanId, seed.emp2Id, seed.deptId, seed.costCenterId, seed.appUserId],
      );
      await sql.query(
        `INSERT INTO access_request_renewals (request_id, assignment_id, previous_expected_end_date, new_expected_end_date, consecutive_months)
         VALUES ($1, $2, '2026-11-15'::date, NULL, 6)`,
        [vd28cReqId, renewalBaseSeatId],
      );
      await sql.query('COMMIT');

      // VD-28d + VD-28 completed group line: open GROUP_GRANT with unheld 2027 amount (3_000_000) + held 2026 amount + COMPLETED line.
      const vd28dReqId = randomUUID();
      const stepId = randomUUID();
      await sql.query('BEGIN');
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, type, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months,
          pricing_status, amount_minor, amount_currency, unit_price_minor, billing_cycle, budget_year,
          policy, created_by_app_user_id, submitted_at
        ) VALUES ($1, $2, 'GROUP_GRANT', 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', $3, $4, $5, $6, 'Group', NULL, 'PRICED', 3000000, 'VND', 1000000, 'MONTHLY', 2026, '{"version":1}'::jsonb, $7, '2026-10-10T03:00:00Z')`,
        [vd28dReqId, seed.orgId, seed.k2PlanId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
      );
      await sql.query(
        `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1), ($1, $3, 2)`,
        [vd28dReqId, seed.empId, seed.emp2Id],
      );
      await sql.query(
        `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, sla_working_days, assigned_at, decided_at)
         VALUES ($1, $2, 'NEED', 1, 'APPROVED', $3, 5, 2, now(), now())`,
        [stepId, vd28dReqId, seed.empId],
      );
      await sql.query(
        `INSERT INTO access_request_lines (request_id, employee_id, state, need_step_id)
         VALUES ($1, $2, 'NEED_CONFIRMED', $4), ($1, $3, 'NEED_CONFIRMED', $4)`,
        [vd28dReqId, seed.empId, seed.emp2Id, stepId],
      );
      await sql.query(`UPDATE access_request_lines SET state = 'APPROVED' WHERE request_id = $1`, [vd28dReqId]);
      await sql.query(
        `UPDATE access_request_lines SET state = 'EXECUTING' WHERE request_id = $1 AND employee_id = $2`,
        [vd28dReqId, seed.emp2Id],
      );
      await sql.query(
        `UPDATE access_request_lines SET state = 'COMPLETED', ended_at = now() WHERE request_id = $1 AND employee_id = $2`,
        [vd28dReqId, seed.emp2Id],
      );
      await sql.query('COMMIT');
      await sql.query(
        `INSERT INTO access_request_line_amounts (request_id, employee_id, budget_year, amount_minor, currency, held)
         VALUES ($1, $2, 2026, 3000000, 'VND', true), ($1, $2, 2027, 3000000, 'VND', false)`,
        [vd28dReqId, seed.empId],
      );

      // Run migration!
      const applied = await deployMigrations(database, { through: MIGRATION });
      expect(applied.code).toBe(0);

      // Assert VD-27.
      const vd27 = (
        await sql.query<{
          term_until_year_end: boolean;
          term_months: number | null;
          next_year_amount_minor: string | null;
        }>(`SELECT term_until_year_end, term_months, next_year_amount_minor::text FROM access_requests WHERE id = $1`, [
          vd27Id,
        ])
      ).rows[0];
      expect(vd27).toEqual({ term_until_year_end: true, term_months: 3, next_year_amount_minor: '0' });

      // Assert VD-28b and VD-28 / VD-28f assignments.
      const seatEnds = new Map(
        (
          await sql.query<{ id: string; expected_end_date: string | null }>(
            `SELECT id, expected_end_date::text FROM license_assignments WHERE id = ANY($1::uuid[])`,
            [
              [
                vd28bId,
                k4SeatId,
                k5SeatId,
                revokedSeatId,
                cancelledSeatId,
                failedSeatId,
                k1AnnualSeatId,
                vd28fMachineId,
              ],
            ],
          )
        ).rows.map((r) => [r.id, r.expected_end_date]),
      );
      expect(seatEnds.get(vd28bId)).toBe('2026-12-31');
      for (const untouched of [
        k4SeatId,
        k5SeatId,
        revokedSeatId,
        cancelledSeatId,
        failedSeatId,
        k1AnnualSeatId,
        vd28fMachineId,
      ]) {
        expect(seatEnds.get(untouched)).toBeNull();
      }

      // Assert VD-28 excluded requests untouched.
      const excludedReqs = new Map(
        (
          await sql.query<{ id: string; term_until_year_end: boolean; term_months: number | null }>(
            `SELECT id, term_until_year_end, term_months FROM access_requests WHERE id = ANY($1::uuid[])`,
            [[completedReqId, draftReqId, proposalReqId, fixedEndReqId]],
          )
        ).rows.map((r) => [r.id, r]),
      );
      for (const id of [completedReqId, draftReqId, proposalReqId, fixedEndReqId]) {
        expect(excludedReqs.get(id)).toEqual({ id, term_until_year_end: false, term_months: null });
      }

      // Assert VD-28c & VD-28e (trigger re-enabled -> UPDATE raises 55000).
      const vd28cReq = (
        await sql.query<{ term_until_year_end: boolean; term_months: number | null }>(
          `SELECT term_until_year_end, term_months FROM access_requests WHERE id = $1`,
          [vd28cReqId],
        )
      ).rows[0];
      const vd28cRen = (
        await sql.query<{ new_expected_end_date: string | null }>(
          `SELECT new_expected_end_date::text FROM access_request_renewals WHERE request_id = $1`,
          [vd28cReqId],
        )
      ).rows[0];
      expect(vd28cReq).toEqual({ term_until_year_end: true, term_months: 2 });
      expect(vd28cRen.new_expected_end_date).toBe('2026-12-31');
      expect(
        await sqlState(
          `UPDATE access_request_renewals SET new_expected_end_date = '2027-01-31' WHERE request_id = $1`,
          [vd28cReqId],
        ),
      ).toBe('55000');

      // Assert VD-28d (2027 unheld deleted, 2026 kept, trigger re-enabled -> UPDATE raises 55000).
      const lineAmounts = (
        await sql.query<{ budget_year: number; held: boolean }>(
          `SELECT budget_year, held FROM access_request_line_amounts WHERE request_id = $1 ORDER BY budget_year`,
          [vd28dReqId],
        )
      ).rows;
      expect(lineAmounts).toEqual([{ budget_year: 2026, held: true }]);
      expect(
        await sqlState(
          `UPDATE access_request_line_amounts SET amount_minor = 1 WHERE request_id = $1 AND budget_year = 2026`,
          [vd28dReqId],
        ),
      ).toBe('55000');

      // Assert VD-30: 2027 carry-over inputs for VD-27, VD-28b, VD-28d are all cleared / excluded on 2027-01-01.
      expect(
        seatCountsOn(
          {
            expectedEndDate: seatEnds.get(vd28bId) ?? null,
            validUntil: null,
            departmentId: seed.deptId,
            termLimited: true,
            savedMinor: null,
            approvalPrice: null,
          },
          '2027-01-01',
        ),
      ).toBe(false);

      // Assert VD-29: create a new request with flag=true and next_year_amount_minor=300000, re-run migration SQL -> untouched.
      const newReqId = randomUUID();
      await sql.query(
        `INSERT INTO access_requests (
          id, organization_id, type, branch, state, plan_id, requester_employee_id,
          department_id, cost_center_id, business_reason, term_months, term_until_year_end, next_year_amount_minor,
          pricing_status, amount_minor, amount_currency, unit_price_minor, billing_cycle, budget_year,
          policy, created_by_app_user_id, submitted_at
        ) VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'AWAITING_EXECUTION', $3, $4, $5, $6, 'New after mig', 2, true, 300000, 'PRICED', 2000000, 'VND', 1000000, 'MONTHLY', 2026, '{"version":1}'::jsonb, $7, '2026-11-15T00:00:00Z')`,
        [newReqId, seed.orgId, seed.k2PlanId, seed.empId, seed.deptId, seed.costCenterId, seed.appUserId],
      );
      const migrationSql = readFileSync(MIGRATION_SQL_PATH, 'utf8');
      await sql.query('BEGIN');
      await sql.query(migrationSql);
      await sql.query('COMMIT');

      const afterRerun = (
        await sql.query<{ term_until_year_end: boolean; term_months: number; next_year_amount_minor: string }>(
          `SELECT term_until_year_end, term_months, next_year_amount_minor::text FROM access_requests WHERE id = $1`,
          [newReqId],
        )
      ).rows[0];
      expect(afterRerun).toEqual({ term_until_year_end: true, term_months: 2, next_year_amount_minor: '300000' });
    },
    DEPLOY_TIMEOUT_MS,
  );
});
