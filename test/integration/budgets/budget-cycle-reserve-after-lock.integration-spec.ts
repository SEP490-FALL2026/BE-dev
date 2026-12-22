import request from 'supertest';
import { withVersionForm } from '../../support/budget-form';
import { BudgetHarness } from '../../support/budget-harness';

const h = new BudgetHarness();
describe('reserve after lock (budget-pool O-1)', () => {
  let versionId: string;
  let department: Awaited<ReturnType<BudgetHarness['departmentWithHead']>>;
  const patch = (body: object, account = h.finance) =>
    request(h.server()).patch(`/api/v1/budget-cycles/${h.next}`).set(h.as(account)).send(body);
  const get = () => request(h.server()).get(`/api/v1/budget-cycles/${h.next}`).set(h.as(h.finance));
  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithHead('BP-LOCK');
    const proposal = await h.budgetProposed(department.head, department.department.unitId);
    const version = await h.built(proposal.id, { base: h.money(1_750_000_000), reserve: h.money(0) });
    versionId = version.id;
    await h.sendVersion(versionId).expect(200);
    await h.lockedCycle(h.next);
  }, 240000);
  beforeEach(async () => {
    await h.ctx.sql.query(
      'UPDATE budget_cycles SET annual_ceiling_minor = 2000000000, shared_pool_reserve_minor = 200000000 WHERE year = $1',
      [h.next],
    );
    // SPEC §4.9: keep version counted in allocatedOfYear while not in review (SENT / APPROVED_AWAITING_ISSUE).
    await h.ctx.sql.query(
      `UPDATE budget_versions
          SET state = 'CHANGES_REQUESTED',
              sent_at = COALESCE(sent_at, now()),
              sent_by_employee_id = COALESCE(sent_by_employee_id, created_by_employee_id)
        WHERE id = $1`,
      [versionId],
    );
  });
  afterAll(async () => {
    await h.stop();
  });
  it('VD-1: edits reserve after lock and audits before, after and reason', async () => {
    const response = await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'Balance after proposals' }).expect(
      200,
    );
    expect(h.dataOf<{ sharedPoolReserve: { amount: string }; reserveEditable: boolean }>(response)).toMatchObject({
      sharedPoolReserve: { amount: '150000000' },
      reserveEditable: true,
    });
    const audit = await h.ctx.sql.query<{
      before: { sharedPoolReserveMinor: string };
      after: { sharedPoolReserveMinor: string; reason: string };
    }>(
      `SELECT before, after FROM audit_events WHERE action = 'BUDGET_CYCLE.UPDATED' ORDER BY occurred_at DESC LIMIT 1`,
    );
    expect(audit.rows[0]).toMatchObject({
      before: { sharedPoolReserveMinor: '200000000' },
      after: { sharedPoolReserveMinor: '150000000', reason: 'Balance after proposals' },
    });
  });
  it('VD-2: refuses reserve above the allocated boundary and leaves DB untouched', async () => {
    expect(h.codeOf(await patch({ sharedPoolReserve: h.money(260_000_000), reason: 'Too much' }).expect(409))).toBe(
      'BUDGET_CYCLE.RESERVE_OVER_ALLOCATION',
    );
    expect(h.dataOf<{ sharedPoolReserve: { amount: string } }>(await get().expect(200)).sharedPoolReserve.amount).toBe(
      '200000000',
    );
  });
  it('VD-3: requires a reason after lock', async () => {
    expect(h.codeOf(await patch({ sharedPoolReserve: h.money(150_000_000) }).expect(422))).toBe(
      'BUDGET.CYCLE_REASON_REQUIRED',
    );
  });
  it('VD-4: keeps the annual ceiling locked', async () => {
    expect(h.codeOf(await patch({ annualCeiling: h.money(2_100_000_000), reason: 'x' }).expect(409))).toBe(
      'BUDGET_CYCLE.LOCKED',
    );
  });
  it('VD-15: a department head or IT Admin cannot patch reserve after lock', async () => {
    for (const account of [department.head.account, h.it1]) {
      expect(h.codeOf(await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'x' }, account).expect(403))).toBe(
        'AUTHORIZATION.FORBIDDEN',
      );
    }
  });
  it('serializes PATCH with version submission under the cycle lock', async () => {
    await h.ctx.sql.query(
      "UPDATE budget_versions SET state = 'DRAFT', sent_at = NULL, sent_by_employee_id = NULL WHERE id = $1",
      [versionId],
    );
    const responses = await Promise.all([
      patch({ sharedPoolReserve: h.money(260_000_000), reason: 'Race' }),
      withVersionForm(
        request(h.server()).post(`/api/v1/budget-versions/${versionId}/submission`).set(h.as(h.finance)),
        {
          ctx: h.ctx,
          storage: h.storage,
          versionId,
          employeeId: h.finance.employeeId,
        },
      ),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    if (responses[0].status === 409) expect(h.codeOf(responses[0])).toBe('BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW');
    else expect(h.codeOf(responses[1])).toBe('BUDGET_VERSION.OVER_CEILING');
    const cycle = h.dataOf<{ available: { amount: string } }>(await get().expect(200));
    const counted = await h.ctx.sql.query<{ total: string }>(
      `SELECT COALESCE(SUM(total_minor), 0)::text AS total FROM budget_versions WHERE year = $1 AND state IN ('SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE', 'APPROVED')`,
      [h.next],
    );
    expect(BigInt(cycle.available.amount)).toBeGreaterThanOrEqual(BigInt(counted.rows[0].total));
  });
  it('VD-5: locks reserve when every active department has an undetached approval; an in-flight replacement does not reopen it', async () => {
    await h.ctx.sql.query(
      "UPDATE budget_versions SET state = 'APPROVED', sent_at = now(), sent_by_employee_id = created_by_employee_id WHERE id = $1",
      [versionId],
    );
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin, base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_at, sent_by_employee_id)
      SELECT gen_random_uuid(), cc.organization_id, cc.id, $1, 1, 'INITIAL', 'APPROVED', 'ADJUSTMENT', 0, 0, 0, 'VND', $2, now(), $2 FROM cost_centers cc
      WHERE cc.kind = 'UNIT' AND cc.status = 'ACTIVE' AND NOT EXISTS (SELECT 1 FROM budget_versions v WHERE v.cost_center_id = cc.id AND v.year = $1)`,
      [h.next, h.finance.employeeId],
    );
    const approved = h.dataOf<{ reserveEditable: boolean }>(await get().expect(200));
    expect(approved.reserveEditable).toBe(false);
    expect(h.codeOf(await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'All approved' }).expect(409))).toBe(
      'BUDGET_CYCLE.LOCKED',
    );
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin, base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_at, sent_by_employee_id)
      SELECT gen_random_uuid(), organization_id, cost_center_id, year, 2, 'INITIAL', 'CHANGES_REQUESTED', 'ADJUSTMENT', base_minor, reserve_minor, total_minor, currency, created_by_employee_id, now(), created_by_employee_id FROM budget_versions WHERE id = $1`,
      [versionId],
    );
    expect(h.dataOf<{ reserveEditable: boolean }>(await get().expect(200)).reserveEditable).toBe(false);
  });
});
