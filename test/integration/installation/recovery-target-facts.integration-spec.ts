import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { Client } from 'pg';
import request from 'supertest';
import { PrismaClient } from '../../../src/generated/prisma/client';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { MigrationPreflightRepo } from '../../../src/modules/installation/migration-preflight/migration-preflight.repo';
import {
  DATA_REPRESENTATIONS,
  judgeRecoveryTarget,
} from '../../../src/modules/installation/public/recovery-target.policy';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import {
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';
import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { DEPLOY_TIMEOUT_MS, deployMigrations } from '../../support/migration-history';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();

/**
 * `qd93-remove-fallback-substitute-approvers`, Task 1 (M5, spec › Migration): the two rows of `--recovery-target` that this release
 * adds count what a runtime before it cannot read — a request or a line closed for the spending approver with nobody who closed it, and a
 * step that waits as `NO_DEPARTMENT_HEAD` or `SPENDING_APPROVER_IS_PARTY` — on the database as migrated, not on a mock of it.
 */
describe('ops:preflight --recovery-target counts the rows of QĐ-93 (integration, PostgreSQL)', () => {
  let department: Department;
  let person: Person;
  let planId: string;
  const repo = new MigrationPreflightRepo();

  const facts = () => h.ctx.app.get(TransactionRunner).run((tx) => repo.recoveryTargetFacts(tx));

  const insertRequest = async (over: Record<string, string | null>): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests
         (id, organization_id, branch, state, plan_id, requester_employee_id, department_id, cost_center_id, business_reason,
          term_months, policy, created_by_app_user_id, cancelled_at, cancel_cause, cancelled_by_employee_id)
       VALUES ($1, $2, 'INTERNAL_FREE', $3::"AccessRequestState", $4, $5, $6, $7, 'Design', 6, '{"version":1}'::jsonb, $8,
               $9::timestamptz, $10::"AccessRequestCancelCause", $11)`,
      [
        id,
        h.seed.organizationId,
        over.state ?? 'PENDING',
        planId,
        person.employeeId,
        department.id,
        department.unitId,
        randomUUID(),
        over.cancelledAt ?? null,
        over.cause ?? null,
        over.closer ?? null,
      ],
    );

    return id;
  };

  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-RTF');
    person = await h.staff(department, 'RTF-E1');
    planId = await h.plan('K5');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('counts a request closed for the spending approver, and a step that waits for a head, and nothing else', async () => {
    const before = await facts();
    expect(before.rows['access-request-cancel-spending-approver-party']).toBe(0);
    expect(before.rows['access-request-step-qd93-waiting-reason']).toBe(0);

    // A request closed for another cause is not this representation, and neither is a step waiting for another reason.
    await insertRequest({
      state: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
      cause: 'BENEFICIARY_LEFT',
      closer: person.employeeId,
    });
    const waiting = await insertRequest({});
    await h.ctx.sql.query(
      `INSERT INTO access_request_steps (id, kind, request_id, sequence, state, routing_row, waiting_reason, sla_working_days)
       VALUES (gen_random_uuid(), 'NEED', $1, 1, 'WAITING', 8, 'NO_SPENDING_APPROVER', 2)`,
      [waiting],
    );
    expect((await facts()).rows['access-request-step-qd93-waiting-reason']).toBe(0);

    await insertRequest({
      state: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
      cause: 'SPENDING_APPROVER_PARTY',
    });
    const headless = await insertRequest({});
    await h.ctx.sql.query(
      `INSERT INTO access_request_steps (id, kind, request_id, sequence, state, routing_row, waiting_reason, sla_working_days)
       VALUES (gen_random_uuid(), 'NEED', $1, 1, 'WAITING', 4, 'NO_DEPARTMENT_HEAD', 2)`,
      [headless],
    );

    const after = await facts();
    expect(after.migrated).toBe(true);
    expect(after.rows['access-request-cancel-spending-approver-party']).toBe(1);
    expect(after.rows['access-request-step-qd93-waiting-reason']).toBe(1);
    expect(after.rows['license-assignment-in-place-switch']).toBe(0);
  });

  it('VD-36 counts license_assignments with switch_source_assignment_id and returns 0 when the column is absent', async () => {
    const before = await facts();
    expect(before.rows['license-assignment-in-place-switch']).toBe(0);

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('RtfSwitchApp'),
      kind: 'SAAS',
      vendorName: h.unique('RtfSwitchVendor'),
      dataSensitivity: 'LOW',
      communication: { kind: 'NO_COMMUNICATION' },
    });
    const k2PlanId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('RtfCollab'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const line2PlanId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('RtfFull'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const subRes = await request(h.server())
      .post('/api/v1/subscriptions')
      .set(h.as(h.it1))
      .send({
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 1,
        startDate: '2026-01-05',
        lines: [
          { planId: k2PlanId, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 4 },
          { planId: line2PlanId, monthlyUnitPrice: { amount: '620000', currency: 'VND' }, quantity: 4 },
        ],
      })
      .expect(201);
    const subId = h.dataOf<{ id: string }>(subRes).id;
    const sourceId = randomUUID();
    const targetId = randomUUID();
    const actorId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
       VALUES
         ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'e@corp.example', 'e@corp.example', '2026-12-01', 'ACTUAL', '2026-12-01', $6)`,
      [sourceId, h.seed.organizationId, k2PlanId, subId, person.employeeId, actorId],
    );
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, switch_source_assignment_id, created_by_app_user_id)
       VALUES
         ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, 'e@corp.example', 'e@corp.example', '2026-12-17', 'ACTUAL', $6, $7)`,
      [targetId, h.seed.organizationId, line2PlanId, subId, person.employeeId, sourceId, actorId],
    );

    const withRow = await facts();
    expect(withRow.rows['license-assignment-in-place-switch']).toBe(1);

    // Simulate a schema before the migration added switch_source_assignment_id (using a rolled-back savepoint).
    await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      await tx.$executeRawUnsafe('SAVEPOINT before_drop_col');
      await tx.$executeRawUnsafe('ALTER TABLE "license_assignments" DROP COLUMN "switch_source_assignment_id" CASCADE');
      const withoutCol = await repo.recoveryTargetFacts(tx);
      expect(withoutCol.rows['license-assignment-in-place-switch']).toBe(0);
      await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT before_drop_col');
    });
  });
});

describe('emergency seat recovery data', () => {
  const repo = new MigrationPreflightRepo();

  async function inspect(
    migrated: boolean,
    verify: (sql: Client, facts: () => ReturnType<typeof repo.recoveryTargetFacts>) => Promise<void>,
  ) {
    const database = await provisionDisposableDatabase();
    const sql = new Client({ connectionString: database.url });
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: database.url }) });
    try {
      if (migrated) await migrateDisposableDatabase(database);
      else {
        const result = await deployMigrations(database, { through: '20261231010600_licensing_in_place_plan_switch' });
        if (result.code !== 0) throw new Error(result.stdout);
      }
      await sql.connect();
      await verify(sql, () => prisma.$transaction((tx) => repo.recoveryTargetFacts(tx)));
    } finally {
      await prisma.$disconnect();
      await sql.end();
      await dropDisposableDatabase(database);
    }
  }

  it(
    'VD-22b(a,c) returns zero before the table and enum value exist',
    async () => {
      await inspect(false, async (_sql, facts) => {
        const { rows } = await facts();
        expect(rows['workspace-emergency-seat']).toBe(0);
        expect(rows['offboarding-role-flag-emergency-account-holder']).toBe(0);
      });
    },
    DEPLOY_TIMEOUT_MS,
  );

  it(
    'VD-22b(a) detects an emergency seat interval and compares the image label',
    async () => {
      await inspect(true, async (sql, facts) => {
        const representation = 'workspace-emergency-seat';
        const latest = Object.keys(DATA_REPRESENTATIONS);
        const prior = latest.filter((read) => read !== representation);
        expect((await facts()).rows[representation]).toBe(0);
        await insertEmergencySeat(sql, await emergencySeatFixture(sql));
        const populated = await facts();
        expect(populated.rows[representation]).toBe(1);
        expect(judgeRecoveryTarget(populated, prior).status).toBe('INCOMPATIBLE');
        expect(judgeRecoveryTarget(populated, latest).status).toBe('COMPATIBLE');
      });
    },
    DEPLOY_TIMEOUT_MS,
  );

  it(
    'VD-22b(b) detects the offboarding flag independently of emergency seat intervals',
    async () => {
      await inspect(true, async (sql, facts) => {
        const representation = 'offboarding-role-flag-emergency-account-holder';
        const { world } = await emergencySeatFixture(sql);
        await sql.query(
          `INSERT INTO offboarding_cases (
           id, organization_id, employee_id, state, access_block_mode, prior_work_state,
           last_working_day, departure_effective_on, handover_due_on, revocation_due_on,
           grounds_reference, recorded_by_app_user_id, role_flags
         ) VALUES (gen_random_uuid(), $1, $2, 'HANDING_OVER', 'WITH_LAST_DAY', 'WORKING',
           '2027-01-18', '2027-01-19', '2027-01-18', '2027-01-19', 'VD-22b', $3,
           ARRAY['EMERGENCY_ACCOUNT_HOLDER'::"OffboardingRoleFlag"])`,
          [world.organizationId, world.nam, randomUUID()],
        );
        const populated = await facts();
        const latest = Object.keys(DATA_REPRESENTATIONS);
        expect(populated.rows['workspace-emergency-seat']).toBe(0);
        expect(populated.rows[representation]).toBe(1);
        expect(
          judgeRecoveryTarget(
            populated,
            latest.filter((read) => read !== representation),
          ).status,
        ).toBe('INCOMPATIBLE');
        expect(judgeRecoveryTarget(populated, latest).status).toBe('COMPATIBLE');
      });
    },
    DEPLOY_TIMEOUT_MS,
  );
});
