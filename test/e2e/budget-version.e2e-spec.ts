import { BudgetHarness, type ProposalWire, type VersionWire } from '../support/budget-harness';
import { preparedIssuance } from '../support/budget-issuance';
import type { Department, Person } from '../support/request-harness';

const h = new BudgetHarness();
const M = 1_000_000;

interface MyBudgetWire {
  status: string;
  total: { amount: string };
  version: { number: number };
}

/**
 * E2E smoke: the head proposes the budget of the department for next year, Finance builds the version and sends it, the spending
 * approver approves it and Finance issues it with the code of its mail, which makes it the budget in force. Real HTTP and PostgreSQL.
 */
describe('a budget version from the proposal to the version in force (e2e)', () => {
  let boss: Person;
  let department: Department;
  let head: Person;
  let proposal: ProposalWire;
  let first: VersionWire;

  const versionOf = async (id: string) => h.dataOf<{ version: VersionWire }>(await h.versionOf(id).expect(200)).version;
  const myBudget = async () =>
    h.dataOf<{ budget: MyBudgetWire }>(await h.mine(head.account, h.next).expect(200)).budget;

  beforeAll(async () => {
    await h.start();
    // The spending approver heads a department of their own and is named by the Super Admin.
    const executive = await h.departmentWithUnit('P-EXE');
    boss = await h.staff(executive, 'EXE-C1');
    await h.makeHead(executive, await h.staff(executive, 'EXE-H1')); // the Spending Approver does not head a department (QĐ-93b)
    await h.setRole('SPENDING_APPROVER', boss);
    ({ department, head } = await h.departmentWithHead('P-DES'));
  }, 180000);

  afterAll(async () => {
    await h.stop();
  });

  it('the head proposes the budget of the Unit Cost Center of the department for next year', async () => {
    proposal = await h.budgetProposed(head, department.unitId, undefined, h.next);

    expect(proposal).toMatchObject({
      state: 'SUBMITTED',
      year: h.next,
      costCenter: { id: department.unitId },
      total: { amount: String(70 * M) },
    });
  });

  it('Finance builds the first version from the proposal and sends it to the approver', async () => {
    first = await h.built(proposal.id, { base: h.money(60 * M), reserve: h.money(20 * M) });
    expect(first).toMatchObject({ number: 1, state: 'DRAFT', total: { amount: String(80 * M) } });

    await h.sendVersion(first.id).expect(200);

    expect((await versionOf(first.id)).state).toBe('SENT');
  });

  it('the spending approver approves it: it waits for Finance to issue it and is not in force yet', async () => {
    const decided = h.dataOf<{ version: VersionWire }>(
      await h.decideVersion(first.id, { decision: 'APPROVE' }, boss.account).expect(200),
    ).version;

    expect(decided).toMatchObject({
      state: 'APPROVED_AWAITING_ISSUE',
      decision: { decision: 'APPROVED', by: { employeeId: boss.employeeId } },
    });
    expect((await myBudget()).status).toBe('NO_ACTIVE_BUDGET');
  });

  it('Finance issues it with the code of its mail: it is the budget in force for the department', async () => {
    const issuing = await preparedIssuance(h.ctx, h.finance, [first.id]);

    const issued = h.dataOf<{ versions: VersionWire[] }>(await issuing().expect(200)).versions;

    expect(issued).toEqual([expect.objectContaining({ id: first.id, state: 'APPROVED' })]);
    expect(await myBudget()).toMatchObject({
      status: 'ACTIVE',
      total: { amount: String(80 * M) },
      version: { number: 1 },
    });
  });
});
