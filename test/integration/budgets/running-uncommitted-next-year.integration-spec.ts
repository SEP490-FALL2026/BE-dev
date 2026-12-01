import { RunningUncommittedFactsService } from '../../../src/modules/budgets/running-uncommitted/running-uncommitted-facts.service';
import { SpendHarness, type Unit } from '../../support/spend-harness';

const h = new SpendHarness();

/**
 * The running uncommitted cost of the year after (redesign W8 B1, Owner D-10/F7 "tới ngày cuối của seat"): a seat with no Request counts until the
 * last day its right was given, so a seat that ends on 09/12 of this year costs nothing next year, one that ends on 18/01 costs one month, and one with
 * no end costs twelve. The current year is left as it was.
 */
describe('running uncommitted cost of the year after, by the end day of the seat (integration, real PostgreSQL)', () => {
  let unit: Unit;
  let subscriptionId: string;
  const ofYear = async (year: number): Promise<bigint> => {
    const facts = h.ctx.app.get(RunningUncommittedFactsService, { strict: false });

    return (await facts.ofYear(year, h.today())).get(unit.department.unitId) ?? 0n;
  };
  const seat = async (code: string, expectedEndDate: string | null): Promise<void> => {
    const person = await h.staff(unit.department, code);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id, granted_on, expected_end_date)
       SELECT gen_random_uuid(), e.organization_id, 'PERSONAL', 'BASELINE', s.plan_id, s.id, e.id, e.employee_code || '@acme.vn',
              lower(e.employee_code) || '@acme.vn', $3::date, 'ACTUAL', gen_random_uuid(), $3::date, $4::date
         FROM employees e, subscriptions s WHERE e.id = $1 AND s.id = $2`,
      [person.employeeId, subscriptionId, `${h.year}-01-05`, expectedEndDate],
    );
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    unit = await h.departmentWithHead('P-NY1');
    subscriptionId = await h.subscription(10, 'K2');
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET monthly_unit_price_minor = 500000 WHERE subscription_id = $1`,
      [subscriptionId],
    );
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('counts nothing of the year after for a seat whose right ends on 09/12 of this year, one month for 18/01, twelve months for no end', async () => {
    await seat('NY1-DEC', `${h.year}-12-09`);
    expect(await ofYear(h.year + 1)).toBe(0n);

    await seat('NY1-JAN', `${h.year + 1}-01-18`);
    expect(await ofYear(h.year + 1)).toBe(500_000n);

    await seat('NY1-OPEN', null);
    expect(await ofYear(h.year + 1)).toBe(6_500_000n);
  });

  it('leaves the current year as it was: the three seats, the one that ends on 09/12 included, still cost the month of today at least', async () => {
    expect(await ofYear(h.year)).toBeGreaterThanOrEqual(1_500_000n);
  });
});
