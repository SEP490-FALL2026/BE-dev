import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { CarriedOverContributions } from '../../../src/modules/budgets/public/budgets.extension-points';
import { GroupHarness } from '../../support/group-harness';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';

const h = new GroupHarness();

interface BaselineWire {
  departments: {
    costCenterId: string | null;
    carriedOverNextYear: { amount: string };
    pendingCarriedOver: { amount: string };
  }[];
}

interface VersionViewWire {
  carriedOverNextYear: { amount: string };
  pendingCarriedOver: { amount: string };
}

/**
 * SPEC 1.7 §4.2.1–4.2.2 (VD-8, VD-9, VD-10, VD-16, MUT-9, MUT-10):
 * Single-source carried-over rows (`APPROVED` + `PENDING_SPEND`) drive `carriedOverNextYear` and
 * `pendingCarriedOver` on both baseline and version views, attributing granted seats to their 01/01 bearing Cost Center.
 */
describe('single-source carried-over rows & pendingCarriedOver (SPEC §4.2.1–4.2.2, VD-8..VD-10, VD-16)', () => {
  let subscriptionId: string;
  let planId: string;

  const setDay = (day: string) => pretendBusinessToday(h.ctx.app, day);
  const carried = () => h.ctx.app.get(CarriedOverContributions, { strict: false });

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    subscriptionId = await h.subscription(100);
    planId = await h.planOf(subscriptionId);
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
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100_000_000 });

    return unit;
  };

  const baselineRowOf = async (costCenterId: string) => {
    const baseline = h.dataOf<BaselineWire>(
      await request(h.server()).get(`/api/v1/budget-cycles/${h.next}/baseline`).set(h.as(h.finance)).expect(200),
    );
    const dept = baseline.departments.find((entry) => entry.costCenterId === costCenterId);
    if (!dept) throw new Error(`Missing baseline row for cost center ${costCenterId}`);

    return dept;
  };

  const submitK2NineMonthsPending = async (unit: Awaited<ReturnType<typeof makeUnit>>) => {
    setDay(dayOfTestYear('06-01', h.year));
    const sent = await h.sent(unit.member, planId, { termMonths: 9 });
    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([sent.id], unit.head.account).expect(201);

    return sent.id;
  };

  it('VD-8: approved 9-month K2 request starting 01/06/2026 holds 7M in 2026 and carries 2M APPROVED into 2027', async () => {
    const unit = await makeUnit('CO-VD8');
    const requestId = await submitK2NineMonthsPending(unit);
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const committedThisYear = (
      await h.ctx.sql.query<{ total: string }>(
        `SELECT COALESCE(sum(amount_minor), 0)::text AS total FROM budget_commitments WHERE request_id = $1 AND year = $2`,
        [requestId, h.year],
      )
    ).rows[0].total;
    expect(committedThisYear).toBe('7000000');

    const rows = (await carried().rowsOf(h.next)).filter((row) => row.costCenterId === unit.department.unitId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ requestId, group: 'APPROVED', amountMinor: 2_000_000n });

    const baseline = await baselineRowOf(unit.department.unitId);
    expect(baseline.carriedOverNextYear.amount).toBe('2000000');
    expect(baseline.pendingCarriedOver.amount).toBe('0');
  });

  it('VD-9 & VD-10 (MUT-10): pending 9-month request appears in pendingCarriedOver until approved, then moves to carriedOverNextYear', async () => {
    const unit = await makeUnit('CO-VD9');
    const requestId = await submitK2NineMonthsPending(unit);

    // VD-9: waiting for spending approver -> PENDING_SPEND 2M, APPROVED 0 (baseline + version)
    const pendingRows = (await carried().rowsOf(h.next)).filter((row) => row.costCenterId === unit.department.unitId);
    expect(pendingRows).toEqual([
      expect.objectContaining({ requestId, group: 'PENDING_SPEND', amountMinor: 2_000_000n }),
    ]);

    const baselinePending = await baselineRowOf(unit.department.unitId);
    expect(baselinePending.carriedOverNextYear.amount).toBe('0');
    expect(baselinePending.pendingCarriedOver.amount).toBe('2000000');

    const proposal = await h.budgetProposed(unit.head, unit.department.unitId, 10_000_000, h.next);
    const created = h.dataOf<{ version: VersionViewWire & { id: string } }>(
      await h.createVersion({ proposalId: proposal.id, base: h.money(10_000_000), reserve: h.money(0) }).expect(201),
    ).version;
    expect(created.carriedOverNextYear.amount).toBe('0');
    expect(created.pendingCarriedOver.amount).toBe('2000000');

    // VD-10: approve spend -> moves from PENDING_SPEND to APPROVED
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const approvedRows = (await carried().rowsOf(h.next)).filter((row) => row.costCenterId === unit.department.unitId);
    expect(approvedRows).toEqual([expect.objectContaining({ requestId, group: 'APPROVED', amountMinor: 2_000_000n })]);

    const baselineAfter = await baselineRowOf(unit.department.unitId);
    expect(baselineAfter.carriedOverNextYear.amount).toBe('2000000');
    expect(baselineAfter.pendingCarriedOver.amount).toBe('0');

    const versionAfter = h.dataOf<{ version: VersionViewWire }>(
      await request(h.server()).get(`/api/v1/budget-versions/${created.id}`).set(h.as(h.finance)).expect(200),
    ).version;
    expect(versionAfter.carriedOverNextYear.amount).toBe('2000000');
    expect(versionAfter.pendingCarriedOver.amount).toBe('0');
  });

  it('VD-16 (MUT-9): transferred employee seat running into 2027 attributes APPROVED row to 01/01 bearing Cost Center (FIN)', async () => {
    const eng = await makeUnit('CO-ENG16');
    const fin = await makeUnit('CO-FIN16');
    const requestId = await submitK2NineMonthsPending(eng);
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const task = h.dataOf<{ task: { id: string } }>(
      await request(h.server())
        .post('/api/v1/provisioning-tasks')
        .set(h.as(h.it1))
        .send({ requestId, subscriptionId })
        .expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Granted for VD-16' }, h.it1).expect(200);

    // Seat is handed over to FIN (owning_department_id = fin.department.id) while request.cost_center_id stays ENG.
    // On 01/01/2027 judgeBatch attributes the running seat to FIN's Cost Center (same rule as year-start-commitments).
    const oldAssignmentId = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT assignment_id AS id FROM provisioning_tasks WHERE request_id = $1 AND kind = 'GRANT'`,
        [requestId],
      )
    ).rows[0].id;
    const nextAssignmentId = randomUUID();
    await h.ctx.sql.query(`UPDATE license_assignments SET valid_until = valid_from + 1 WHERE id = $1`, [
      oldAssignmentId,
    ]);
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
       SELECT (jsonb_populate_record(NULL::license_assignments, to_jsonb(a) || jsonb_build_object(
                 'id', $2::uuid, 'source', 'HANDOVER', 'predecessor_id', a.id, 'valid_from', a.valid_until, 'valid_until', NULL,
                 'granted_on', NULL, 'owning_department_id', $3::uuid, 'created_at', now()))).*
         FROM license_assignments a WHERE a.id = $1`,
      [oldAssignmentId, nextAssignmentId, fin.department.id],
    );

    const rows = (await carried().rowsOf(h.next)).filter((row) => row.requestId === requestId);
    expect(rows).toEqual([
      expect.objectContaining({
        requestId,
        costCenterId: fin.department.unitId,
        group: 'APPROVED',
        amountMinor: 2_000_000n,
      }),
    ]);

    const engBaseline = await baselineRowOf(eng.department.unitId);
    const finBaseline = await baselineRowOf(fin.department.unitId);
    expect(engBaseline.carriedOverNextYear.amount).toBe('0');
    expect(finBaseline.carriedOverNextYear.amount).toBe('2000000');
  });
});
