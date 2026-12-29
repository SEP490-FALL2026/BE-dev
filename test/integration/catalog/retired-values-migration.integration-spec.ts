import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { SubscriptionPriceService } from '../../../src/modules/catalog/subscription/price/subscription-price.service';
import { insertOpeningLot } from '../../support/builders/catalog.builder';
import { stopCliProcesses } from '../../support/cli-process';
import { dropDisposableDatabase, provisionDisposableDatabase } from '../../support/disposable-database';
import {
  DEPLOY_TIMEOUT_MS,
  deployMigrations,
  migrationBefore,
  migrationEndingWith,
} from '../../support/migration-history';
import { RenewalHarness } from '../../support/renewal-harness';
import { lineWorld } from '../../support/w3-lines-world';

const migration = migrationEndingWith('_d6_drop_retired_enum_values');
const retired = [
  ['plans.provisioning_type', 'K3'],
  ['subscriptions.kind', 'PERPETUAL'],
  ['subscriptions.billing_cycle', 'QUARTERLY'],
  ['access_requests.billing_cycle', 'QUARTERLY'],
  ['subscription_renewals.state', 'STALE'],
] as const;

async function beforeMigration() {
  const database = await provisionDisposableDatabase();
  const sql = new Client({ connectionString: database.url });
  try {
    const deployed = await deployMigrations(database, { through: migrationBefore(migration) });
    if (deployed.code !== 0) throw new Error(deployed.stdout + deployed.stderr);
    await sql.connect();
    return { database, sql, world: await lineWorld(sql) };
  } catch (error) {
    await sql.end();
    await dropDisposableDatabase(database);
    throw error;
  }
}

async function storeRetiredValue(
  context: Awaited<ReturnType<typeof beforeMigration>>,
  field: (typeof retired)[number][0],
) {
  const { sql, world } = context;
  const { vendorId, workspaceId } = await world.vendor('Migration vendor');
  if (field === 'plans.provisioning_type') {
    await world.plan(vendorId, 'Retired plan', 'K3');
    return;
  }
  if (field === 'subscriptions.kind') {
    await world.perpetual(await world.plan(vendorId, 'Keys', 'K4', 'ACCOUNT'));
    return;
  }

  const plan = await world.plan(vendorId, 'Team', 'K2');
  if (field === 'access_requests.billing_cycle') {
    const department = randomUUID();
    await sql.query(
      `INSERT INTO departments (id, organization_id, code, name, updated_at) VALUES ($1, $2, 'ENG', 'Engineering', now())`,
      [department, world.organizationId],
    );
    await sql.query(
      `INSERT INTO access_requests (id, organization_id, branch, state, plan_id, requester_employee_id, department_id,
         business_reason, term_months, policy, created_by_app_user_id, billing_cycle, submitted_at)
       VALUES (gen_random_uuid(), $1, 'PAID_IN_CATALOG', 'DRAFT', $2, $3, $4, 'Migration test', 6, '{}'::jsonb,
         gen_random_uuid(), 'QUARTERLY', NULL)`,
      [world.organizationId, plan, world.khoa, department],
    );
    return;
  }

  const subscription = await world.period(plan, workspaceId);
  if (field === 'subscriptions.billing_cycle') {
    await sql.query(`UPDATE subscriptions SET billing_cycle = 'QUARTERLY' WHERE id = $1`, [subscription]);
    return;
  }
  await sql.query(
    `INSERT INTO subscription_renewals (id, organization_id, subscription_id, notice_basis, notice_base_date,
        state, proposed_choice, proposed_by_employee_id, proposed_by_app_user_id, updated_at)
     VALUES (gen_random_uuid(), $1, $2, 'BY_PAYMENT_DATE', '2026-12-20', 'STALE', 'CANCEL', $3, gen_random_uuid(), now())`,
    [world.organizationId, subscription, world.khoa],
  );
}

async function enumLabels(sql: Client) {
  return (
    await sql.query<{ typname: string; labels: string[] }>(`
    SELECT typname, array_agg(enumlabel::text ORDER BY enumsortorder) AS labels
      FROM pg_enum JOIN pg_type ON pg_type.oid = enumtypid
     WHERE typname IN ('ProvisioningType', 'SubscriptionKind', 'BillingCycle', 'RenewalState')
     GROUP BY typname ORDER BY typname`)
  ).rows;
}

