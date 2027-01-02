import request from 'supertest';
import { SpendHarness, type Unit } from '../../support/spend-harness';

const h = new SpendHarness();

interface Money {
  amount: string;
}
interface BaselineWire {
  departments: {
    departmentId: string;
    estimatedAnnualCost: Money;
    software: {
      subscriptionId: string;
      planId: string;
      application: string;
      plan: string;
      seatsPurchased: number | null;
      seatsAssigned: number;
      monthlyUnitPrice: Money | null;
      estimatedAnnualCost: Money | null;
    }[];
  }[];
  sharedPoolUnallocated: {
    estimatedAnnualCost: Money;
    seatsIdle: number;
    softwareTotal: number;
    software: {
      subscriptionId: string;
      planId: string;
      application: string;
      plan: string;
      seatsPurchased: number;
      seatsAssigned: number;
      seatsIdle: number;
      monthlyUnitPrice: Money | null;
      estimatedAnnualCost: Money | null;
    }[];
  } | null;
}

/**
 * A K2 period with two plans, each its own line with its own seats in the ledger: Standard 10 seats at 500.000 and Premium 5 seats at
 * 800.000. The department holds 3 Standard and 2 Premium. The idle seats of each plan are charged at the line of that plan.
 */
describe('the baseline of a period with two plans: a row for each plan, the idle seats at the line of the plan (integration, real PostgreSQL)', () => {
  let unit: Unit;
  let subscriptionId: string;
  let standardPlanId: string;
  let premiumPlanId: string;
  const baselineOf = async () =>
    h.dataOf<BaselineWire>(
      await request(h.server()).get(`/api/v1/budget-cycles/${h.year}/baseline`).set(h.as(h.finance)).expect(200),
    );
  const seatOf = async (employeeId: string, planId: string, roleRight = false) => {
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id, granted_on,
         role_right, role_right_origin_id)
       SELECT a.id, e.organization_id, 'PERSONAL', CASE WHEN $5 THEN 'ROLE_RIGHT' ELSE 'REQUEST' END::"AssignmentSource",
              $2, $3, e.id, e.employee_code || '@acme.vn', lower(e.employee_code) || '@acme.vn', $4::date, 'ACTUAL',
              gen_random_uuid(), $4::date, $5, CASE WHEN $5 THEN a.id END
         FROM employees e CROSS JOIN (SELECT gen_random_uuid() AS id) a WHERE e.id = $1`,
      [employeeId, planId, subscriptionId, `${h.year}-01-05`, roleRight],
    );
  };
  const openLedger = async (lineId: string, seats: number) => {
    await h.ctx.sql.query(`UPDATE subscription_lines SET ledger_opened_on = '2026-01-05' WHERE id = $1`, [lineId]);
    await h.ctx.sql.query(
      `INSERT INTO seat_changes (id, organization_id, subscription_line_id, effective_on, delta, reason, source, basis)
       SELECT gen_random_uuid(), organization_id, id, '2026-01-05', $2, 'INITIAL', 'ADJUSTMENT', 'NONE'
         FROM subscription_lines WHERE id = $1`,
      [lineId, seats],
    );
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    unit = await h.departmentWithHead('P-PI1');
    subscriptionId = await h.subscription(10, 'K2');
    standardPlanId = (
      await h.ctx.sql.query<{ plan_id: string }>(`SELECT plan_id FROM subscriptions WHERE id = $1`, [subscriptionId])
    ).rows[0].plan_id;
    // The line of the declared plan keeps the ledger of its 10 seats the declaration opened.
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET monthly_unit_price_minor = 500000 WHERE subscription_id = $1`,
      [subscriptionId],
    );
    // The second plan belongs to another application of the same vendor (a period binds the vendor, not the application).
    premiumPlanId = (
      await h.ctx.sql.query<{ id: string }>(
        `WITH app AS (
           INSERT INTO applications (id, organization_id, kind, vendor_id, functional_group_id, name, normalized_name,
             responsible_it_admin_employee_id)
           SELECT gen_random_uuid(), a.organization_id, a.kind, a.vendor_id, a.functional_group_id, 'Premium app idle',
                  'premium app idle', a.responsible_it_admin_employee_id
             FROM plans p JOIN applications a ON a.id = p.application_id WHERE p.id = $1
           RETURNING id
         )
         INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level, key_binding, tier)
         SELECT gen_random_uuid(), organization_id, (SELECT id FROM app), 'Premium idle', 'premium idle', provisioning_type,
                pricing_model, control_level, key_binding, tier
           FROM plans WHERE id = $1
         RETURNING id`,
        [standardPlanId],
      )
    ).rows[0].id;
    const premiumLineId = (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO subscription_lines (id, organization_id, subscription_id, workspace_id, plan_id, monthly_unit_price_minor, updated_at)
         SELECT gen_random_uuid(), organization_id, id, workspace_id, $2, 800000, now() FROM subscriptions WHERE id = $1
         RETURNING id`,
        [subscriptionId, premiumPlanId],
      )
    ).rows[0].id;
    await openLedger(premiumLineId, 5);
    // The department holds 3 Standard and 2 Premium.
    await seatOf((await h.staff(unit.department, 'PI1-S1')).employeeId, standardPlanId);
    await seatOf((await h.staff(unit.department, 'PI1-S2')).employeeId, standardPlanId);
    await seatOf((await h.staff(unit.department, 'PI1-P1')).employeeId, premiumPlanId);
    await seatOf((await h.staff(unit.department, 'PI1-S3')).employeeId, standardPlanId);
    await seatOf((await h.staff(unit.department, 'PI1-P2')).employeeId, premiumPlanId);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('charges the idle seats of each plan at its own line: 7 Standard at 500.000 and 3 Premium at 800.000 = 5.900.000 a month', async () => {
    const pool = (await baselineOf()).sharedPoolUnallocated;

    expect(pool?.seatsIdle).toBe(10);
    expect(pool?.estimatedAnnualCost.amount).toBe('70800000');
    expect(pool?.software.find((row) => row.planId === premiumPlanId)?.application).toBe('Premium app idle');
  });

  it('lists a row for each plan the department holds: its seats, its line price and its year, 3 x 500.000 x 12 and 2 x 800.000 x 12', async () => {
    const department = (await baselineOf()).departments.find((row) => row.departmentId === unit.department.id);
    const rows = (department?.software ?? [])
      .filter((row) => row.subscriptionId === subscriptionId)
      .sort((a, b) => Number(a.monthlyUnitPrice?.amount) - Number(b.monthlyUnitPrice?.amount));

    expect(
      rows.map((row) => [
        row.planId,
        row.seatsPurchased,
        row.seatsAssigned,
        row.monthlyUnitPrice?.amount,
        row.estimatedAnnualCost?.amount,
      ]),
    ).toEqual([
      [standardPlanId, 10, 3, '500000', '18000000'],
      [premiumPlanId, 5, 2, '800000', '19200000'],
    ]);
    expect(rows.map((row) => row.plan)).toEqual([expect.any(String), 'Premium idle']);
    // Each row names the application of its own plan, not the one of the plan of the period.
    expect(rows[1].application).toBe('Premium app idle');
    expect(rows[0].application).not.toBe('Premium app idle');
    expect(department?.estimatedAnnualCost.amount).toBe('37200000');
  });

  it('VD-F6 keeps a fully occupied plan in the pool when some seats are held by role', async () => {
    for (const code of ['PI1-R1', 'PI1-R2', 'PI1-R3']) {
      await seatOf((await h.staff(unit.department, code)).employeeId, premiumPlanId, true);
    }

    const { departments, sharedPoolUnallocated: pool } = await baselineOf();
    const department = departments.find((row) => row.departmentId === unit.department.id);
    expect(department?.software.find((row) => row.planId === premiumPlanId)?.seatsAssigned).toBe(2);
    expect(pool?.software.find((row) => row.planId === premiumPlanId)).toMatchObject({
      seatsPurchased: 5,
      seatsIdle: 0,
      seatsEmergency: 0,
      seatsRoleRight: 3,
      roleRightAnnualCost: { amount: '28800000' },
    });
    expect(pool).toMatchObject({
      seatsIdle: 7,
      seatsRoleRight: 3,
      roleRightAnnualCost: { amount: '28800000' },
      estimatedAnnualCost: { amount: '70800000' },
    });
  });

  it('VD-N15a & VD-N15b: DRAFT renewal successor still projects 12 months in next-year baseline, while ACTIVE successor replaces without double-counting', async () => {
    const prevSubId = await h.subscription(10, 'K2');
    const prevYear = h.year;
    const nextYear = h.next;
    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET start_date = $2::date, end_date = $3::date, monthly_unit_price_minor = 500000,
              unit_price_minor = 6000000, price_reporting_minor = 6000000
        WHERE id = $1`,
      [prevSubId, `${prevYear}-01-01`, `${prevYear}-12-31`],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET monthly_unit_price_minor = 500000 WHERE subscription_id = $1`,
      [prevSubId],
    );

    const draftSubId = (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO subscriptions (
           id, organization_id, plan_id, workspace_id, kind, status, purchased_quantity,
           billing_cycle, commitment_term_months, start_date, end_date, renewed_from_id,
           responsible_it_admin_employee_id, updated_at
         )
         SELECT gen_random_uuid(), organization_id, plan_id, workspace_id, 'TERM', 'DRAFT', 10,
                'OTHER', 12, $2::date, $3::date, id, responsible_it_admin_employee_id, now()
           FROM subscriptions WHERE id = $1
         RETURNING id`,
        [prevSubId, `${nextYear}-01-01`, `${nextYear}-12-31`],
      )
    ).rows[0].id;

    const nextBaseline = async () =>
      h.dataOf<BaselineWire>(
        await request(h.server()).get(`/api/v1/budget-cycles/${nextYear}/baseline`).set(h.as(h.finance)).expect(200),
      );

    // VD-N15a: successor is DRAFT -> previous period still projects 12 months (10 * 500,000 * 12 = 60,000,000).
    const withDraft = await nextBaseline();
    const prevRowWithDraft = withDraft.sharedPoolUnallocated?.software.find((row) => row.subscriptionId === prevSubId);
    expect(prevRowWithDraft).toMatchObject({
      subscriptionId: prevSubId,
      seatsPurchased: 10,
      seatsAssigned: 0,
      seatsIdle: 10,
      estimatedAnnualCost: { amount: '60000000' },
    });
    expect(withDraft.sharedPoolUnallocated?.software.find((row) => row.subscriptionId === draftSubId)).toBeUndefined();

    // VD-N15b: activate successor -> only successor is projected, previous period is not double-counted.
    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET status = 'ACTIVE', billing_cycle = 'ANNUAL',
              unit_price_minor = 6000000, unit_price_currency = 'VND',
              monthly_unit_price_minor = 500000,
              price_recorded_on = current_date, price_rate = 1, price_rate_date = current_date,
              price_rate_source = 'SAME_CURRENCY',
              price_reporting_minor = 6000000, price_reporting_currency = 'VND',
              updated_at = now()
        WHERE id = $1`,
      [draftSubId],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines
          SET closed_on = $2::date, closed_reason = 'RENEWED', updated_at = now()
        WHERE subscription_id = $1 AND closed_reason IS NULL`,
      [prevSubId, `${prevYear}-12-31`],
    );
    const nextLineId = (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO subscription_lines (
           id, organization_id, subscription_id, workspace_id, plan_id,
           monthly_unit_price_minor, renewed_from_line_id, ledger_opened_on, updated_at
         )
         SELECT gen_random_uuid(), l.organization_id, $2, l.workspace_id, l.plan_id,
                500000, l.id, $3::date, now()
           FROM subscription_lines l WHERE l.subscription_id = $1
         RETURNING id`,
        [prevSubId, draftSubId, `${nextYear}-01-01`],
      )
    ).rows[0].id;
    await h.ctx.sql.query(
      `INSERT INTO seat_changes (id, organization_id, subscription_line_id, effective_on, delta, reason, source, basis)
       SELECT gen_random_uuid(), organization_id, id, $2::date, 10, 'INITIAL', 'ADJUSTMENT', 'NONE'
         FROM subscription_lines WHERE id = $1`,
      [nextLineId, `${nextYear}-01-01`],
    );

    const withActive = await nextBaseline();
    const prevRowWithActive = withActive.sharedPoolUnallocated?.software.find(
      (row) => row.subscriptionId === prevSubId,
    );
    expect(prevRowWithActive?.estimatedAnnualCost?.amount).toBe('0');
    const nextRowWithActive = withActive.sharedPoolUnallocated?.software.find(
      (row) => row.subscriptionId === draftSubId,
    );
    expect(nextRowWithActive).toMatchObject({
      subscriptionId: draftSubId,
      seatsPurchased: 10,
      seatsAssigned: 0,
      seatsIdle: 10,
      estimatedAnnualCost: { amount: '60000000' },
    });
    expect(withActive.sharedPoolUnallocated?.estimatedAnnualCost.amount).toBe(
      withDraft.sharedPoolUnallocated?.estimatedAnnualCost.amount,
    );
    expect(withActive.sharedPoolUnallocated?.seatsIdle).toBe(withDraft.sharedPoolUnallocated?.seatsIdle);
  });
});
