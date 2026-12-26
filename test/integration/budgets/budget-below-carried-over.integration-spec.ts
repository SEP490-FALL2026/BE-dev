import request from 'supertest';
import { adjustmentCalls } from '../../support/adjustment-calls';
import { issueVersions } from '../../support/budget-issuance';
import { InvoiceHarness } from '../../support/invoice-harness';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';

const h = new InvoiceHarness();
const adj = adjustmentCalls(h);
const M = 1_000_000;

interface VersionWire {
  id: string;
  base: { amount: string };
  reserve: { amount: string };
  carriedOverNextYear: { amount: string };
  belowCarriedOver: boolean;
  carriedOverShortfall: { amount: string };
}

interface CarriedOverPageWire {
  items: { requestId: string; group: string; amount: { amount: string } }[];
  pagination: { totalItems: number };
  totals: { approved: { amount: string }; pendingSpend: { amount: string } };
}

/**
 * SPEC 1.7 §4.2.3–4.2.4, §5 (VD-11, VD-13, VD-14, VD-15, VD-15b, MUT-8):
 * Blocks version creation/edit/adjustment-creation when base + reserve < carriedOver (422 BUDGET.BELOW_CARRIED_OVER),
 * keeps the red flag when carriedOver grows after approval, and exposes GET /budget-cycles/:year/carried-over.
 */
