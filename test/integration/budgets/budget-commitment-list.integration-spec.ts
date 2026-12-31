import { SpendHarness, Unit } from '../../support/spend-harness';

const h = new SpendHarness();
const M = 1_000_000;

interface CommitmentItem {
  id: string;
  requestId: string;
  state: string;
  amount: { amount: string };
  held: { amount: string };
  invoiced: { amount: string };
  invoiceCount: number;
  hasDiscrepancy: boolean;
  request: {
    id: string;
    software: { name: string };
    plan: { name: string } | null;
    requester: { employeeCode: string; fullName: string };
    beneficiaryCount: number;
    spendApprovedAt: string | null;
  } | null;
}

describe('the list of commitments Finance reads over PostgreSQL (US-06-07, US-12-01)', () => {
  let plan: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    plan = await h.planOf(await h.subscription(10));
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const unit = async (): Promise<Unit> => {
    counter += 1;

    return h.departmentWithHead(`P-L${counter}`);
  };
  const list = async (costCenterId: string, query: Record<string, string> = {}) =>
    h.dataOf<{ items: CommitmentItem[] }>(
      await h.commitmentList(h.finance, { costCenterId, year: h.year, ...query }).expect(200),
    ).items;

  it('shows the request behind a commitment the spending approver made, with no invoice against it yet', async () => {
    const u = await unit();
    await h.budgetFor(u, { total: 100 * M });
    const requestId = await h.waitingForApprover(u, plan, { amount: 20 * M });
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const [commitment] = await list(u.department.unitId, { state: 'HELD' });

    expect(commitment).toMatchObject({
      requestId,
      state: 'HELD',
      invoiceCount: 0,
      hasDiscrepancy: false,
      invoiced: { amount: '0' },
    });
    expect(commitment.request).toMatchObject({ id: requestId, beneficiaryCount: 1 });
    expect(commitment.request?.software.name).toEqual(expect.any(String));
    expect(commitment.request?.plan?.name).toEqual(expect.any(String));
    expect(commitment.request?.requester.employeeCode).toEqual(expect.any(String));
    expect(commitment.request?.spendApprovedAt).toEqual(expect.any(String));
  });

  it('narrows the list to the commitments in the state asked for', async () => {
    const u = await unit();
    await h.budgetFor(u, { total: 100 * M, held: 10 * M, spent: 30 * M });

    const held = await list(u.department.unitId, { state: 'HELD' });
    const expensed = await list(u.department.unitId, { state: 'EXPENSED' });
    const released = await list(u.department.unitId, { state: 'RELEASED' });
    const all = await list(u.department.unitId);

    expect(held.map((item) => item.state)).toEqual(['HELD']);
    expect(expensed.map((item) => item.state)).toEqual(['EXPENSED']);
    expect(released).toEqual([]);
    expect(all).toHaveLength(2);
  });

  it('turns away a state that does not exist', async () => {
    await h.commitmentList(h.finance, { state: 'PENDING' }).expect(422);
  });

  async function oneReleasableCommitment() {
    const u = await unit();
    await h.budgetFor(u, { total: 100 * M });
    const completed = await h.waitingForApprover(u, plan, { amount: 200_000 });
    const otherPlan = await h.planOf(await h.subscription(10));
    const open = await h.waitingForApprover(u, otherPlan, { amount: 200_000 });
    for (const id of [completed, open]) await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    await h.ctx.sql.query(`UPDATE access_requests SET state = 'COMPLETED' WHERE id = $1`, [completed]);
    return { u, completed };
  }

  it('VD-F4 counts only the held commitment of an ended request and releases it through the normal route', async () => {
    const { u, completed } = await oneReleasableCommitment();
    const query = { year: h.year, costCenterId: u.department.unitId, releasable: 'true', pageSize: 1 };
    const page = h.dataOf<{ items: CommitmentItem[]; pagination: { totalItems: number } }>(
      await h.commitmentList(h.finance, query).expect(200),
    );
    expect(page.pagination.totalItems).toBe(1);
    expect(page.items).toEqual([
      expect.objectContaining({ requestId: completed, held: { amount: '200000', currency: 'VND' } }),
    ]);
    await h.releaseCommitment(page.items[0].id, { reason: 'Unused amount after grant' }, h.finance).expect(200);
    expect(await list(u.department.unitId, { state: 'RELEASED', releasable: 'false' })).toEqual([
      expect.objectContaining({ requestId: completed }),
    ]);
    expect(await list(u.department.unitId, { releasable: 'true' })).toEqual([]);
  });

  it('VD-F4b returns exactly the released row with releasable=false or with the filter omitted', async () => {
    const { u, completed } = await oneReleasableCommitment();
    const costCenterId = u.department.unitId;
    const [held] = await list(costCenterId, { releasable: 'true' });
    await h.releaseCommitment(held.id, { reason: 'Unused amount after grant' }, h.finance).expect(200);

    const released = await list(costCenterId, { state: 'RELEASED' });
    expect(released).toEqual([expect.objectContaining({ id: held.id, requestId: completed, state: 'RELEASED' })]);
    expect(await list(costCenterId, { state: 'RELEASED', releasable: 'false' })).toEqual(released);
  });
});
