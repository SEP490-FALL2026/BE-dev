import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import type { BudgetSummaryWire } from '../../../src/modules/budgets/budget/budget.dto';
import { BudgetsReadApi } from '../../../src/modules/budgets/public/budgets-read.api';
import { SeatMonthService } from '../../../src/modules/budgets/seat-month/seat-month.service';
import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const MONTHLY_MINOR = 3_100_000;
const POOL_RESERVE_MINOR = 5_000_000;

describe('role-right cost into shared-pool line (integration, PostgreSQL)', () => {
  const h = new InvoiceHarness();

  const seatMonthService = () => h.ctx.app.get(SeatMonthService, { strict: false });
  const poolFacts = () => h.ctx.app.get(SharedPoolLineFactsService, { strict: false });
  const budgetsRead = () => h.ctx.app.get(BudgetsReadApi, { strict: false });
  const runner = () => h.ctx.app.get(TransactionRunner, { strict: false });
  const organization = () => h.ctx.app.get(OrganizationApi, { strict: false });

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const placeEmployee = async (code: string, departmentId: string, validFrom: string): Promise<string> => {
    const created = await runner().run((tx) =>
      organization().createEmployeeWithPlacement(tx, {
        organizationId: h.seed.organizationId,
        employeeCode: code,
        fullName: `Person ${code}`,
        employmentType: 'STAFF',
        hireDate: validFrom,
        memberSince: validFrom,
        departmentId,
        jobTitle: null,
      }),
    );

    return created.id;
  };

  const createDec2026Subscription = async (seats: number): Promise<{ subscriptionId: string; planId: string }> => {
    const subscriptionId = await h.subscription(seats, 'K2');
    const planId = await h.planOf(subscriptionId);
    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET monthly_unit_price_minor = $2,
              unit_price_minor = $2,
              price_reporting_minor = $2,
              start_date = '2026-12-01'::date,
              end_date = '2027-11-30'::date,
              renewal_date = '2027-12-01'::date
        WHERE id = $1::uuid`,
      [subscriptionId, MONTHLY_MINOR],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines
          SET monthly_unit_price_minor = $2
        WHERE subscription_id = $1::uuid`,
      [subscriptionId, MONTHLY_MINOR],
    );

    return { subscriptionId, planId };
  };

  const insertRegularSeat = async (
    subscriptionId: string,
    planId: string,
    employeeId: string,
    validFrom: string,
    validUntil: string | null = null,
  ): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_until, valid_from_basis, created_by_app_user_id,
         granted_on)
       VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7::date, $8::date, 'ACTUAL', $9, $7::date)`,
      [
        id,
        h.seed.organizationId,
        planId,
        subscriptionId,
        employeeId,
        `${id.slice(0, 8)}@acme.vn`,
        validFrom,
        validUntil,
        h.it1.appUserId,
      ],
    );

    return id;
  };

  const insertRoleRightSeat = async (
    subscriptionId: string,
    planId: string,
    employeeId: string,
    validFrom: string,
    validUntil: string | null,
  ): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, role_right, role_right_origin_id, role_right_lot_id,
         plan_id, subscription_id, employee_id, account_identifier, normalized_account_identifier, valid_from, valid_until,
         valid_from_basis, created_by_app_user_id, granted_on)
       VALUES ($1, $2, 'PERSONAL', 'ROLE_RIGHT', true, $1, NULL, $3, $4, $5, $6, $6, $7::date, $8::date, 'ACTUAL', $9, $7::date)`,
      [
        id,
        h.seed.organizationId,
        planId,
        subscriptionId,
        employeeId,
        `${id.slice(0, 8)}@acme.vn`,
        validFrom,
        validUntil,
        h.it1.appUserId,
      ],
    );

    return id;
  };

  it('VD-24 (a): excludes role-right seat from seat-months and books its held days into shared-pool roleRight (SPEC §11.3, §12.7)', async () => {
    await h.openedCycle(2026);
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET shared_pool_reserve_minor = $2 WHERE organization_id = $1::uuid AND year = 2026`,
      [h.seed.organizationId, POOL_RESERVE_MINOR],
    );

    const eng = await h.departmentWithHead('RR-ENG-A');
    const fin = await h.departmentWithHead('RR-FIN-A');
    const { subscriptionId, planId } = await createDec2026Subscription(2);

    const employeeE = await placeEmployee('RR-EMP-E', eng.department.id, '2026-12-01');
    const approverA = await placeEmployee('RR-EMP-A', fin.department.id, '2026-12-01');

    const seatE = await insertRegularSeat(subscriptionId, planId, employeeE, '2026-12-01', null);
    const seatA = await insertRoleRightSeat(subscriptionId, planId, approverA, '2026-12-01', '2026-12-26');

    pretendBusinessToday(h.ctx.app, '2027-01-01');
    await seatMonthService().chargeMonth('2026-12-01');

    // (i) Shared-pool monthly line and subscription-filtered yearFigures
    const [line] = await poolFacts().linesOfMonth('2026-12-01', subscriptionId);
    expect(line.roleRightMinor).toBe(2_500_000n);
    expect(line.idleCostMinor).toBe(600_000n);
    expect(line.unallocatedMinor).toBe(3_100_000n);

    const filteredYear = await poolFacts().yearFigures(2026, 12, subscriptionId);
    expect(filteredYear.roleRightMinor).toBe(2_500_000n);
    expect(filteredYear.unallocatedMinor).toBe(3_100_000n);

    // (ii) Budget summary 2026 HTTP contract
    const response = await request(h.server())
      .get('/api/v1/budgets/summary')
      .query({ year: 2026 })
      .set(h.as(h.finance))
      .expect(200);
    const summary = (response.body as { data: BudgetSummaryWire }).data;
    expect(summary.sharedPoolLines?.roleRight).toEqual({ amount: '2500000', currency: 'VND' });
    expect(summary.sharedPoolLines?.idleCost).toEqual({ amount: '600000', currency: 'VND' });
    expect(summary.sharedPoolLines?.total).toEqual({ amount: '3100000', currency: 'VND' });
    expect(summary.sharedPoolUnallocated).toEqual({ amount: '3100000', currency: 'VND' });
    expect(summary.sharedPoolOverReserve).toBe(false);

    // (iii) Seat-month charges for 12/2026: only E (ENG, 3.100.000), none for A
    const { rows: charges } = await h.ctx.sql.query<{
      assignment_id: string;
      department_id: string;
      amount_minor: string;
    }>(
      `SELECT assignment_id, department_id, amount_minor::text AS amount_minor
         FROM seat_month_charges
        WHERE subscription_id = $1::uuid AND month = '2026-12-01'::date`,
      [subscriptionId],
    );
    expect(charges.find((row) => row.assignment_id === seatA)).toBeUndefined();
    expect(charges).toEqual([{ assignment_id: seatE, department_id: eng.department.id, amount_minor: '3100000' }]);
  });

  it('VD-24 (b): excludes role-right seat from running uncommitted forecast of the holder Cost Center (SPEC §12.3)', async () => {
    const finB = await h.departmentWithHead('RR-FIN-B');
    const { subscriptionId, planId } = await createDec2026Subscription(2);

    const approverA2 = await placeEmployee('RR-EMP-A2', finB.department.id, '2026-12-01');
    const employeeF = await placeEmployee('RR-EMP-F', finB.department.id, '2026-12-01');

    await insertRoleRightSeat(subscriptionId, planId, approverA2, '2026-12-01', null);
    await insertRegularSeat(subscriptionId, planId, employeeF, '2026-12-01', null);

    pretendBusinessToday(h.ctx.app, '2026-12-15');
    const running = await budgetsRead().runningUncommittedOfYear([finB.department.unitId], 2026);

    expect(running.get(finB.department.unitId)).toBe(3_100_000n);
  });
});
