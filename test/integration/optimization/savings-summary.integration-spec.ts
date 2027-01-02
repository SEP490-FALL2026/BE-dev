import { randomUUID } from 'node:crypto';
import request from 'supertest';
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

function collectPrimitives(value: unknown): Array<string | number> {
  if (typeof value === 'string' || typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(collectPrimitives);
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectPrimitives);
  return [];
}

/**
 * SPEC R1 (`GET /api/v1/savings-summary`): end-to-end integration tests on real PostgreSQL covering
 * `VD-R1e`, `VD-R1a`, `VD-R1c`, `VD-R1d`, `VD-R1g`, `VD-R1h`, and `VD-R1i`.
 */
describe('annual savings summary report (integration, real PostgreSQL, R1)', () => {
  const h = new RenewalHarness();
  let ruleRunId: string;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO ghost_seat_rule_runs (organization_id, rule_set, period_key, status, finished_at)
       VALUES ($1, 'G3_G4', $2, 'COMPLETED', now())
       RETURNING id`,
      [h.seed.organizationId, `r1-seed-${randomUUID()}`],
    );
    ruleRunId = rows[0].id;
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await h.stop();
  });

  const readSummary = async (year: number, account = h.boss.account): Promise<SavingsSummaryWire> => {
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
    subscriptionId: string | null;
    employeeId: string;
    account: string;
    isK1?: boolean;
  }): Promise<string> => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
         personal_commitment_months, billing_anchor_on, created_by_app_user_id
       )
       VALUES (
         gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4,
         $5, lower($5), '2026-01-05', 'ACTUAL',
         $6, $7::date, $8
       )
       RETURNING id`,
      [
        h.seed.organizationId,
        input.planId,
        input.subscriptionId,
        input.employeeId,
        input.account,
        input.isK1 ? 1 : null,
        input.isK1 ? '2026-01-05' : null,
        h.it1.appUserId,
      ],
    );
    return rows[0].id;
  };

  const insertCompletedRevoke = async (input: {
    assignmentId: string;
    source: string;
    completedAt: string;
    isK1?: boolean;
  }): Promise<string> => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO provisioning_tasks (
         id, organization_id, assignment_id, kind, channel, status, revocation_source, completion,
         paid_through_on, access_state, access_cut_on,
         created_by_app_user_id, claimed_by_app_user_id, claimed_at, completed_by_app_user_id, completed_at, evidence, max_attempts
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'REVOKE', 'MANUAL', 'COMPLETED', $3::"RevocationSource", $4::"RevocationCompletion",
         $5::date, $6::"AccessState", $7::date,
         $8, $8, $9::timestamptz, $8, $9::timestamptz, 'revoked', 1
       )
       RETURNING id`,
      [
        h.seed.organizationId,
        input.assignmentId,
        input.source,
        input.isK1 ? 'RENEWAL_CANCELLED' : 'ACCOUNT_REMOVED',
        input.isK1 ? '2026-07-31' : null,
        input.isK1 ? 'CUT' : null,
        input.isK1 ? '2026-07-20' : null,
        h.it1.appUserId,
        input.completedAt,
      ],
    );
    return rows[0].id;
  };

  const insertRecommendation = async (input: {
    applicationId: string;
    planId: string;
    subscriptionId: string;
    assignmentId: string;
    employeeId: string;
    amountMinor: string;
    realisableOn: string;
  }): Promise<string> => {
    const id = randomUUID();
    const evidence = {
      group: 'G4',
      employeeId: input.employeeId,
      planId: input.planId,
      sources: [],
      matchMethod: 'EXACT_EMAIL',
      activityStatus: 'INACTIVE',
      lastActiveDate: '2026-01-10',
      inactiveDays: 95,
      coverageDays: 95,
      thresholds: { values: { monitor: 30, review: 60, action: 90 }, origin: 'DEFAULT' },
      confidence: { level: 'HIGH', reasons: [] },
      labels: [],
      timeBound: null,
      potentialSaving: {
        monthlyAmountMinor: input.amountMinor,
        amountAtPointMinor: input.amountMinor,
        currency: 'VND',
        realisableOn: input.realisableOn,
        realisableAt: 'RENEWAL',
      },
    };
    await h.ctx.sql.query(
      `INSERT INTO ghost_seat_recommendations (
         id, organization_id, "group", state, tier, application_id, plan_id, subscription_id,
         assignment_id, seat_chain_id, employee_id, evidence, created_run_id,
         confidence, activity_status, last_active_date, inactive_days
       )
       VALUES (
         $1, $2, 'G4', 'OPEN', 'ACTION', $3, $4, $5,
         $6, $6, $7, $8::jsonb, $9,
         'HIGH', 'INACTIVE', '2026-01-10'::date, 95
       )`,
      [
        id,
        h.seed.organizationId,
        input.applicationId,
        input.planId,
        input.subscriptionId,
        input.assignmentId,
        input.employeeId,
        JSON.stringify(evidence),
        ruleRunId,
      ],
    );
    return id;
  };

  it('VD-R1e: empty year with no usage rates returns 0 VND, 0 counts, and null kpi3 (never 0)', async () => {
    pretendBusinessToday(h.ctx.app, '2026-06-15');
    const summary = await readSummary(2026, h.finance);

    expect(summary).toEqual({
      asOf: '2026-06-15',
      year: 2026,
      currency: 'VND',
      potential: { amountMinor: '0', recommendationCount: 0, unpricedCount: 0, earliestOn: null },
      avoided: { amountMinor: '0', grantCount: 0, unpricedCount: 0 },
      realised: { amountMinor: '0', renewalCount: 0, cancellationCount: 0, unpricedCount: 0 },
      reclaimedSeats: 0,
      cancelledPersonalPlans: 0,
      kpi3: null,
      byApplication: [],
    });
  });

  it('VD-R1a: Spending Approver reads potential 22.5M, avoided 4.5M, realised 61.5M separately and no field equals any 2- or 3-way sum', async () => {
    pretendBusinessToday(h.ctx.app, '2026-06-15');
    const subId = await h.subscription(20, 'K2');
    const meta = await planMeta(subId);
    const empId = await h.person('R1A-1');
    const assignId = await insertAssignment({
      planId: meta.plan_id,
      subscriptionId: subId,
      employeeId: empId,
      account: 'r1a@company.test',
    });

    // Potential = 22.500.000
    const recId = await insertRecommendation({
      applicationId: meta.application_id,
      planId: meta.plan_id,
      subscriptionId: subId,
      assignmentId: assignId,
      employeeId: empId,
      amountMinor: '22500000',
      realisableOn: '2026-12-31',
    });

    // Avoided = 4.500.000
    const reqId = randomUUID();
    const grantTaskId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (
         id, organization_id, request_id, assignment_id, kind, channel, status,
         created_by_app_user_id, claimed_by_app_user_id, claimed_at, completed_by_app_user_id, completed_at, evidence, max_attempts
       )
       VALUES (
         $1, $2, $3, $4, 'GRANT', 'MANUAL', 'COMPLETED',
         $5, $5, '2026-03-10T03:00:00Z', $5, '2026-03-10T03:00:00Z', 'from pool', 1
       )`,
      [grantTaskId, h.seed.organizationId, reqId, assignId, h.it1.appUserId],
    );
    await h.ctx.sql.query(
      `INSERT INTO pool_grant_avoided_costs (
         organization_id, provisioning_task_id, assignment_id, request_id, plan_id,
         provisioning_type, months, unit_minor, amount_minor, currency, recorded_on
       )
       VALUES ($1, $2, $3, $4, $5, 'K2', 9, 500000, 4500000, 'VND', '2026-03-10'::date)`,
      [h.seed.organizationId, grantTaskId, assignId, reqId, meta.plan_id],
    );

    // Realised = 61.500.000 via subscription_renewals
    const nextSubId = await h.subscription(10, 'K2');
    await h.ctx.sql.query(
      `INSERT INTO subscription_renewals (
         id, organization_id, subscription_id, state, notice_basis, notice_base_date,
         proposed_choice, proposed_quantity, proposed_by_employee_id, proposed_by_app_user_id,
         decided_choice, decided_quantity, decided_by_employee_id, decided_by_app_user_id, decider_role,
         decided_at, decided_on, decided_after_deadline, execution_point, active_seats_at_decision, decision_snapshot,
         outcome, outcome_recorded_by_employee_id, outcome_recorded_by_app_user_id,
         outcome_recorded_at, next_subscription_id,
         realised_savings_minor, realised_savings_currency, realised_savings_recorded_at, realised_savings_invoice_id
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'OUTCOME_RECORDED', 'BY_END_DATE', '2026-04-01'::date,
         'REDUCE', 10, $3, $4,
         'REDUCE', 10, $3, $4, 'IT_ADMIN_IN_CHARGE',
         '2026-04-01T03:00:00Z', '2026-04-01'::date, false, 'AS_PLANNED', 10, '{}'::jsonb,
         'AS_DECIDED', $3, $4,
         '2026-04-01T04:00:00Z', $5,
         61500000, 'VND', '2026-04-05T03:00:00Z', gen_random_uuid()
       )`,
      [h.seed.organizationId, subId, h.it1.employeeId, h.it1.appUserId, nextSubId],
    );

    const summary = await readSummary(2026, h.boss.account);
    expect(summary.potential).toEqual({
      amountMinor: '22500000',
      recommendationCount: 1,
      unpricedCount: 0,
      earliestOn: '2026-12-31',
    });
    expect(summary.avoided).toEqual({ amountMinor: '4500000', grantCount: 1, unpricedCount: 0 });
    expect(summary.realised).toEqual({
      amountMinor: '61500000',
      renewalCount: 1,
      cancellationCount: 0,
      unpricedCount: 0,
    });

    const forbidden = new Set(['88500000', '84000000', '66000000', '27000000', 88500000, 84000000, 66000000, 27000000]);
    for (const val of collectPrimitives(summary)) {
      expect(forbidden.has(val)).toBe(false);
    }

    // Close recId so subsequent tests start cleanly for potential checks.
    await h.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET state = 'CLOSED', close_reason = 'KEPT', closed_at = now() WHERE id = $1`,
      [recId],
    );
  });

  it('VD-R1c: revoking 5 K2 seats increases reclaimedSeats by 5 while realised stays unchanged', async () => {
    pretendBusinessToday(h.ctx.app, '2026-06-15');
    const before = await readSummary(2026, h.it1);
    const subId = await h.subscription(10, 'K2');
    const meta = await planMeta(subId);

    for (let i = 1; i <= 5; i += 1) {
      const empId = await h.person(`R1C-${i}`);
      const assignId = await insertAssignment({
        planId: meta.plan_id,
        subscriptionId: subId,
        employeeId: empId,
        account: `r1c-${i}@company.test`,
      });
      await insertCompletedRevoke({
        assignmentId: assignId,
        source: 'GHOST_SEAT',
        completedAt: '2026-05-10T05:00:00Z',
      });
    }

    const after = await readSummary(2026, h.it1);
    expect(after.reclaimedSeats).toBe(before.reclaimedSeats + 5);
    expect(after.realised).toEqual(before.realised);
  });

  it('VD-R1d: cancelled annual subscription (10 seats x 250k x 12m, ended 31/07/2026) adds 0 on 31/07 and 30,000,000 VND on 01/08', async () => {
    const subId = await h.term({
      quantity: 10,
      unitPrice: '3000000',
      billingCycle: 'ANNUAL',
      startDate: '2025-08-01',
      endDate: '2026-07-31',
      noticeDeadline: '2026-07-01',
    });
    const meta = await planMeta(subId);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET commitment_term_months = 12, monthly_unit_price_minor = 250000 WHERE id = $1`,
      [subId],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines
          SET monthly_unit_price_minor = 250000, closed_on = '2026-07-31', closed_reason = 'ENDED'
        WHERE subscription_id = $1`,
      [subId],
    );

    await h.ctx.sql.query(
      `INSERT INTO subscription_renewals (
         id, organization_id, subscription_id, state, notice_basis, notice_base_date,
         proposed_choice, proposed_by_employee_id, proposed_by_app_user_id,
         decided_choice, decided_by_employee_id, decided_by_app_user_id, decider_role,
         decided_at, decided_on, decided_after_deadline, execution_point, active_seats_at_decision, decision_snapshot,
         outcome, outcome_recorded_by_employee_id, outcome_recorded_by_app_user_id,
         outcome_recorded_at
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'OUTCOME_RECORDED', 'BY_END_DATE', '2026-07-31'::date,
         'CANCEL', $3, $4,
         'CANCEL', $3, $4, 'IT_ADMIN_IN_CHARGE',
         '2026-07-01T03:00:00Z', '2026-07-01'::date, false, 'AS_PLANNED', 10, '{}'::jsonb,
         'AS_DECIDED', $3, $4,
         '2026-07-05T03:00:00Z'
       )`,
      [h.seed.organizationId, subId, h.it1.employeeId, h.it1.appUserId],
    );

    pretendBusinessToday(h.ctx.app, '2026-07-31');
    const onLastDay = await readSummary(2026, h.finance);
    const appOnLast = onLastDay.byApplication.find((a) => a.applicationId === meta.application_id);
    expect(appOnLast?.realised.cancellationCount ?? 0).toBe(0);
    expect(appOnLast?.realised.amountMinor ?? '0').toBe('0');

    pretendBusinessToday(h.ctx.app, '2026-08-01');
    const dayAfter = await readSummary(2026, h.finance);
    expect(BigInt(dayAfter.realised.amountMinor) - BigInt(onLastDay.realised.amountMinor)).toBe(30_000_000n);
    expect(dayAfter.realised.cancellationCount).toBe(onLastDay.realised.cancellationCount + 1);
    const appAfter = dayAfter.byApplication.find((a) => a.applicationId === meta.application_id);
    expect(appAfter?.realised).toMatchObject({ amountMinor: '30000000', cancellationCount: 1 });
  });

  it('VD-R1g: closing a 375,000 VND recommendation after revocation removes it from potential without auto-increasing realised', async () => {
    pretendBusinessToday(h.ctx.app, '2026-08-15');
    const subId = await h.subscription(5, 'K2');
    const meta = await planMeta(subId);
    const empId = await h.person('R1G-1');
    const assignId = await insertAssignment({
      planId: meta.plan_id,
      subscriptionId: subId,
      employeeId: empId,
      account: 'r1g@company.test',
    });
    const recId = await insertRecommendation({
      applicationId: meta.application_id,
      planId: meta.plan_id,
      subscriptionId: subId,
      assignmentId: assignId,
      employeeId: empId,
      amountMinor: '375000',
      realisableOn: '2026-09-01',
    });

    const before = await readSummary(2026, h.finance);
    expect(BigInt(before.potential.amountMinor)).toBeGreaterThanOrEqual(375_000n);

    // Complete revocation and close recommendation as ACCEPTED.
    await insertCompletedRevoke({
      assignmentId: assignId,
      source: 'GHOST_SEAT',
      completedAt: '2026-08-15T05:00:00Z',
    });
    await h.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET state = 'CLOSED', close_reason = 'ACCEPTED', closed_at = now() WHERE id = $1`,
      [recId],
    );

    const after = await readSummary(2026, h.finance);
    expect(BigInt(before.potential.amountMinor) - BigInt(after.potential.amountMinor)).toBe(375_000n);
    expect(after.realised).toEqual(before.realised);
  });

  it('VD-R1h: counts 2 completed K1 revocations, excludes TIME_LIMITED_EXPIRY and PLAN_SWITCH, and leaves realised unchanged', async () => {
    pretendBusinessToday(h.ctx.app, '2026-08-15');
    const before = await readSummary(2026, h.finance);
    const k1PlanId = await h.plan('K1');

    const sources = ['RETURN', 'DEPARTURE', 'TIME_LIMITED_EXPIRY', 'PLAN_SWITCH'] as const;
    for (let i = 0; i < sources.length; i += 1) {
      const empId = await h.person(`R1H-${i}`);
      const assignId = await insertAssignment({
        planId: k1PlanId,
        subscriptionId: null,
        employeeId: empId,
        account: `r1h-${i}@company.test`,
        isK1: true,
      });
      await insertCompletedRevoke({
        assignmentId: assignId,
        source: sources[i],
        completedAt: '2026-07-20T05:00:00Z',
        isK1: true,
      });
    }

    const after = await readSummary(2026, h.finance);
    expect(after.cancelledPersonalPlans).toBe(before.cancelledPersonalPlans + 2);
    expect(after.realised).toEqual(before.realised);
  });

  it('VD-R1i: monthly cancelled subscription (4 seats x 100k, no endDate, line closed 31/12/2026) counts 0 in 2026 and 400,000 VND (count 1) in 2027 when read on 02/01/2027', async () => {
    const subId = await h.term({
      quantity: 4,
      unitPrice: '100000',
      billingCycle: 'MONTHLY',
      startDate: '2026-12-01',
      renewalDate: '2026-12-31',
    });
    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET commitment_term_months = 1, end_date = NULL, monthly_unit_price_minor = 100000
        WHERE id = $1`,
      [subId],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines
          SET monthly_unit_price_minor = 100000, closed_on = '2026-12-31', closed_reason = 'ENDED'
        WHERE subscription_id = $1`,
      [subId],
    );
    await h.ctx.sql.query(
      `INSERT INTO subscription_renewals (
         id, organization_id, subscription_id, state, notice_basis, notice_base_date,
         proposed_choice, proposed_by_employee_id, proposed_by_app_user_id,
         decided_choice, decided_by_employee_id, decided_by_app_user_id, decider_role,
         decided_at, decided_on, decided_after_deadline, execution_point, active_seats_at_decision, decision_snapshot,
         outcome, outcome_recorded_by_employee_id, outcome_recorded_by_app_user_id,
         outcome_recorded_at
       )
       VALUES (
         gen_random_uuid(), $1, $2, 'OUTCOME_RECORDED', 'BY_RENEWAL_DATE', '2026-12-31'::date,
         'CANCEL', $3, $4,
         'CANCEL', $3, $4, 'IT_ADMIN_IN_CHARGE',
         '2026-12-20T03:00:00Z', '2026-12-20'::date, false, 'AS_PLANNED', 4, '{}'::jsonb,
         'AS_DECIDED', $3, $4,
         '2026-12-22T03:00:00Z'
       )`,
      [h.seed.organizationId, subId, h.it1.employeeId, h.it1.appUserId],
    );

    pretendBusinessToday(h.ctx.app, '2027-01-02');
    const meta = await planMeta(subId);
    const y2026 = await readSummary(2026, h.finance);
    const app2026 = y2026.byApplication.find((a) => a.applicationId === meta.application_id);
    expect(app2026?.realised.cancellationCount ?? 0).toBe(0);
    expect(app2026?.realised.amountMinor ?? '0').toBe('0');

    const y2027 = await readSummary(2027, h.finance);
    expect(y2027.realised).toEqual({
      amountMinor: '400000',
      renewalCount: 0,
      cancellationCount: 1,
      unpricedCount: 0,
    });
  });
});
