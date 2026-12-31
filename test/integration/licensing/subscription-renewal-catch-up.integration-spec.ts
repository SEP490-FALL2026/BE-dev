import { RenewalHarness, type RenewalUnit } from '../../support/renewal-harness';

const h = new RenewalHarness();

describe('overdue subscription renewal sweep', () => {
  let unit: RenewalUnit;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    unit = await h.unit();
    const ids = [unit.members[0].employeeId];
    await h.ctx.sql.query("UPDATE employees SET hire_date = '2025-06-01' WHERE id = ANY($1::uuid[])", [ids]);
    await h.ctx.sql.query(
      "UPDATE employee_placements SET valid_from = '2025-06-01' WHERE employee_id = ANY($1::uuid[])",
      [ids],
    );
  }, 300000);

  afterAll(() => h.stop());

  async function term(billingCycle: 'MONTHLY' | 'ANNUAL', occupied: boolean) {
    const startDate = billingCycle === 'MONTHLY' ? '2026-05-01' : '2025-06-01';
    const subscriptionId = await h.term({
      quantity: 2,
      billingCycle,
      startDate,
      endDate: '2026-05-31',
      ...(billingCycle === 'ANNUAL' ? { noticeDeadline: '2026-05-24' } : {}),
      autoRenew: true,
    });
    if (occupied) await h.seatOf(unit.members[0], { subscriptionId }, { grantedOn: startDate });
    return subscriptionId;
  }

  async function successorsOf(subscriptionId: string) {
    return (
      await h.ctx.sql.query<{ id: string; predecessor: string; start: string; end: string }>(
        `SELECT id, renewed_from_id AS predecessor, start_date::text AS start, end_date::text AS end
           FROM subscriptions
          WHERE plan_id = (SELECT plan_id FROM subscriptions WHERE id = $1) AND id <> $1
          ORDER BY start_date`,
        [subscriptionId],
      )
    ).rows;
  }

  it.each([
    ['VD-R2a', '2026-09-01', ['2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30']],
    ['VD-R2b', '2026-07-10', ['2026-06-30', '2026-07-31']],
  ] as const)('%s advances an occupied monthly subscription one period per sweep', async (_id, today, endDates) => {
    const subscriptionId = await term('MONTHLY', true);
    const startDates = ['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01'];
    let predecessor = subscriptionId;
    for (const [index, end] of endDates.entries()) {
      await h.sweepOn(today);
      const periods = await successorsOf(subscriptionId);
      expect(periods).toHaveLength(index + 1);
      expect(periods[index]).toMatchObject({ predecessor, start: startDates[index], end });
      predecessor = periods[index].id;
    }

    const activeAssignments = await h.ctx.sql.query<{ subscription_id: string }>(
      `SELECT subscription_id FROM license_assignments
        WHERE employee_id = $1 AND valid_until IS NULL AND cancelled_at IS NULL
          AND plan_id = (SELECT plan_id FROM subscriptions WHERE id = $2)`,
      [unit.members[0].employeeId, subscriptionId],
    );
    expect(activeAssignments.rows).toEqual([{ subscription_id: predecessor }]);
    await h.sweepOn(today);
    const periods = await successorsOf(subscriptionId);
    expect(periods).toHaveLength(endDates.length);
    for (const period of periods) {
      const notices = await h.notices('SUBSCRIPTION_AUTO_RENEWAL_INCIDENT', period.predecessor);
      expect(notices.length).toBeGreaterThan(0);
      expect(new Set(notices.map((row) => row.recipient_employee_id)).size).toBe(notices.length);
    }
  });

  it.each([
    ['VD-R2c', 'MONTHLY', false, '2026-09-01'],
    ['VD-R2d', 'ANNUAL', true, '2026-07-31'],
  ] as const)('%s leaves the overdue subscription without a successor', async (_id, cycle, occupied, today) => {
    const subscriptionId = await term(cycle, occupied);
    await h.sweepOn(today);
    expect(await successorsOf(subscriptionId)).toEqual([]);
  });
});
