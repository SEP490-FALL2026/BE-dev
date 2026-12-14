import { adjustmentCalls } from '../../support/adjustment-calls';
import { preparedIssuance } from '../../support/budget-issuance';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const year = 2027;
const h = new InvoiceHarness();
h.year = year - 1;
h.next = year;
const M = 1_000_000;

describe('carried-over floor at sending and issuance (Đợt 1b VD-47 to VD-51)', () => {
  const plans = new Map<number, string>();

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    for (const price of [M, 250_000, 50_000, 300_000, 150_000]) {
      plans.set(price, await h.planOf(await h.subscription(100, 'K2', { monthlyPrice: String(price) })));
    }
  }, 240_000);

  beforeEach(async () => {
    pretendBusinessToday(h.ctx.app, '2026-06-01');
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET submission_deadline = DATE '2026-11-30', decision_deadline = DATE '2026-12-15' WHERE year = $1`,
      [year],
    );
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function makeUnit(code: string): Promise<Unit> {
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
  }

  async function carry(unit: Unit, monthlyPrice: number, approve = false): Promise<void> {
    const planId = plans.get(monthlyPrice);
    if (!planId) throw new Error(`Missing plan for monthly price ${monthlyPrice}`);
    const { id } = await h.sent(unit.member, planId, { termMonths: 9 });
    await h.decide(id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([id], unit.head.account).expect(201);
    if (approve) await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
  }

  async function draft(unit: Unit, total: number): Promise<string> {
    const proposal = await h.budgetProposed(unit.head, unit.department.unitId, 10 * M, year);
    const made = await h
      .createVersion({ proposalId: proposal.id, base: h.money(total), reserve: h.money(0) })
      .expect(201);
    await lockCycleForJune();
    return h.dataOf<{ version: { id: string } }>(made).version.id;
  }

  async function lockCycleForJune(): Promise<void> {
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET submission_deadline = DATE '2026-05-31', decision_deadline = DATE '2026-06-30' WHERE year = $1`,
      [year],
    );
  }

  it('VD-47 and VD-48: includes pending requests in the send floor and accepts the exact floor', async () => {
    const unit = await makeUnit('FLOOR47');
    await carry(unit, M, true);
    await carry(unit, 250_000);
    const id = await draft(unit, 2_200_000);

    const refused = await h.sendVersion(id).expect(409);
    expect(h.codeOf(refused)).toBe('BUDGET.BELOW_CARRIED_OVER_WITH_PENDING');
    expect(h.detailsOf(refused)).toEqual({
      carriedOverMinor: '2000000',
      pendingCarriedOverMinor: '500000',
      totalMinor: '2500000',
      shortfallMinor: '300000',
    });
    const read = await h.versionOf(id).expect(200);
    expect(h.dataOf<{ version: { belowCarriedOver: boolean } }>(read).version.belowCarriedOver).toBe(false);

    await h.updateVersion(id, { base: h.money(2_500_000) }).expect(200);
    await h.sendVersion(id).expect(200);
  });

  it.each([
    ['VD-49', true],
    ['VD-49b', false],
  ])('%s: issues successfully and warns only for the shortfall at confirmation', async (caseId, newPending) => {
    const unit = await makeUnit(`FLOOR${caseId.slice(3)}`.toUpperCase());
    await carry(unit, M, true);
    await carry(unit, 250_000);
    const id = await draft(unit, 2_500_000);
    await h.sendVersion(id).expect(200);
    await h.decideVersion(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const issue = await preparedIssuance(h.ctx, h.finance, [id]);

    if (newPending) await carry(unit, 50_000);

    const issued = h.dataOf<{ versions: { id: string; state: string }[]; warnings: unknown[] }>(
      await issue().expect(200),
    );
    expect(issued.versions).toEqual([expect.objectContaining({ id, state: 'APPROVED' })]);
    expect(issued.warnings).toEqual(newPending ? [{ versionId: id, shortfallMinor: '100000' }] : []);
  });

  it('VD-50: ignores pending requests from a different Cost Center', async () => {
    const unit = await makeUnit('FLOOR50');
    const other = await makeUnit('FLOOROTHER');
    await carry(unit, M, true);
    await carry(other, 250_000);
    const id = await draft(unit, 2_000_000);

    await h.sendVersion(id).expect(200);
  });

  it('VD-51: creates a first adjustment version that covers approved carried-over only', async () => {
    const giver = await makeUnit('FLOOR51FROM');
    const fin = await makeUnit('FLOOR51FIN');
    await h.budgetFor(giver, { total: 10 * M, year });
    await carry(fin, 300_000, true);
    await carry(fin, 150_000);
    await lockCycleForJune();

    const adj = adjustmentCalls(h);
    const adjustment = await adj.made(adj.transfer(giver, fin, 0.7, { year }));
    const created = await h.versionOf(adjustment.createdVersionId ?? '').expect(200);
    expect(h.dataOf<{ version: { base: { amount: string } } }>(created).version.base.amount).toBe('700000');
  });
});
