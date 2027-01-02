import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

interface SavingsSummaryWire {
  asOf: string;
  year: number;
  currency: string;
  potential: { amountMinor: string; recommendationCount: number; unpricedCount: number; earliestOn: string | null };
  avoided: { amountMinor: string; grantCount: number; unpricedCount: number };
  realised: { amountMinor: string; renewalCount: number; cancellationCount: number; unpricedCount: number };
  reclaimedSeats: number;
  cancelledPersonalPlans: number;
  kpi3: { percent: number; activeSeats: number; purchasedSeats: number; assessedOn: string } | null;
  byApplication: Array<{
    applicationId: string;
    applicationName: string;
    potential: { amountMinor: string; recommendationCount: number; unpricedCount: number; earliestOn: string | null };
    avoided: { amountMinor: string; grantCount: number; unpricedCount: number };
    realised: { amountMinor: string; renewalCount: number; cancellationCount: number; unpricedCount: number };
    reclaimedSeats: number;
    cancelledPersonalPlans: number;
    kpi3: { percent: number; activeSeats: number; purchasedSeats: number; assessedOn: string } | null;
  }>;
}

/**
 * SPEC R1 round-1 guards (`VD-R1l` → `VD-R1q`, `MUT-R1b`, `D02-16`) on real PostgreSQL:
 * KPI-3 > 100%, monthly vs annual real cancellation flow, multi-line/REMOVED/nextSubscriptionId filtering,
 * year-end and VN timezone boundaries, GRANT/incomplete REVOKE exclusion, future-year 422, and real `plan_usage_rates`.
 */