describe('BUDGET.BELOW_CARRIED_OVER & reconciliation route (SPEC §4.2.3–4.2.4, VD-11..VD-15b)', () => {
  let subscriptionId: string;
  let planId: string;
  let plan300kId: string;

  const setDay = (day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    subscriptionId = await h.subscription(100);
    planId = await h.planOf(subscriptionId);
    const sub300k = await h.subscription(100, 'K2', { monthlyPrice: '300000' });
    plan300kId = await h.planOf(sub300k);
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
    await h.budgetFor(unit, { total: 100 * M });

    return unit;
  };

  const approveNineMonthK2 = async (
    unit: Awaited<ReturnType<typeof makeUnit>>,
    requester = unit.member,
    targetPlanId = planId,
  ) => {
    setDay(dayOfTestYear('06-01', h.year));
    const sent = await h.sent(requester, targetPlanId, { termMonths: 9 });
    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([sent.id], unit.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return sent.id;
  };

  const versionCountOf = async (costCenterId: string, year: number): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM budget_versions WHERE cost_center_id = $1 AND year = $2`,
          [costCenterId, year],
        )
      ).rows[0].n,
    );

  it('VD-11 & VD-13: refuses version below carriedOver with 422 and fills omitted base with carriedOver (2,000,000)', async () => {
    const unit = await makeUnit('BCO-11');
    const requestId = await approveNineMonthK2(unit);
    const proposal = await h.budgetProposed(unit.head, unit.department.unitId, 10 * M, h.next);

    // VD-11: base 1,500,000 + reserve 0 < 2,000,000 -> 422 BUDGET.BELOW_CARRIED_OVER; nothing written
    const refused = await h
      .createVersion({ proposalId: proposal.id, base: h.money(1_500_000), reserve: h.money(0) })
      .expect(422);
    expect(h.codeOf(refused)).toBe('BUDGET.BELOW_CARRIED_OVER');
    expect(h.detailsOf(refused)).toEqual({
      carriedOverMinor: '2000000',
      totalMinor: '1500000',
      shortfallMinor: '500000',
    });
    expect(await versionCountOf(unit.department.unitId, h.next)).toBe(0);

    // VD-13: omit base -> auto-filled to carriedOver (2,000,000)
    const created = h.dataOf<{ version: VersionWire }>(
      await h.createVersion({ proposalId: proposal.id }).expect(201),
    ).version;
    expect(created.base.amount).toBe('2000000');
    expect(created.carriedOverNextYear.amount).toBe('2000000');
    expect(created.belowCarriedOver).toBe(false);

    // Reconciliation route totals match carriedOverNextYear
    const page = h.dataOf<CarriedOverPageWire>(
      await request(h.server())
        .get(`/api/v1/budget-cycles/${h.next}/carried-over?costCenterId=${unit.department.unitId}`)
        .set(h.as(h.finance))
        .expect(200),
    );
    expect(page.items).toEqual([
      expect.objectContaining({ requestId, group: 'APPROVED', amount: { amount: '2000000', currency: 'VND' } }),
    ]);
    expect(page.totals.approved.amount).toBe('2000000');
    expect(page.totals.pendingSpend.amount).toBe('0');
  });

  it('VD-14 & VD-15: red flag rises when carriedOver grows after approval; editing draft below new 2,600,000 is refused with 422', async () => {
    const unit = await makeUnit('BCO-14');
    await approveNineMonthK2(unit);
    const proposal = await h.budgetProposed(unit.head, unit.department.unitId, 10 * M, h.next);
    const v1 = h.dataOf<{ version: VersionWire }>(
      await h.createVersion({ proposalId: proposal.id, base: h.money(2_000_000), reserve: h.money(0) }).expect(201),
    ).version;
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET submission_deadline = $1::date, decision_deadline = $2::date WHERE year = $3`,
      [dayOfTestYear('05-31', h.year), dayOfTestYear('06-30', h.year), h.next],
    );
    await h.sendVersion(v1.id).expect(200);
    await h.decideVersion(v1.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await issueVersions(h.ctx, h.finance, [v1.id]);

    // Second request adds 600,000 carried over into next year (300k/mo * 2 months next year) -> not blocked; red flag rises
    const colleague = await h.staff(unit.department, 'BCO-14-C2');
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2020-01-01' WHERE id = $1`, [colleague.employeeId]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2020-01-01' WHERE employee_id = $1`, [
      colleague.employeeId,
    ]);
    await approveNineMonthK2(unit, colleague, plan300kId);

    const readV1 = h.dataOf<{ version: VersionWire }>(await h.versionOf(v1.id).expect(200)).version;
    expect(readV1.carriedOverNextYear.amount).toBe('2600000');
    expect(readV1.belowCarriedOver).toBe(true);
    expect(readV1.carriedOverShortfall.amount).toBe('600000');

    // VD-15: a new draft for another Cost Center with carriedOver 2,600,000 cannot be patched down to 2,400,000
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET submission_deadline = $1::date, decision_deadline = $2::date WHERE year = $3`,
      [dayOfTestYear('11-30', h.year), dayOfTestYear('12-15', h.year), h.next],
    );
    const draftUnit = await makeUnit('BCO-15');
    await approveNineMonthK2(draftUnit);
    const c2 = await h.staff(draftUnit.department, 'BCO-15-C2');
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2020-01-01' WHERE id = $1`, [c2.employeeId]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2020-01-01' WHERE employee_id = $1`, [
      c2.employeeId,
    ]);
    await approveNineMonthK2(draftUnit, c2, plan300kId);

    const draftProp = await h.budgetProposed(draftUnit.head, draftUnit.department.unitId, 10 * M, h.next);
    const draft = h.dataOf<{ version: VersionWire }>(
      await h.createVersion({ proposalId: draftProp.id, base: h.money(3_000_000), reserve: h.money(0) }).expect(201),
    ).version;

    const patchRefused = await h
      .updateVersion(draft.id, { base: h.money(2_400_000), baseReason: 'Attempt below carried over' })
      .expect(422);
    expect(h.codeOf(patchRefused)).toBe('BUDGET.BELOW_CARRIED_OVER');
    expect(h.detailsOf(patchRefused)).toEqual({
      carriedOverMinor: '2600000',
      totalMinor: '2400000',
      shortfallMinor: '200000',
    });
  });

  it('VD-15b (MUT-8): TRANSFER adjustment creating first next-year version for FIN with 400k < 600k carriedOver returns 422 and writes nothing', async () => {
    setDay(dayOfTestYear('06-01', h.year));
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET submission_deadline = $1::date, decision_deadline = $2::date WHERE year = $3`,
      [dayOfTestYear('11-30', h.year), dayOfTestYear('12-15', h.year), h.next],
    );
    const giver = await makeUnit('BCO-GV15');
    const fin = await makeUnit('BCO-FN15');
    // Give `giver` an approved next-year budget of 10M; `fin` has NO next-year version yet, but 600,000 carried over into next year.
    await h.budgetFor(giver, { total: 10 * M, year: h.next });
    await approveNineMonthK2(fin, fin.member, plan300kId);
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET submission_deadline = $1::date, decision_deadline = $2::date WHERE year = $3`,
      [dayOfTestYear('05-31', h.year), dayOfTestYear('06-30', h.year), h.next],
    );

    const beforeAdj = Number(
      (
        await h.ctx.sql.query<{ n: string }>(`SELECT count(*)::text AS n FROM budget_adjustments WHERE year = $1`, [
          h.next,
        ])
      ).rows[0].n,
    );

    const refused = await adj.transfer(giver, fin, 0.4, { year: h.next });
    expect(refused.status).toBe(422);
    expect(h.codeOf(refused)).toBe('BUDGET.BELOW_CARRIED_OVER');
    expect(h.detailsOf(refused)).toEqual({
      carriedOverMinor: '600000',
      totalMinor: '400000',
      shortfallMinor: '200000',
    });
    expect(await versionCountOf(fin.department.unitId, h.next)).toBe(0);
    const afterAdj = Number(
      (
        await h.ctx.sql.query<{ n: string }>(`SELECT count(*)::text AS n FROM budget_adjustments WHERE year = $1`, [
          h.next,
        ])
      ).rows[0].n,
    );
    expect(afterAdj).toBe(beforeAdj);
  });
});
