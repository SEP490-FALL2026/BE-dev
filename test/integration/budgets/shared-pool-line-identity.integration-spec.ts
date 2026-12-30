import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatMonthService } from '../../../src/modules/budgets/seat-month/seat-month.service';
import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { AssignmentCarryRepo } from '../../../src/modules/licensing/assignment/assignment-carry.repo';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { insertEmployeeWithoutPlacement } from '../../support/builders/account.builder';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { lineWorld } from '../../support/w3-lines-world';

const h = new InvoiceHarness();
const M = 1_000_000;

/**
 * Warehouse identity for W3-04 on the 11/2026 scenario:
 * sum(dept seat-months) + sum(unplaced held seat-month cost) + idleCost == roundHalfAway(paidSeatDays * monthly / D)
 * within per-segment rounding error.
 */
describe('shared-pool-line warehouse identity (integration; W3-04)', () => {
  const seatMonthService = () => h.ctx.app.get(SeatMonthService, { strict: false });
  const poolFacts = () => h.ctx.app.get(SharedPoolLineFactsService, { strict: false });
  const runner = () => h.ctx.app.get(TransactionRunner, { strict: false });
  const organization = () => h.ctx.app.get(OrganizationApi, { strict: false });

  beforeAll(async () => {
    await h.start();
    await h.openedCycle(2026); // The fixed historical reports also need a budget cycle when the runner is in 2027.
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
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

  const insertSeat = async (
    subscriptionId: string,
    planId: string,
    employeeId: string,
    validFrom: string,
    {
      until = null,
      roleRight = false,
      expectedEndOn = null,
    }: { until?: string | null; roleRight?: boolean; expectedEndOn?: string | null } = {},
  ): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_until, valid_from_basis, created_by_app_user_id,
         granted_on, role_right, role_right_origin_id, expected_end_date)
       VALUES ($1, $2, 'PERSONAL', CASE WHEN $10::bool THEN 'ROLE_RIGHT'::"AssignmentSource" ELSE 'REQUEST' END,
         $3, $4, $5, $6, $6, $7::date, $9::date, 'ACTUAL', $8, $7::date, $10, CASE WHEN $10 THEN $1::uuid END, $11::date)`,
      [
        id,
        h.seed.organizationId,
        planId,
        subscriptionId,
        employeeId,
        `${id.slice(0, 8)}@acme.vn`,
        validFrom,
        h.it1.appUserId,
        until,
        roleRight,
        expectedEndOn,
      ],
    );
    return id;
  };

  it.each([
    ['VD-F1', 1, 0n],
    ['VD-F1b', 2, 300_000n],
  ])('%s charges October at its October price when calculated in December', async (_case, quantity, idle) => {
    const month = '2026-10-01';
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Figma');
    const plan = await world.plan(vendorId, 'Professional');
    const subscription = await world.period(plan, workspaceId, {
      quantity,
      startDate: month,
      endDate: '2027-09-30',
    });
    const lineId = await world.line(subscription, workspaceId, plan, { ledgerOpenedOn: month });
    await world.adjust(lineId, month, quantity);
    await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 360000 WHERE id = $1', [lineId]);
    await h.ctx.sql.query(
      `INSERT INTO subscription_line_prices (id, line_id, effective_month, monthly_unit_price_minor)
       VALUES (gen_random_uuid(), $1, '2026-10-01', 300000), (gen_random_uuid(), $1, '2026-11-01', 360000)`,
      [lineId],
    );
    const unit = await h.departmentWithHead(`P-HIST-PRICE-${quantity}`);
    const employeeId = await placeEmployee(`LAN-${quantity}`, unit.department.id, month);
    await insertSeat(subscription, plan, employeeId, month);

    const clock = pretendBusinessToday(h.ctx.app, '2026-12-05');
    try {
      await seatMonthService().chargeMonth(month);
      const { rows } = await h.ctx.sql.query(
        `SELECT department_id, monthly_price_minor::text AS price, days, amount_minor::text AS amount
         FROM seat_month_charges WHERE subscription_id = $1 AND month = $2`,
        [subscription, month],
      );
      expect(rows).toEqual([{ department_id: unit.department.id, price: '300000', days: 31, amount: '300000' }]);
      const [line] = await poolFacts().linesOfMonth(month, subscription, 10);
      expect(line).toMatchObject({ allocatedMinor: 300_000n, idleCostMinor: idle, paidMinor: 300_000n + idle });
    } finally {
      clock.mockRestore();
    }
  });

  async function octoberPool(name: string, monthlyPrice = 310000) {
    const month = '2026-10-01';
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor(name);
    const plan = await world.plan(vendorId, name);
    const subscription = await world.period(plan, workspaceId, {
      quantity: 1,
      startDate: month,
      endDate: '2027-09-30',
    });
    const line = await world.line(subscription, workspaceId, plan, { ledgerOpenedOn: month });
    await world.adjust(line, month, 1);
    await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = $2 WHERE id = $1', [
      line,
      monthlyPrice,
    ]);

    return { month, plan, subscription };
  }

  it('VD-F7 exposes three months of role-right forecast without changing the shared-pool total', async () => {
    const clock = pretendBusinessToday(h.ctx.app, '2026-10-15');
    const summary = async () =>
      h.dataOf<{ sharedPoolLines: unknown; sharedPoolUnallocated: unknown }>(
        await request(h.server()).get('/api/v1/budgets/summary?year=2026').set(h.as(h.finance)).expect(200),
      );
    try {
      const before = await summary();
      const { month, plan, subscription } = await octoberPool('Figma role forecast', 500000);
      const employeeId = await insertEmployeeWithoutPlacement(h.ctx, h.seed, { code: 'F7-ROLE', hireDate: month });
      await insertSeat(subscription, plan, employeeId, month, { roleRight: true, expectedEndOn: '2026-12-31' });
      const after = await summary();
      expect(after.sharedPoolLines).toMatchObject({ roleRightForecast: { amount: '1500000', currency: 'VND' } });
      expect(after.sharedPoolUnallocated).toEqual(before.sharedPoolUnallocated);
      expect(after.sharedPoolLines).toMatchObject({
        total: (before.sharedPoolLines as { total: unknown }).total,
      });
    } finally {
      clock.mockRestore();
    }
  });

  it('VD-S4 forecasts through the last record of a role right carried to an early renewal', async () => {
    const clock = pretendBusinessToday(h.ctx.app, '2026-06-05');
    try {
      const world = await lineWorld(h.ctx.sql);
      const { vendorId, workspaceId } = await world.vendor('Figma June renewal');
      const plan = await world.plan(vendorId, 'Figma June renewal');
      const current = await world.period(plan, workspaceId, {
        quantity: 1,
        startDate: '2026-01-01',
        endDate: '2026-06-30',
      });
      const next = await world.period(plan, workspaceId, {
        quantity: 1,
        startDate: '2026-07-01',
        endDate: '2026-12-31',
        renewedFromId: current,
      });
      const line = await world.line(current, workspaceId, plan, {
        ledgerOpenedOn: '2026-01-01',
        closedOn: '2026-06-30',
        closedReason: 'RENEWED',
      });
      const nextLine = await world.line(next, workspaceId, plan, {
        ledgerOpenedOn: '2026-07-01',
        renewedFromLineId: line,
      });
      await world.adjust(line, '2026-01-01', 1);
      await world.adjust(nextLine, '2026-07-01', 1, 'RENEWAL');
      await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 500000 WHERE id = $1', [line]);
      const employeeId = await insertEmployeeWithoutPlacement(h.ctx, h.seed, {
        code: 'S4-ROLE',
        hireDate: '2026-01-01',
      });
      const root = await insertSeat(current, plan, employeeId, '2026-01-01', {
        roleRight: true,
        expectedEndOn: '2026-12-31',
      });
      const carry = h.ctx.app.get(AssignmentCarryRepo, { strict: false });
      await runner().run((tx) =>
        carry.carry(tx, {
          assignmentIds: [root],
          nextSubscriptionId: next,
          startDate: '2026-07-01',
          actorAppUserId: h.it1.appUserId,
        }),
      );

      clock.mockResolvedValue('2026-06-10');
      const response = await request(h.server())
        .get('/api/v1/budgets/summary?year=2026')
        .set(h.as(h.finance))
        .expect(200);
      expect(h.dataOf<{ sharedPoolLines: unknown }>(response).sharedPoolLines).toMatchObject({
        roleRightForecast: { amount: '3500000', currency: 'VND' },
      });
    } finally {
      clock.mockRestore();
    }
  });

  it('VD-F2 counts the ten days Lan held a seat before joining a department, once the month is charged', async () => {
    const { month, plan, subscription } = await octoberPool('F2 one holder');
    const unit = await h.departmentWithHead('F2-LAN');
    const employeeId = await insertEmployeeWithoutPlacement(h.ctx, h.seed, { code: 'F2-LAN', hireDate: month });
    await h.ctx.sql.query(
      `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from)
       VALUES (gen_random_uuid(), $1, $2, $3, '2026-10-11')`,
      [h.seed.organizationId, employeeId, unit.department.id],
    );
    await insertSeat(subscription, plan, employeeId, month);
    const [before] = await poolFacts().linesOfMonth(month, subscription);
    expect(before).toMatchObject({ unplacedMinor: 0n });
    await seatMonthService().chargeMonth(month);
    const [after] = await poolFacts().linesOfMonth(month, subscription);
    expect(after).toMatchObject({
      allocatedMinor: 210_000n,
      unplacedMinor: 100_000n,
      idleCostMinor: 0n,
      paidMinor: 310_000n,
    });
  });

  it('VD-F2c books a right held by role without a department only to role rights', async () => {
    const { month, plan, subscription } = await octoberPool('F2 role right');
    const employeeId = await insertEmployeeWithoutPlacement(h.ctx, h.seed, { code: 'F2-ROLE', hireDate: month });
    await insertSeat(subscription, plan, employeeId, month, { roleRight: true });
    await seatMonthService().chargeMonth(month);
    const [line] = await poolFacts().linesOfMonth(month, subscription);
    expect(line).toMatchObject({
      allocatedMinor: 0n,
      unplacedMinor: 0n,
      roleRightMinor: 310_000n,
      paidMinor: 310_000n,
    });
  });

  it('VD-F2d splits one paid seat between the department and unplaced days in both reports', async () => {
    const { month, plan, subscription } = await octoberPool('F2 two holders');
    const unit = await h.departmentWithHead('F2-SPLIT');
    const lan = await placeEmployee('F2-SPLIT-LAN', unit.department.id, month);
    const minh = await insertEmployeeWithoutPlacement(h.ctx, h.seed, { code: 'F2-SPLIT-MINH', hireDate: month });
    await insertSeat(subscription, plan, lan, month, { until: '2026-10-16' });
    await insertSeat(subscription, plan, minh, '2026-10-16');
    await seatMonthService().chargeMonth(month);
    const monthly = await request(h.server())
      .get('/api/v1/seat-month-charges')
      .query({ year: 2026, month: 10, subscriptionId: subscription })
      .set(h.as(h.finance))
      .expect(200);
    expect(h.dataOf<{ poolLines: unknown[] }>(monthly).poolLines).toMatchObject([
      {
        allocated: { amount: '150000' },
        unplaced: { amount: '160000' },
        roleRight: { amount: '0' },
        emergencySeat: { amount: '0' },
        idleCost: { amount: '0' },
        paid: { amount: '310000' },
      },
    ]);
    const year = await poolFacts().yearFigures(2026, 10, subscription);
    expect(year).toMatchObject({ unplacedMinor: 160_000n, roleRightMinor: 0n, idleCostMinor: 0n });
    const summary = await request(h.server()).get('/api/v1/budgets/summary?year=2026').set(h.as(h.finance)).expect(200);
    expect(h.dataOf<{ sharedPoolLines: unknown }>(summary).sharedPoolLines).toMatchObject({
      unplaced: { amount: '260000', currency: 'VND' },
    });
  });

  it('balances department charges + unplaced held cost + idleCost against paidSeatDays * monthly / D on 11/2026', async () => {
    const month = '2026-11-01';
    const monthly = 500_000n;
    const deptA = await h.departmentWithHead('P-WH-A');
    const deptB = await h.departmentWithHead('P-WH-B');
    await h.setItAdminInCharge(deptA.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(deptB.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(deptA, { total: 50 * M });
    await h.budgetFor(deptB, { total: 50 * M });

    const poolSub = await h.subscription(10, 'K2');
    const planId = await h.planOf(poolSub);
    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET monthly_unit_price_minor = $2,
              unit_price_minor = $2,
              price_reporting_minor = $2,
              start_date = '2026-07-01'::date,
              end_date = '2027-06-30'::date,
              renewal_date = '2027-07-01'::date
        WHERE id = $1::uuid`,
      [poolSub, Number(monthly)],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines
          SET monthly_unit_price_minor = $2
        WHERE subscription_id = $1::uuid`,
      [poolSub, Number(monthly)],
    );

    for (let i = 0; i < 4; i += 1) {
      await insertSeat(
        poolSub,
        planId,
        await placeEmployee(`WH-A${i}`, deptA.department.id, '2026-07-01'),
        '2026-11-01',
      );
    }
    for (let i = 0; i < 3; i += 1) {
      await insertSeat(
        poolSub,
        planId,
        await placeEmployee(`WH-B${i}`, deptB.department.id, '2026-07-01'),
        '2026-11-01',
      );
    }
    const unplacedId = await insertEmployeeWithoutPlacement(h.ctx, h.seed, {
      code: 'WH-UNPLACED',
      hireDate: '2026-11-01',
    });
    await insertSeat(poolSub, planId, unplacedId, '2026-11-16');

    pretendBusinessToday(h.ctx.app, '2026-12-05');
    await seatMonthService().chargeMonth(month);

    const [line] = await poolFacts().linesOfMonth(month, poolSub, 10);
    jest.restoreAllMocks();

    // 4 * 500k + 3 * 500k = 3.500.000 in departments; 15/30 * 500k = 250.000 held without placement; idle = 1.250.000; paid = 5.000.000.
    const unplacedHeldMinor = (15n * monthly) / 30n;
    const identitySum = line.allocatedMinor + unplacedHeldMinor + (line.idleCostMinor ?? 0n);

    expect(line.allocatedMinor).toBe(3_500_000n);
    expect(line.idleCostMinor).toBe(1_250_000n);
    expect(line.paidMinor).toBe(5_000_000n);
    expect(identitySum).toBe(line.paidMinor);
  });
});