describe('annual savings summary round-1 guards (integration, real PostgreSQL, R1)', () => {
  const h = new RenewalHarness();
  const closure = { dataExported: true, adminsTransferred: true };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [
      h.seed.departmentId,
      h.it1.employeeId,
    ]);
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await h.stop();
  });

  const readSummary = async (year: number, account = h.finance): Promise<SavingsSummaryWire> => {
    const res = await request(h.server()).get(`/api/v1/savings-summary?year=${year}`).set(h.as(account)).expect(200);
    return h.dataOf<SavingsSummaryWire>(res);
  };

  const planMeta = async (subscriptionId: string) => {
    const { rows } = await h.ctx.sql.query<{ plan_id: string; application_id: string }>(
      `SELECT p.id AS plan_id, p.application_id
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id
        WHERE s.id = $1`,
      [subscriptionId],
    );
    return rows[0];
  };

  const insertAssignment = async (input: {
    planId: string;
    subscriptionId: string;
    employeeId: string;
    account: string;
  }): Promise<string> => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
         created_by_app_user_id
       )
       VALUES (
         gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4,
         $5, lower($5), '2026-01-05', 'ACTUAL', $6
       )
       RETURNING id`,
      [h.seed.organizationId, input.planId, input.subscriptionId, input.employeeId, input.account, h.it1.appUserId],
    );
    return rows[0].id;
  };

  const insertCompletedRevoke = async (assignmentId: string, completedAt: string): Promise<string> => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO provisioning_tasks (
         id, organization_id, assignment_id, kind, channel, status, revocation_source, completion,
         created_by_app_user_id, claimed_by_app_user_id, claimed_at, completed_by_app_user_id, completed_at, evidence, max_attempts
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'REVOKE', 'MANUAL', 'COMPLETED', 'GHOST_SEAT'::"RevocationSource", 'ACCOUNT_REMOVED'::"RevocationCompletion",
         $3, $3, $4::timestamptz, $3, $4::timestamptz, 'revoked', 1
       )
       RETURNING id`,
      [h.seed.organizationId, assignmentId, h.it1.appUserId, completedAt],
    );
    return rows[0].id;
  };

  const insertUsageRate = async (planId: string, activeSeats: number, assessedSeats: number, assessedOn: string) => {
    await h.ctx.sql.query(
      `INSERT INTO plan_usage_rates (plan_id, organization_id, active_seats, assessed_seats, assessed_on)
       VALUES ($1, $2, $3, $4, $5::date)`,
      [planId, h.seed.organizationId, activeSeats, assessedSeats, assessedOn],
    );
  };

  const k2PlanOfVendor = async (vendorName: string, appLabel: string) => {
    const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique(appLabel),
      kind: 'SAAS',
      vendorName,
      dataSensitivity: 'LOW',
    });
    const planId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId,
      name: h.unique('Plan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    return { applicationId, planId };
  };

  it('VD-R1l: 10 active seats in latest scan over 6 seats in recorded next period returns 200 with percent 166.7 at both top-level and byApplication', async () => {
    await h.ctx.sql.query(`DELETE FROM plan_usage_rates WHERE organization_id = $1`, [h.seed.organizationId]);
    pretendBusinessToday(h.ctx.app, '2026-12-06');

    const subId = await h.term({
      quantity: 10,
      unitPrice: '1200000',
      billingCycle: 'ANNUAL',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      noticeDeadline: '2026-12-15',
      autoRenew: false,
    });
    const meta = await planMeta(subId);
    // 6 seats carry into 2027 so seatsNeeded = 6, while the latest weekly scan recorded 10 active seats.
    for (let i = 1; i <= 6; i += 1) {
      const empId = await h.person(`R1L-${i}`);
      await insertAssignment({
        planId: meta.plan_id,
        subscriptionId: subId,
        employeeId: empId,
        account: `r1l-${i}@company.test`,
      });
    }
    await insertUsageRate(meta.plan_id, 10, 10, '2026-12-05');

    // Record real renewal reducing seats from 10 to 6 for the next period.
    await h.recordedRenewal({
      subscriptionId: subId,
      choice: 'REDUCE',
      proposedQuantity: 6,
      outcome: 'AS_DECIDED',
      nextPeriod: {
        billingCycle: 'ANNUAL',
        startDate: '2027-01-01',
        endDate: '2027-12-31',
        purchasedQuantity: 6,
        unitPrice: { amount: '1200000', currency: 'VND' },
        autoRenew: false,
        allowsMidTermReduction: false,
      },
    });

    const summary = await readSummary(2026, h.finance);
    expect(summary.kpi3).toEqual({
      percent: 166.7,
      activeSeats: 10,
      purchasedSeats: 6,
      assessedOn: '2026-12-05',
    });
    const row = summary.byApplication.find((a) => a.applicationId === meta.application_id);
    expect(row?.kpi3).toEqual({
      percent: 166.7,
      activeSeats: 10,
      purchasedSeats: 6,
      assessedOn: '2026-12-05',
    });

    // Clean usage rate so VD-R1q reads only its own plans.
    await h.ctx.sql.query(`DELETE FROM plan_usage_rates WHERE plan_id = $1`, [meta.plan_id]);
  });

  it('VD-R1m (D02-16): real cancellation of monthly subscription closes lines at end of paid month (31/01/2027) instead of distant endDate (30/12/2027); annual keeps endDate', async () => {
    pretendBusinessToday(h.ctx.app, '2027-01-25');
    const monthlySubId = await h.term({
      quantity: 8,
      unitPrice: '212000',
      billingCycle: 'MONTHLY',
      startDate: '2026-12-01',
      renewalDate: '2027-02-01',
      endDate: '2027-12-30',
      autoRenew: true,
    });
    const monthlyMeta = await planMeta(monthlySubId);

    await h.cancel({ subscriptionId: monthlySubId, outcome: 'AS_DECIDED', closure }).expect(201);

    const monthlyLines = await h.ctx.sql.query<{ closed_on: string; closed_reason: string }>(
      `SELECT closed_on::text, closed_reason FROM subscription_lines WHERE subscription_id = $1`,
      [monthlySubId],
    );
    expect(monthlyLines.rows).toEqual([{ closed_on: '2027-01-31', closed_reason: 'ENDED' }]);

    pretendBusinessToday(h.ctx.app, '2027-01-31');
    const onLastPaidDay = await readSummary(2027, h.finance);
    const monthlyBefore = onLastPaidDay.byApplication.find((a) => a.applicationId === monthlyMeta.application_id);
    expect(monthlyBefore?.realised.amountMinor ?? '0').toBe('0');
    expect(monthlyBefore?.realised.cancellationCount ?? 0).toBe(0);

    pretendBusinessToday(h.ctx.app, '2027-02-01');
    const dayAfterPaidMonth = await readSummary(2027, h.finance);
    const monthlyAfter = dayAfterPaidMonth.byApplication.find((a) => a.applicationId === monthlyMeta.application_id);
    expect(monthlyAfter?.realised).toMatchObject({ amountMinor: '1696000', cancellationCount: 1 });

    // Contrast: annual subscription with the exact same distant endDate (2027-12-30) still closes at endDate.
    pretendBusinessToday(h.ctx.app, '2027-12-10');
    const annualSubId = await h.term({
      quantity: 5,
      unitPrice: '1200000',
      billingCycle: 'ANNUAL',
      startDate: '2026-12-31',
      endDate: '2027-12-30',
      noticeDeadline: '2027-12-15',
      autoRenew: false,
    });
    const annualMeta = await planMeta(annualSubId);

    await h.cancel({ subscriptionId: annualSubId, outcome: 'AS_DECIDED', closure }).expect(201);

    const annualLines = await h.ctx.sql.query<{ closed_on: string; closed_reason: string }>(
      `SELECT closed_on::text, closed_reason FROM subscription_lines WHERE subscription_id = $1`,
      [annualSubId],
    );
    expect(annualLines.rows).toEqual([{ closed_on: '2027-12-30', closed_reason: 'ENDED' }]);

    pretendBusinessToday(h.ctx.app, '2027-12-30');
    const onAnnualEnd = await readSummary(2027, h.finance);
    expect(onAnnualEnd.byApplication.find((a) => a.applicationId === annualMeta.application_id)).toBeUndefined();

    pretendBusinessToday(h.ctx.app, '2027-12-31');
    const afterAnnualEnd = await readSummary(2027, h.finance);
    expect(
      afterAnnualEnd.byApplication.find((a) => a.applicationId === annualMeta.application_id)?.realised,
    ).toMatchObject({ amountMinor: '6000000', cancellationCount: 1 });
  });

  it('VD-R1n: counts both ENDED lines of two applications on a cancelled subscription, excludes REMOVED line and cancelled renewal with nextSubscriptionId', async () => {
    const vendorName = h.unique('SuiteVendor');
    const app1 = await k2PlanOfVendor(vendorName, 'R1N-App1');
    const app2 = await k2PlanOfVendor(vendorName, 'R1N-App2');
    const app3 = await k2PlanOfVendor(vendorName, 'R1N-App3-Removed');

    const multiSubId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
      startDate: '2025-07-01',
      endDate: '2026-06-30',
      noticeDeadline: '2026-06-01',
      autoRenew: false,
      allowsMidTermReduction: false,
      lines: [
        { planId: app1.planId, quantity: 2, monthlyUnitPrice: { amount: '200000', currency: 'VND' } },
        { planId: app2.planId, quantity: 3, monthlyUnitPrice: { amount: '150000', currency: 'VND' } },
        { planId: app3.planId, quantity: 5, monthlyUnitPrice: { amount: '500000', currency: 'VND' } },
      ],
    });
    await h.ctx.sql.query(
      `UPDATE subscription_lines
          SET closed_on = '2026-06-30'::date,
              closed_reason = CASE WHEN plan_id = $2 THEN 'REMOVED' ELSE 'ENDED' END
        WHERE subscription_id = $1`,
      [multiSubId, app3.planId],
    );
    await h.ctx.sql.query(
      `INSERT INTO subscription_renewals (
         id, organization_id, subscription_id, state, notice_basis, notice_base_date,
         proposed_choice, proposed_by_employee_id, proposed_by_app_user_id,
         decided_choice, decided_by_employee_id, decided_by_app_user_id, decider_role,
         decided_at, decided_on, decided_after_deadline, execution_point, active_seats_at_decision, decision_snapshot,
         outcome, outcome_recorded_by_employee_id, outcome_recorded_by_app_user_id, outcome_recorded_at
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'OUTCOME_RECORDED', 'BY_END_DATE', '2026-06-30'::date,
         'CANCEL', $3, $4,
         'CANCEL', $3, $4, 'IT_ADMIN_IN_CHARGE',
         '2026-06-01T03:00:00Z', '2026-06-01'::date, false, 'AS_PLANNED', 10, '{}'::jsonb,
         'AS_DECIDED', $3, $4, '2026-06-05T03:00:00Z'
       )`,
      [h.seed.organizationId, multiSubId, h.it1.employeeId, h.it1.appUserId],
    );

    // Another cancelled renewal that already has next_subscription_id must be excluded.
    const subWithNextId = await h.term({
      quantity: 4,
      unitPrice: '3600000',
      billingCycle: 'ANNUAL',
      startDate: '2025-07-01',
      endDate: '2026-06-30',
      noticeDeadline: '2026-06-01',
    });
    const metaWithNext = await planMeta(subWithNextId);
    const successorId = await h.subscription(4, 'K2');
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET closed_on = '2026-06-30'::date, closed_reason = 'ENDED' WHERE subscription_id = $1`,
      [subWithNextId],
    );
    await h.ctx.sql.query(
      `INSERT INTO subscription_renewals (
         id, organization_id, subscription_id, state, notice_basis, notice_base_date,
         proposed_choice, proposed_by_employee_id, proposed_by_app_user_id,
         decided_choice, decided_by_employee_id, decided_by_app_user_id, decider_role,
         decided_at, decided_on, decided_after_deadline, execution_point, active_seats_at_decision, decision_snapshot,
         outcome, outcome_recorded_by_employee_id, outcome_recorded_by_app_user_id, outcome_recorded_at, next_subscription_id
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'OUTCOME_RECORDED', 'BY_END_DATE', '2026-06-30'::date,
         'CANCEL', $3, $4,
         'CANCEL', $3, $4, 'IT_ADMIN_IN_CHARGE',
         '2026-06-01T03:00:00Z', '2026-06-01'::date, false, 'AS_PLANNED', 4, '{}'::jsonb,
         'AS_DECIDED', $3, $4, '2026-06-05T03:00:00Z', $5
       )`,
      [h.seed.organizationId, subWithNextId, h.it1.employeeId, h.it1.appUserId, successorId],
    );

    pretendBusinessToday(h.ctx.app, '2026-07-05');
    const summary = await readSummary(2026, h.finance);
    expect(summary.byApplication.find((a) => a.applicationId === app1.applicationId)?.realised).toMatchObject({
      amountMinor: '4800000',
      cancellationCount: 1,
    });
    expect(summary.byApplication.find((a) => a.applicationId === app2.applicationId)?.realised).toMatchObject({
      amountMinor: '5400000',
      cancellationCount: 1,
    });
    expect(summary.byApplication.find((a) => a.applicationId === app3.applicationId)).toBeUndefined();
    expect(summary.byApplication.find((a) => a.applicationId === metaWithNext.application_id)).toBeUndefined();
  });

  it('VD-R1o: places recorded_on 31/12/2026 vs 01/01/2027 and a revocation completed 00:30 01/01/2027 VN (+07) each into exactly one year', async () => {
    const subId = await h.subscription(10, 'K2');
    const meta = await planMeta(subId);

    const insertAvoided = async (tag: string, amountMinor: number, recordedOn: string) => {
      const empId = await h.person(tag);
      const assignId = await insertAssignment({
        planId: meta.plan_id,
        subscriptionId: subId,
        employeeId: empId,
        account: `${tag.toLowerCase()}@company.test`,
      });
      const reqId = randomUUID();
      const taskId = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO provisioning_tasks (
           id, organization_id, request_id, assignment_id, kind, channel, status,
           created_by_app_user_id, claimed_by_app_user_id, claimed_at, completed_by_app_user_id, completed_at, evidence, max_attempts
         )
         VALUES (
           $1, $2, $3, $4, 'GRANT', 'MANUAL', 'COMPLETED',
           $5, $5, '2026-12-30T03:00:00Z', $5, '2026-12-30T03:00:00Z', 'from pool', 1
         )`,
        [taskId, h.seed.organizationId, reqId, assignId, h.it1.appUserId],
      );
      await h.ctx.sql.query(
        `INSERT INTO pool_grant_avoided_costs (
           organization_id, provisioning_task_id, assignment_id, request_id, plan_id,
           provisioning_type, months, unit_minor, amount_minor, currency, recorded_on
         )
         VALUES ($1, $2, $3, $4, $5, 'K2', 1, $6, $6, 'VND', $7::date)`,
        [h.seed.organizationId, taskId, assignId, reqId, meta.plan_id, amountMinor, recordedOn],
      );
    };

    await insertAvoided('R1O-2026', 1_100_000, '2026-12-31');
    await insertAvoided('R1O-2027', 2_200_000, '2027-01-01');

    // 2027-01-01 00:30 Asia/Ho_Chi_Minh = 2026-12-31T17:30:00Z -> must belong to 2027 only.
    const empRev = await h.person('R1O-REV');
    const revAssignId = await insertAssignment({
      planId: meta.plan_id,
      subscriptionId: subId,
      employeeId: empRev,
      account: 'r1o-rev@company.test',
    });
    await insertCompletedRevoke(revAssignId, '2026-12-31T17:30:00Z');

    pretendBusinessToday(h.ctx.app, '2027-02-01');
    const y2026 = await readSummary(2026, h.finance);
    const y2027 = await readSummary(2027, h.finance);

    const row2026 = y2026.byApplication.find((a) => a.applicationId === meta.application_id);
    const row2027 = y2027.byApplication.find((a) => a.applicationId === meta.application_id);
    expect(row2026?.avoided).toEqual({ amountMinor: '1100000', grantCount: 1, unpricedCount: 0 });
    expect(row2026?.reclaimedSeats).toBe(0);
    expect(row2027?.avoided).toEqual({ amountMinor: '2200000', grantCount: 1, unpricedCount: 0 });
    expect(row2027?.reclaimedSeats).toBe(1);
  });

  it('VD-R1p: counts only completed K2 REVOKE tasks (excludes completed GRANT and incomplete REVOKE) at both top-level and byApplication', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-01');
    const before = await readSummary(2026, h.finance);

    const subId = await h.subscription(10, 'K2');
    const meta = await planMeta(subId);

    // 1. Completed K2 GRANT task in 2026 -> must NOT count in reclaimedSeats.
    const empGrant = await h.person('R1P-GRANT');
    const grantAssign = await insertAssignment({
      planId: meta.plan_id,
      subscriptionId: subId,
      employeeId: empGrant,
      account: 'r1p-grant@company.test',
    });
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (
         id, organization_id, request_id, assignment_id, kind, channel, status,
         created_by_app_user_id, claimed_by_app_user_id, claimed_at, completed_by_app_user_id, completed_at, evidence, max_attempts
       )
       VALUES (
         gen_random_uuid(), $1, gen_random_uuid(), $2, 'GRANT', 'MANUAL', 'COMPLETED',
         $3, $3, '2026-06-10T05:00:00Z', $3, '2026-06-10T05:00:00Z', 'granted', 1
       )`,
      [h.seed.organizationId, grantAssign, h.it1.appUserId],
    );

    // 2. Incomplete (IN_PROGRESS) K2 REVOKE task in 2026 -> must NOT count in reclaimedSeats.
    const empOpen = await h.person('R1P-OPEN');
    const openAssign = await insertAssignment({
      planId: meta.plan_id,
      subscriptionId: subId,
      employeeId: empOpen,
      account: 'r1p-open@company.test',
    });
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (
         id, organization_id, assignment_id, kind, channel, status, revocation_source,
         created_by_app_user_id, claimed_by_app_user_id, claimed_at, created_at, max_attempts
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'REVOKE', 'MANUAL', 'IN_PROGRESS', 'GHOST_SEAT'::"RevocationSource",
         $3, $3, '2026-06-11T05:00:00Z', '2026-06-11T05:00:00Z', 1
       )`,
      [h.seed.organizationId, openAssign, h.it1.appUserId],
    );

    // 3. Completed K2 REVOKE task in 2026 -> MUST count as 1.
    const empDone = await h.person('R1P-DONE');
    const doneAssign = await insertAssignment({
      planId: meta.plan_id,
      subscriptionId: subId,
      employeeId: empDone,
      account: 'r1p-done@company.test',
    });
    await insertCompletedRevoke(doneAssign, '2026-06-12T05:00:00Z');

    const after = await readSummary(2026, h.finance);
    expect(after.reclaimedSeats).toBe(before.reclaimedSeats + 1);
    const row = after.byApplication.find((a) => a.applicationId === meta.application_id);
    expect(row?.reclaimedSeats).toBe(1);
  });

  it('VD-R1q: rejects future year with 422 via real API and aggregates real plan_usage_rates 6/8 + 2/12 = 40% while excluding zero-denominator plan', async () => {
    pretendBusinessToday(h.ctx.app, '2026-09-01');

    const futureRes = await request(h.server())
      .get('/api/v1/savings-summary?year=2027')
      .set(h.as(h.finance))
      .expect(422);
    expect(h.codeOf(futureRes)).toBe('VALIDATION_ERROR');

    await h.ctx.sql.query(`DELETE FROM plan_usage_rates WHERE organization_id = $1`, [h.seed.organizationId]);

    const subA = await h.subscription(8, 'K2');
    const metaA = await planMeta(subA);
    const subB = await h.subscription(12, 'K2');
    const metaB = await planMeta(subB);
    // Plan with no active subscription -> purchasedSeats = 0 (must be excluded from numerator, denominator, and assessedOn).
    const zeroApp = await k2PlanOfVendor(h.unique('ZeroVendor'), 'R1Q-Zero');

    await insertUsageRate(metaA.plan_id, 6, 8, '2026-08-30');
    await insertUsageRate(metaB.plan_id, 2, 12, '2026-08-31');
    await insertUsageRate(zeroApp.planId, 5, 5, '2026-09-01');

    const summary = await readSummary(2026, h.finance);
    expect(summary.kpi3).toEqual({
      percent: 40,
      activeSeats: 8,
      purchasedSeats: 20,
      assessedOn: '2026-08-31',
    });
    expect(summary.byApplication.find((a) => a.applicationId === metaA.application_id)?.kpi3).toEqual({
      percent: 75,
      activeSeats: 6,
      purchasedSeats: 8,
      assessedOn: '2026-08-30',
    });
    expect(summary.byApplication.find((a) => a.applicationId === metaB.application_id)?.kpi3).toEqual({
      percent: 16.7,
      activeSeats: 2,
      purchasedSeats: 12,
      assessedOn: '2026-08-31',
    });
    expect(summary.byApplication.find((a) => a.applicationId === zeroApp.applicationId)).toBeUndefined();
  });
});
