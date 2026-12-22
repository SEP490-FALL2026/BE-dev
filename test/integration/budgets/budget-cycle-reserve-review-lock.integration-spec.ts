import request from 'supertest';
import { issueVersions } from '../../support/budget-issuance';
import { BudgetHarness } from '../../support/budget-harness';
import type { Person } from '../../support/request-harness';

const h = new BudgetHarness();

/**
 * SPEC 1.5 §4.9 (C-44, C-44b, C-45, C-46, C-46b, C-60 · MUT-14, MUT-19, MUT-22):
 * Blocks shared-pool reserve updates on a locked cycle while any undetached version of the year
 * is in SENT or APPROVED_AWAITING_ISSUE, and restores editability once returned or issued.
 */
describe('shared-pool reserve review lock (SPEC §4.9, C-44..C-46b, C-60)', () => {
  let boss: Person;
  let engVersionId: string;
  let desVersionId: string;

  const patch = (body: object) =>
    request(h.server()).patch(`/api/v1/budget-cycles/${h.next}`).set(h.as(h.finance)).send(body);
  const getCycle = () => request(h.server()).get(`/api/v1/budget-cycles/${h.next}`).set(h.as(h.finance));
  const listCycles = () => request(h.server()).get('/api/v1/budget-cycles?page=1&pageSize=50').set(h.as(h.finance));

  beforeAll(async () => {
    await h.start();
    const executive = await h.departmentWithUnit('RL-EXE');
    boss = await h.staff(executive, 'RL-BOSS');
    await h.makeHead(executive, await h.staff(executive, 'RL-EXE-H'));
    await h.setRole('SPENDING_APPROVER', boss);
    const eng = await h.departmentWithHead('RL-ENG');
    const des = await h.departmentWithHead('RL-DES');
    const engProposal = await h.budgetProposed(eng.head, eng.department.unitId, 100_000_000, h.next);
    const desProposal = await h.budgetProposed(des.head, des.department.unitId, 100_000_000, h.next);
    engVersionId = (await h.built(engProposal.id, { base: h.money(100_000_000), reserve: h.money(0) })).id;
    desVersionId = (await h.built(desProposal.id, { base: h.money(100_000_000), reserve: h.money(0) })).id;
    await h.sendVersion(engVersionId).expect(200);
    await h.lockedCycle(h.next);
  }, 240000);

  beforeEach(async () => {
    await h.ctx.sql.query(
      'UPDATE budget_cycles SET annual_ceiling_minor = 2000000000, shared_pool_reserve_minor = 200000000 WHERE year = $1',
      [h.next],
    );
  });

  afterAll(async () => {
    await h.stop();
  });

  it('C-44 (MUT-14): blocks reserve edit and marks reserveEditable=false when ENG is SENT', async () => {
    const refused = await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'Adjust while SENT' }).expect(409);
    expect(h.codeOf(refused)).toBe('BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW');
    expect(h.dataOf<{ reserveEditable: boolean }>(await getCycle().expect(200)).reserveEditable).toBe(false);
    const listed = h.dataOf<{ items: { year: number; reserveEditable: boolean }[] }>(await listCycles().expect(200));
    expect(listed.items.find((item) => item.year === h.next)?.reserveEditable).toBe(false);
  });

  it('C-44b: blocks unchanged reserve without reason with RESERVE_LOCKED_BY_REVIEW while SENT', async () => {
    const refused = await patch({ sharedPoolReserve: h.money(200_000_000) }).expect(409);
    expect(h.codeOf(refused)).toBe('BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW');
  });

  it('C-45: allows reserve edit with reason after approver returns ENG (no version in review)', async () => {
    await h.decideVersion(engVersionId, { decision: 'RETURN', reason: 'Revise base' }, boss.account).expect(200);
    expect(h.dataOf<{ reserveEditable: boolean }>(await getCycle().expect(200)).reserveEditable).toBe(true);
    const updated = await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'After return' }).expect(200);
    expect(h.dataOf<{ sharedPoolReserve: { amount: string }; reserveEditable: boolean }>(updated)).toMatchObject({
      sharedPoolReserve: { amount: '150000000' },
      reserveEditable: true,
    });
  });

  it('C-46: blocks reserve edit while ENG is APPROVED_AWAITING_ISSUE and DES is DRAFT', async () => {
    await h.sendVersion(engVersionId).expect(200);
    await h.lockedCycle(h.next);
    await h.decideVersion(engVersionId, { decision: 'APPROVE' }, boss.account).expect(200);
    expect(h.dataOf<{ reserveEditable: boolean }>(await getCycle().expect(200)).reserveEditable).toBe(false);
    const refused = await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'Awaiting issue' }).expect(409);
    expect(h.codeOf(refused)).toBe('BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW');
  });

  it('C-46b (MUT-19): allows reserve edit with reason once ENG is APPROVED and DES is still DRAFT', async () => {
    await issueVersions(h.ctx, h.finance, [engVersionId]);
    expect(h.dataOf<{ reserveEditable: boolean }>(await getCycle().expect(200)).reserveEditable).toBe(true);
    const updated = await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'ENG issued' }).expect(200);
    expect(h.dataOf<{ sharedPoolReserve: { amount: string }; reserveEditable: boolean }>(updated)).toMatchObject({
      sharedPoolReserve: { amount: '150000000' },
      reserveEditable: true,
    });
  });

  it('C-60 (MUT-22): returns RESERVE_LOCKED_BY_REVIEW (not LOCKED) when every department is approved and one awaits issue', async () => {
    await h.sendVersion(desVersionId).expect(200);
    await h.lockedCycle(h.next);
    await h.decideVersion(desVersionId, { decision: 'APPROVE' }, boss.account).expect(200);
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin, base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_at, sent_by_employee_id)
      SELECT gen_random_uuid(), cc.organization_id, cc.id, $1, 1, 'INITIAL', 'APPROVED', 'ADJUSTMENT', 0, 0, 0, 'VND', $2, now(), $2 FROM cost_centers cc
      WHERE cc.kind = 'UNIT' AND cc.status = 'ACTIVE' AND NOT EXISTS (SELECT 1 FROM budget_versions v WHERE v.cost_center_id = cc.id AND v.year = $1)`,
      [h.next, h.finance.employeeId],
    );
    expect(h.dataOf<{ reserveEditable: boolean }>(await getCycle().expect(200)).reserveEditable).toBe(false);
    const refused = await patch({ sharedPoolReserve: h.money(150_000_000), reason: 'All approved' }).expect(409);
    expect(h.codeOf(refused)).toBe('BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW');
  });
});
