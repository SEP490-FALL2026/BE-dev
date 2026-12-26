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
});