async function writeThroughOpenConnection(context: Awaited<ReturnType<typeof beforeMigration>>, label: string) {
  const { sql, world } = context;
  const { vendorId, workspaceId } = await world.vendor(label);
  const shared = await world.plan(vendorId, `${label} Shared`, 'K2');
  const starting = await world.period(shared, workspaceId, { startDate: '2026-09-01', endDate: '2027-09-01' });
  await world.line(starting, workspaceId, shared);
  await world.seat(starting, shared, await world.person(label), '2026-09-02');
  const keys = await world.plan(vendorId, `${label} Keys`, 'K4', 'ACCOUNT');
  await sql.query(
    `
    INSERT INTO license_lots (id, organization_id, plan_id, purchased_on, license_count, unit_price_minor, purpose, updated_at)
    VALUES (gen_random_uuid(), $1, $2, '2026-09-01', 2, 2000000, 'OPENING', now())`,
    [world.organizationId, keys],
  );
  await world.period(shared, workspaceId, { renewedFromId: starting, startDate: '2027-09-01', endDate: '2028-09-01' });

  return starting;
}

describe('D6 E2 retires four enum values on PostgreSQL', () => {
  afterAll(stopCliProcesses);

  it.each(retired)(
    'VD-E2: reports %s = %s before DDL and keeps the enum labels',
    async (field, value) => {
      const context = await beforeMigration();
      try {
        await storeRetiredValue(context, field);
        const oldLabels = await enumLabels(context.sql);
        const result = await deployMigrations(context.database, { through: migration });
        expect(result.code).not.toBe(0);
        const response = result.stdout + result.stderr;
        expect(response).toContain('P0001');
        expect(response).toContain(`${field} = ${value}: 1 dòng`);
        expect(await enumLabels(context.sql)).toEqual(oldLabels);
        const [table, column] = field.split('.');
        const { rows } = await context.sql.query<{ count: number }>(
          `SELECT count(*)::int AS count FROM ${table} WHERE ${column}::text = $1`,
          [value],
        );
        expect(rows).toEqual([{ count: 1 }]);
      } finally {
        await context.sql.end();
        await dropDisposableDatabase(context.database);
      }
    },
    DEPLOY_TIMEOUT_MS,
  );

  it(
    'VD-E2d: keeps the connection that already wrote assignments, lines, lots and a renewal chain usable',
    async () => {
      const context = await beforeMigration();
      try {
        await writeThroughOpenConnection(context, 'Before');
        const result = await deployMigrations(context.database, { through: migration });
        if (result.code !== 0) throw new Error(result.stdout + result.stderr);
        await writeThroughOpenConnection(context, 'After');
      } finally {
        await context.sql.end();
        await dropDisposableDatabase(context.database);
      }
    },
    DEPLOY_TIMEOUT_MS,
  );

  it(
    'VD-E2c: preserves active subscription completeness and rejects OTHER for subscriptions',
    async () => {
      const context = await beforeMigration();
      const { database, sql, world } = context;
      try {
        const { vendorId, workspaceId } = await world.vendor('Term vendor');
        const plan = await world.plan(vendorId, 'Team', 'K2');
        const term = await world.period(plan, workspaceId);
        const result = await deployMigrations(database, { through: migration });
        if (result.code !== 0) throw new Error(result.stdout + result.stderr);
        await expect(
          sql.query('UPDATE subscriptions SET billing_cycle = NULL WHERE id = $1', [term]),
        ).rejects.toMatchObject({
          code: '23514',
          constraint: 'subscriptions_active_complete',
        });
        await expect(
          sql.query(`UPDATE subscriptions SET billing_cycle = 'OTHER' WHERE id = $1`, [term]),
        ).rejects.toMatchObject({
          code: '23514',
          constraint: 'subscriptions_billing_cycle_not_other',
        });
      } finally {
        await sql.end();
        await dropDisposableDatabase(database);
      }
    },
    DEPLOY_TIMEOUT_MS,
  );

  describe('the migrated schema through the application', () => {
    const h = new RenewalHarness();

    beforeAll(async () => {
      await h.start();
      await h.withApprover();
    }, DEPLOY_TIMEOUT_MS);

    afterAll(async () => h.stop());

    it('VD-E2b: removes the values and their dependencies, then records a renewal', async () => {
      expect(await enumLabels(h.ctx.sql)).toEqual([
        { typname: 'BillingCycle', labels: ['MONTHLY', 'ANNUAL', 'OTHER'] },
        { typname: 'ProvisioningType', labels: ['K1', 'K2', 'K4', 'K5'] },
        { typname: 'RenewalState', labels: ['PROPOSED', 'DECIDED', 'OUTCOME_RECORDED'] },
        { typname: 'SubscriptionKind', labels: ['TERM'] },
      ]);
      const { rows } = await h.ctx.sql.query<{ name: string }>(`
        WITH objects AS (
          SELECT proname AS name, pg_get_functiondef(p.oid) AS definition FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.prokind = 'f'
          UNION ALL
          SELECT conname, pg_get_constraintdef(c.oid) FROM pg_constraint c
            JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public'
          UNION ALL
          SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'
          UNION ALL
          SELECT tgname, pg_get_triggerdef(t.oid) FROM pg_trigger t
            JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND NOT t.tgisinternal
        )
        SELECT name FROM objects
         WHERE strpos(definition, 'K3') + strpos(definition, 'PERPETUAL') +
               strpos(definition, 'QUARTERLY') + strpos(definition, 'STALE') > 0
         ORDER BY name`);
      expect(rows.map(({ name }) => name)).toEqual([
        'ai_invocations_final_state_finished_at_check',
        'spend_batch_items_stop_check',
      ]);

      const unit = await h.unit(1);
      const { subscriptionId } = await h.termWithSeats(unit, 20, {
        quantity: 1,
        startDate: h.inDays(-300),
        endDate: h.inDays(64),
      });
      const { id } = await h.recordedRenewal({
        subscriptionId,
        choice: 'RENEW',
        proposedQuantity: 1,
        outcome: 'AS_DECIDED',
        nextPeriod: {
          purchasedQuantity: 1,
          unitPrice: { amount: '1000000', currency: 'VND' },
          billingCycle: 'ANNUAL',
          startDate: h.inDays(65),
          endDate: h.inDays(429),
          noticeDeadline: h.inDays(400),
          autoRenew: true,
          allowsMidTermReduction: false,
        },
      });
      expect(await h.caseRow(id)).toMatchObject({ state: 'OUTCOME_RECORDED', outcome: 'AS_DECIDED' });
    });

    it('VD-E3: prices a K4 opening lot as one payment and lists the plan as priced', async () => {
      const planId = await h.plan('K4', 'PER_SEAT');
      await insertOpeningLot(h.ctx, {
        planId,
        responsibleEmployeeId: h.it1.employeeId,
        purchasedOn: h.inDays(-30),
        quantity: 2,
        unitPriceMinor: 2_000_000n,
      });
      const prices = h.ctx.app.get(SubscriptionPriceService);
      expect(await prices.priceOfPlan(planId)).toMatchObject({
        kind: 'ONE_TIME',
        unitPrice: { amountMinor: 2_000_000n, currency: 'VND' },
      });

      const unit = await h.unit(1);
      const listing = await request(h.server())
        .get('/api/v1/requestable-plans?pageSize=100')
        .set(h.as(unit.members[0].account))
        .expect(200);
      expect(h.dataOf<{ items: { id: string; price: { status: string } }[] }>(listing).items).toContainEqual(
        expect.objectContaining({ id: planId, price: { status: 'PRICED', missingReason: null } }),
      );
    });

    it('VD-E3b: treats the term price of a K4 plan without a line or lot as one payment', async () => {
      const world = await lineWorld(h.ctx.sql);
      const { vendorId } = await world.vendor('Legacy monthly K4 vendor');
      const planId = await world.plan(vendorId, 'Legacy monthly K4', 'K4', 'ACCOUNT');
      await world.period(planId, null);
      const prices = h.ctx.app.get(SubscriptionPriceService);
      expect(await prices.subscriptionPriceOfPlan(planId)).toMatchObject({ kind: 'ONE_TIME' });
      expect((await prices.pricedCyclesOfPlans([planId])).get(planId)).toBe('ONE_TIME');
    });
  });
});
