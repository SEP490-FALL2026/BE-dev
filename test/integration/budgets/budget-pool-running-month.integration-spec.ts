import { randomUUID } from 'node:crypto';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetFactsRepo } from '../../../src/modules/budgets/budget/budget-facts.repo';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { adjustmentCalls } from '../../support/adjustment-calls';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

describe('running-month shared-pool transfer allowance (PostgreSQL)', () => {
  const h = new InvoiceHarness();
  const adjustments = adjustmentCalls(h);
  let receiverId: string;
  let augustLotSeeded = false;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    receiverId = (await h.departmentWithHead('F12-RECEIVER')).department.unitId;
    await h.lockedCycle(h.year);
    await prepare('11', '30', 3, 'NOVEMBER');
    await prepare('10', '31', 0, 'OCTOBER');
  }, 300_000);
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(() => h.stop());

  async function prepare(month: string, day: string, holders: number, tag: string) {
    const start = `${h.year}-${month}-01`;
    const department = (await h.departmentWithHead(`F12-${tag}`)).department;
    const id = await h.subscription(5, 'K2', {
      monthlyPrice: '300000',
      startDate: start,
      endDate: `${h.year}-${month}-${day}`,
    });
    const plan = await h.planOf(id);
    const runner = h.ctx.app.get(TransactionRunner);
    const organization = h.ctx.app.get(OrganizationApi);
    for (let index = 0; index < holders; index++) {
      const code = `F12-${tag}-${index}`;
      const member = await runner.run((tx) =>
        organization.createEmployeeWithPlacement(tx, {
          organizationId: h.seed.organizationId,
          employeeCode: code,
          fullName: code,
          employmentType: 'STAFF',
          hireDate: start,
          memberSince: start,
          departmentId: department.id,
          jobTitle: null,
        }),
      );
      const assignmentId = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id,
           employee_id, account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
           created_by_app_user_id, granted_on)
         VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7, 'ACTUAL', $8, $7)`,
        [
          assignmentId,
          h.seed.organizationId,
          plan,
          id,
          member.id,
          `${assignmentId}@example.test`,
          start,
          h.it1.appUserId,
        ],
      );
    }
  }

  async function reserveAfterSpending(remaining: bigint) {
    const delta = await h.ctx.app.get(BudgetFactsRepo).sharedPoolDeltaOfYear(h.seed.organizationId, h.year);
    await h.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = $2 WHERE year = $1', [
      h.year,
      remaining - delta,
    ]);
  }

  function transfer(amount: number, reason: string) {
    return { year: h.year, kind: 'FROM_SHARED_POOL', toCostCenterId: receiverId, amount: h.money(amount), reason };
  }

  it('VD-F12b denies one dong over the balance on the first day of the month', async () => {
    pretendBusinessToday(h.ctx.app, `${h.year}-11-01`);
    await reserveAfterSpending(1_000_000n);
    const refused = await adjustments.challenge(transfer(400_001, 'November over the limit'));
    expect(refused.status).toBe(422);
    expect(adjustments.code(refused)).toBe('BUDGET_ADJUSTMENT.OVER_POOL_REMAINING');
    expect(adjustments.details(refused)).toMatchObject({
      poolRemaining: '400000',
      poolSpent: '0',
      runningMonthEstimate: '600000',
    });
  });

  it('VD-F12b permits the exact balance on the first day of the month', async () => {
    pretendBusinessToday(h.ctx.app, `${h.year}-11-01`);
    await reserveAfterSpending(1_000_000n);
    const coded = await adjustments.coded(transfer(400_000, 'November at the limit'));
    await adjustments.confirm(coded).expect(201);
  });

  it('VD-F12 rechecks spending when Finance confirms the transfer on the last day', async () => {
    pretendBusinessToday(h.ctx.app, `${h.year}-11-30`);
    await reserveAfterSpending(2_000_000n);
    const confirmed = await adjustments.coded(transfer(500_000, 'November confirmation'));
    await reserveAfterSpending(1_000_000n);
    const refused = await adjustments.confirm(confirmed);
    expect(refused.status).toBe(422);
    expect(adjustments.code(refused)).toBe('BUDGET_ADJUSTMENT.OVER_POOL_REMAINING');
    expect(adjustments.details(refused)).toMatchObject({
      poolRemaining: '400000',
      poolSpent: '0',
      runningMonthEstimate: '600000',
    });
  });

  it('VD-F12d counts subscriptions with seats bought and no holders', async () => {
    pretendBusinessToday(h.ctx.app, `${h.year}-10-01`);
    await reserveAfterSpending(1_500_000n);
    const refused = await adjustments.challenge(transfer(1, 'Empty October subscription'));
    expect(refused.status).toBe(422);
    expect(adjustments.details(refused)).toMatchObject({
      poolRemaining: '0',
      poolSpent: '0',
      runningMonthEstimate: '1500000',
    });
  });

  async function ensureAugustDeviceLot() {
    if (augustLotSeeded) return;
    const tag = `S14-${randomUUID().slice(0, 8)}`;
    const lower = tag.toLowerCase();
    const { rows: vendors } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO vendors (id, organization_id, name, normalized_name) VALUES (gen_random_uuid(), $1, $2, $3) RETURNING id`,
      [h.seed.organizationId, tag, lower],
    );
    const vendorId = vendors[0].id;
    const { rows: workspaces } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name) VALUES (gen_random_uuid(), $1, $2, $3, $4) RETURNING id`,
      [h.seed.organizationId, vendorId, `${tag}-ws`, `${lower}-ws`],
    );
    const { rows: apps } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO applications (id, organization_id, vendor_id, name, normalized_name, kind, catalog_status)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'LICENSED', 'APPROVED') RETURNING id`,
      [h.seed.organizationId, vendorId, `${tag}-app`, `${lower}-app`],
    );
    const { rows: plans } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, key_binding, control_level)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'K4', 'PER_SEAT', 'DEVICE_KEY', 'FULL') RETURNING id`,
      [h.seed.organizationId, apps[0].id, `${tag}-plan`, `${lower}-plan`],
    );
    const lotId = randomUUID();
    const purchaseInvoiceId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_lots (id, organization_id, plan_id, workspace_id, purchased_on, license_count, unit_price_minor, purpose, request_id, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, $4, $5, 8, 6250000, 'STOCK', NULL, $6, now())`,
      [lotId, h.seed.organizationId, plans[0].id, workspaces[0].id, `${h.year}-07-28`, h.it1.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoices (id, organization_id, link_kind, license_lot_id, vendor_id, number, issued_on, service_month, label,
         quantity, unit_price_original_minor, unit_price_original_currency, net_minor, deductible_tax_minor, non_deductible_tax_minor,
         match_result, payment_source, flags, state, submitted_by_employee_id, submitted_at)
       VALUES ($1, $2, 'LICENSE_LOT', $3, $4, $5, $6, $7, 'NEW_PURCHASE', 8, 6250000, $8, 50000000, 0, 0, 'MATCHED', 'COMPANY_CARD', ARRAY[]::text[], 'SUBMITTED', $9, now())`,
      [
        purchaseInvoiceId,
        h.seed.organizationId,
        lotId,
        vendorId,
        `${tag}-INV`,
        `${h.year}-07-28`,
        `${h.year}-07-01`,
        h.reporting,
        h.it1.employeeId,
      ],
    );
    await h.recordPurchase(vendorId, {
      purchaseInvoiceId,
      licenseLotId: lotId,
      allocationMonth: `${h.year}-08-01`,
      lotBeneficiaryCount: 0,
      number: `${tag}-INV`,
      issuedOn: `${h.year}-07-28`,
      serviceMonth: `${h.year}-08-01`,
      netMinor: 50_000_000n,
      now: new Date(`${h.year}-08-15T00:00:00Z`),
    });
    augustLotSeeded = true;
  }

  it('VD-S14a deducts a device-lot invoice signed in the running month at challenge and permits the remaining balance', async () => {
    await ensureAugustDeviceLot();
    pretendBusinessToday(h.ctx.app, `${h.year}-08-15`);
    await reserveAfterSpending(60_000_000n);
    const refused = await adjustments.challenge(transfer(40_000_000, 'August over remaining after device lot'));
    expect(refused.status).toBe(422);
    expect(adjustments.code(refused)).toBe('BUDGET_ADJUSTMENT.OVER_POOL_REMAINING');
    expect(adjustments.details(refused)).toMatchObject({
      poolRemaining: '10000000',
      poolSpent: '0',
      runningMonthEstimate: '50000000',
    });
    const coded = await adjustments.coded(transfer(10_000_000, 'August at remaining after device lot'));
    await adjustments.confirm(coded).expect(201);
  });

  it('VD-S14d counts a device-lot invoice signed last month only once in ended-month spending', async () => {
    await ensureAugustDeviceLot();
    pretendBusinessToday(h.ctx.app, `${h.year}-09-15`);
    await reserveAfterSpending(110_000_000n);
    const refused = await adjustments.challenge(transfer(60_000_001, 'September over remaining after August lot'));
    expect(refused.status).toBe(422);
    expect(adjustments.code(refused)).toBe('BUDGET_ADJUSTMENT.OVER_POOL_REMAINING');
    expect(adjustments.details(refused)).toMatchObject({
      poolRemaining: '60000000',
      poolSpent: '50000000',
      runningMonthEstimate: '0',
    });
    const coded = await adjustments.coded(transfer(60_000_000, 'September at remaining after August lot'));
    await adjustments.confirm(coded).expect(201);
  });
});
