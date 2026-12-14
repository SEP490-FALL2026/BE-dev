import { GroupHarness, type Colleague } from '../../support/group-harness';
import { k1Checklist } from '../../support/k1-checklist';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
const M = 1_000_000;

interface Money {
  amount: string;
  currency: string;
}
interface NextYearBudget {
  year: number;
  approved: Money | null;
  remaining: Money | null;
  remainingAfter: Money | null;
  warning: boolean;
}
const vnd = (amount: number): Money => ({ amount: String(amount), currency: 'VND' });

/**
 * What the spending approver reads of the budget of the year after is what the budget table and the pass of 01/01 hold (redesign W8 B1-D1, `QĐ-104a`,
 * `QĐ-111al`): a group of three for 9 months at 600.000 a month, approved as spend on 15/11, keeps 4.800.000 for each person (Jan..Aug). While nobody is granted
 * the check holds the three shares; once granted, a seat holds its own share, and a person whose grant failed holds nothing, whatever the request was
 * approved for. The check is read through the real route of Finance, `GET /access-requests/{id}/budget-check`.
 */
describe('the budget of the year after on the check of a request counts what other requests hold seat by seat (redesign W8 B1-D1) over PostgreSQL', () => {
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  afterEach(() => jest.restoreAllMocks());

  /** A department whose people are in it since 01/01, with room this year and 30.000.000 approved for the year after. */
  const unit = async (): Promise<Unit> => {
    counter += 1;
    const made = await h.departmentWithHead(`P-NYS${counter}`);
    await h.budgetFor(made, { total: 100_000 * M });
    await h.budgetFor(made, { total: 30 * M, year: h.next });
    const first = `${h.year}-01-01`;
    await h.ctx.sql.query(
      `UPDATE employees SET hire_date = $2 WHERE id IN (SELECT employee_id FROM employee_placements WHERE department_id = $1)`,
      [made.department.id, first],
    );
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2 WHERE department_id = $1`, [
      made.department.id,
      first,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = $2 WHERE department_id = $1`, [
      made.department.id,
      first,
    ]);
    await h.setItAdminInCharge(made.department, { employeeId: h.it1.employeeId, account: h.it1 });

    return made;
  };
  const people = async (u: Unit, count: number): Promise<Colleague[]> => {
    const made = await h.colleagues(u, count);
    const ids = made.map((person) => person.employeeId);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2 WHERE id = ANY($1::uuid[])`, [ids, `${h.year}-01-01`]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2 WHERE employee_id = ANY($1::uuid[])`, [
      ids,
      `${h.year}-01-01`,
    ]);

    return made;
  };
  /** A plan of that kind at that price a month, and the subscription that sets it. */
  const planAt = async (kind: 'K1' | 'K2', monthly: number): Promise<{ subscription: string; plan: string }> => {
    const subscription = await h.subscription(100, kind);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET unit_price_minor = $2, monthly_unit_price_minor = $2, price_reporting_minor = $2 WHERE id = $1`,
      [subscription, monthly],
    );
    await h.ctx.sql.query(`UPDATE subscription_lines SET monthly_unit_price_minor = $2 WHERE subscription_id = $1`, [
      subscription,
      monthly,
    ]);

    return { subscription, plan: await h.planOf(subscription) };
  };
  /** A request of the member for 9 months, confirmed by the head and sent on: it waits for the approver, and it is the one whose check is read. */
  const probe = async (u: Unit): Promise<string> => {
    pretendBusinessToday(h.ctx.app, `${h.year}-11-15`);
    const sent = await h.sent(u.member, (await planAt('K1', 600_000)).plan, { termMonths: 9 });
    await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.sendOn([sent.id], u.head.account).expect(201);

    return sent.id;
  };
  const checkOf = async (id: string): Promise<NextYearBudget | null | undefined> =>
    h.dataOf<{ budgetCheck: { nextYearBudget?: NextYearBudget | null } }>(await h.checkOf(id, h.finance).expect(200))
      .budgetCheck.nextYearBudget;

  it('holds the three shares of a group approved and not yet granted (3 × 4.800.000), and after the grants only the seats that stand: one grant failed = 2 × 4.800.000, not what the group was approved for', async () => {
    const u = await unit();
    const group = await people(u, 3);
    const { subscription, plan } = await planAt('K2', 600_000);
    pretendBusinessToday(h.ctx.app, `${h.year}-11-15`);
    const id = await h.groupWaiting(u, plan, group, { termMonths: 9 });
    await h
      .decideSpendLines(
        id,
        { lines: group.map((person) => ({ employeeId: person.employeeId, decision: 'APPROVE' })) },
        h.boss.account,
      )
      .expect(200);
    const reader = await probe(u);

    // Approved and nobody granted: the three people are three seats the company will pay for. 30.000.000 − 14.400.000; the reader takes 4.200.000.
    expect(await checkOf(reader)).toMatchObject({
      year: h.next,
      approved: vnd(30 * M),
      remaining: vnd(15_600_000),
      remainingAfter: vnd(11_400_000),
      warning: false,
    });

    const tasks = [];
    for (const person of group) {
      tasks.push(
        h.dataOf<{ task: { id: string } }>(
          await h
            .grantLine({ requestId: id, subscriptionId: subscription, beneficiaryEmployeeId: person.employeeId }, h.it1)
            .expect(201),
        ).task,
      );
    }

    // The IT Admin has taken the work and nobody is done: the three seats are not in force yet (the tasks are open), and they still hold their shares. 30.000.000 − 14.400.000.
    expect(await checkOf(reader)).toMatchObject({
      year: h.next,
      approved: vnd(30 * M),
      remaining: vnd(15_600_000),
      remainingAfter: vnd(11_400_000),
      warning: false,
    });

    await h.claim(tasks[1].id).expect(200);
    await h.fail(tasks[1].id, { reason: 'The vendor refused the invitation' }).expect(200);
    await h.closeFailed(tasks[1].id, { reason: 'Given up' }).expect(200);
    for (const task of [tasks[0], tasks[2]]) {
      await h.claim(task.id).expect(200);
      await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
    }
    expect(await h.lineStates(id)).toEqual(['COMPLETED', 'FAILED', 'COMPLETED']);

    // The group was approved for 14.400.000 of the year after; the person whose grant failed holds nothing, so 2 × 4.800.000 = 9.600.000 is taken.
    expect(await checkOf(reader)).toMatchObject({
      year: h.next,
      approved: vnd(30 * M),
      remaining: vnd(20_400_000),
      remainingAfter: vnd(16_200_000),
      warning: false,
    });
  });

  it('R-1: a request for long use (K1) approved as spend and granted through the routes still holds its part of the year after on the check of another request: 4.200.000 of 30.000.000', async () => {
    const u = await unit();
    const k1 = await planAt('K1', 600_000);
    pretendBusinessToday(h.ctx.app, `${h.year}-11-15`);
    const sent = await h.sent(u.member, k1.plan, { termMonths: 9 });
    await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.sendOn([sent.id], u.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const reader = await probe(u);

    // Approved and not granted: the request waits for the IT Admin.
    expect(await checkOf(reader)).toMatchObject({ remaining: vnd(25_800_000), remainingAfter: vnd(21_600_000) });

    const task = h.dataOf<{ task: { id: string } }>(
      await h
        .grantLine(
          { requestId: sent.id, subscriptionId: k1.subscription, beneficiaryEmployeeId: u.member.employeeId },
          h.it1,
        )
        .expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Invited by work email', k1Checklist: k1Checklist('GRANT') }).expect(200);

    // Granted: the seat of a request for long use is not in the running cost of the year after, and it still holds what its approval kept.
    expect(await checkOf(reader)).toMatchObject({ remaining: vnd(25_800_000), remainingAfter: vnd(21_600_000) });
  });
});
