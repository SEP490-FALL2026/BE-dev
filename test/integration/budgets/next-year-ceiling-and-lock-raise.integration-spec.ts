import request from 'supertest';
import { GroupHarness } from '../../support/group-harness';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';

const h = new GroupHarness();
const M = 1_000_000;

interface NextYearBudgetView {
  year: number;
  ceilingRemainingAfter: { amount: string; currency: string } | null;
  ceilingWarning: boolean;
}

/**
 * SPEC 1.7 §4.2.5 (VD-17c, VD-17d, MUT-14, MUT-15, MUT-24):
 * - Spend approver view warns (soft) when next-year cycle ceiling - sharedPoolReserve - Σ APPROVED - Σ other PENDING - this < 0.
 * - Finance may PATCH annualCeiling alone (with reason) even when cycle is LOCKED (all departments approved), up to Σ APPROVED + sharedPoolReserve.
 */
describe('next-year ceiling warning & post-LOCKED ceiling raise (SPEC §4.2.5, VD-17c, VD-17d)', () => {
  const setDay = (day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  afterEach(() => jest.restoreAllMocks());

  const makeUnit = async (code: string) => {
    const unit = await h.departmentWithHead(code);
    await h.ctx.sql.query(
      `UPDATE employees SET hire_date = '2020-01-01' WHERE id IN (SELECT employee_id FROM employee_placements WHERE department_id = $1)`,
      [unit.department.id],
    );
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2020-01-01' WHERE department_id = $1`, [
      unit.department.id,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = '2020-01-01' WHERE department_id = $1`, [
      unit.department.id,
    ]);
    await h.budgetFor(unit, { total: 10_000 * M });

    return unit;
  };

  const planAtMonthly = async (monthly: number): Promise<string> => {
    const sub = await h.subscription(100, 'K2', { monthlyPrice: String(monthly) });

    return h.planOf(sub);
  };

  const pendingNineMonth = async (unit: Awaited<ReturnType<typeof makeUnit>>, monthly: number) => {
    setDay(dayOfTestYear('06-01', h.year));
    const planId = await planAtMonthly(monthly);
    const sent = await h.sent(unit.member, planId, { termMonths: 9 });
    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([sent.id], unit.head.account).expect(201);

    return sent.id;
  };

  const approveAllActiveDepartmentsFor = async (year: number) => {
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (
         id, organization_id, cost_center_id, year, number, kind, state, origin,
         base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_at, sent_by_employee_id
       )
       SELECT gen_random_uuid(), cc.organization_id, cc.id, $1, 1, 'INITIAL', 'APPROVED', 'ADJUSTMENT',
              0, 0, 0, 'VND', $2, now(), $2
         FROM cost_centers cc
        WHERE cc.kind = 'UNIT' AND cc.status = 'ACTIVE'
          AND NOT EXISTS (
            SELECT 1 FROM budget_versions v
             WHERE v.cost_center_id = cc.id AND v.year = $1
          )`,
      [year, h.finance.employeeId],
    );
  };

  it('VD-17c & VD-17d (MUT-15, MUT-24): warns on ceiling breach without blocking approval, and allows ceiling-only raise past LOCKED up to carriedOver + reserve', async () => {
    const u1 = await makeUnit('CEIL-1');
    const u2 = await makeUnit('CEIL-2');

    // Set 2027 cycle: ceiling 1,000,000,000, reserve 100,000,000
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET annual_ceiling_minor = $2, shared_pool_reserve_minor = $3 WHERE year = $1`,
      [h.next, 1_000 * M, 100 * M],
    );

    // Approve 9-month K2 request (440M/mo -> 2 months in 2027 = 880,000,000 APPROVED)
    const req880 = await pendingNineMonth(u1, 440 * M);
    await h.decideSpend(req880, { decision: 'APPROVE' }, h.boss.account).expect(200);

    // VD-17c: pending 9-month request (15M/mo -> 2 months in 2027 = 30,000,000)
    const req30 = await pendingNineMonth(u2, 15 * M);
    const view = h.dataOf<{ spendApproval: { nextYearBudget: NextYearBudgetView | null } }>(
      await h.approvalOf(req30, h.boss.account).expect(200),
    ).spendApproval.nextYearBudget;

    expect(view).toMatchObject({
      year: h.next,
      ceilingWarning: true,
      ceilingRemainingAfter: { amount: '-10000000', currency: 'VND' },
    });
    // Soft warning: approving still succeeds!
    await h.decideSpend(req30, { decision: 'APPROVE' }, h.boss.account).expect(200);

    // Add 40M more APPROVED into 2027 (20M/mo * 2) -> Σ APPROVED = 880 + 30 + 40 = 950,000,000
    const u3 = await makeUnit('CEIL-3');
    const req40 = await pendingNineMonth(u3, 20 * M);
    await h.decideSpend(req40, { decision: 'APPROVE' }, h.boss.account).expect(200);

    // VD-17d: lock cycle 2027 with all active departments approved (submissionDeadline < today)
    await approveAllActiveDepartmentsFor(h.next);
    await h.ctx.sql.query(
      `UPDATE budget_cycles
          SET opened_at = COALESCE(opened_at, now()),
              submission_deadline = $1::date,
              decision_deadline = $2::date
        WHERE year = $3`,
      [dayOfTestYear('05-31', h.year), dayOfTestYear('06-10', h.year), h.next],
    );
    setDay(dayOfTestYear('06-01', h.year));

    const patchCycle = (body: object) =>
      request(h.server()).patch(`/api/v1/budget-cycles/${h.next}`).set(h.as(h.finance)).send(body);

    // Attempt 1: raise ceiling alone to 1,050,000,000 (= 950M + 100M) with reason -> 200 + audit BUDGET_CYCLE.UPDATED
    const ok = await patchCycle({
      annualCeiling: h.money(1_050 * M),
      reason: 'Cover approved carried-over commitments',
    }).expect(200);
    expect(h.dataOf<{ annualCeiling: { amount: string } }>(ok).annualCeiling.amount).toBe(String(1_050 * M));

    const audit = (
      await h.ctx.sql.query<{
        before: { annualCeilingMinor: string };
        after: { annualCeilingMinor: string; reason: string };
      }>(
        `SELECT before, after FROM audit_events WHERE action = 'BUDGET_CYCLE.UPDATED' ORDER BY occurred_at DESC LIMIT 1`,
      )
    ).rows[0];
    expect(audit).toMatchObject({
      before: { annualCeilingMinor: String(1_000 * M) },
      after: {
        annualCeilingMinor: String(1_050 * M),
        reason: 'Cover approved carried-over commitments',
      },
    });

    // Attempt 2 (MUT-15): raise ceiling above 1,050,000,000 to 1,060,000,000 -> 409 BUDGET_CYCLE.LOCKED
    // Reset ceiling to 1,000M first so ceiling < 1,050M still holds while newCeiling 1,060M exceeds upper bound 1,050M!
    await h.ctx.sql.query(`UPDATE budget_cycles SET annual_ceiling_minor = $1 WHERE year = $2`, [1_000 * M, h.next]);
    const tooHigh = await patchCycle({ annualCeiling: h.money(1_060 * M), reason: 'Above floor' }).expect(409);
    expect(h.codeOf(tooHigh)).toBe('BUDGET_CYCLE.LOCKED');

    // Attempt 3 (MUT-24): change ceiling AND submissionDeadline together -> 409 BUDGET_CYCLE.LOCKED
    const mixed = await patchCycle({
      annualCeiling: h.money(1_050 * M),
      submissionDeadline: dayOfTestYear('06-20', h.year),
      reason: 'Ceiling plus deadline',
    }).expect(409);
    expect(h.codeOf(mixed)).toBe('BUDGET_CYCLE.LOCKED');
  });
});
