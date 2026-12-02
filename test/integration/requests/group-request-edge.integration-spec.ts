import { addDays } from '../../../src/core/business-date';
import { calendarMonthsIn, termRunOf } from '../../../src/core/term-limit';
import { GroupHarness } from '../../support/group-harness';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
const M = 1_000_000;
/** The months of a request that names no end date: the months left of the year, the month of today counted whole (`BR-MF1-06`). */
const monthsLeft = h.monthsOf(12);

describe('the edges of a request for a group over PostgreSQL (US-05-17 AC-5, AC-8, AC-9, AC-16, US-06-08 AC-10)', () => {
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const unit = async (): Promise<Unit> => {
    counter += 1;
    const made = await h.departmentWithHead(`P-Y${counter}`);
    await h.setItAdminInCharge(made.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.roomFor(made);

    return made;
  };
  const approve = (employeeId: string) => ({ employeeId, decision: 'APPROVE' });

  it('prices and chains a group of five for a subscription with only three seats left, as paid software with a spend step (AC-5)', async () => {
    const u = await unit();
    const people = await h.colleagues(u, 5);
    const subscription = await h.subscription(10);
    const plan = await h.planOf(subscription);
    // Seven seats of the ten are held by other people of the department: three are left, for five people.
    const holders = await h.colleagues(u, 7);
    await h.written(
      { subscriptionId: subscription },
      holders.map((person) => ({
        employee_code: person.code,
        account_identifier: `${person.code.toLowerCase()}@acme.vn`,
      })),
    );

    const checked = h.dataOf<{
      hasSpendStep: boolean;
      lineCount: number;
      pricing: { status: string; amount: { amount: string } };
    }>(await h.checkGroup(h.groupBody(plan, people), u.head.account).expect(200));
    const sent = h.dataOf<{ request: { branch: string; state: string; policy: { hasSpendStep: boolean } } }>(
      await h.submitGroup(h.groupBody(plan, people), u.head.account).expect(201),
    ).request;

    expect(checked).toMatchObject({
      hasSpendStep: true,
      lineCount: 5,
      pricing: { status: 'PRICED', amount: { amount: String(5 * M * monthsLeft) } },
    });
    expect(sent).toMatchObject({
      branch: 'PAID_IN_CATALOG',
      state: 'AWAITING_SPEND_SUBMISSION',
      policy: { hasSpendStep: true },
    });
  });

  it('MF1-D: a group that names its head is refused before any step is made (FR-3.16, US-05-17, BR-MF1-02)', async () => {
    const u = await unit();
    const plan = await h.planOf(await h.subscription(10));
    const [e1, e2] = await h.colleagues(u, 2);
    const rows = await h.requestRows();

    // MF1-D (BR-MF1-02): a head is no line of a group any more; the group is refused for that line and nothing is written.
    const refused = await h.submitGroup(h.groupBody(plan, [e1, e2, u.head]), e1.account).expect(422);

    expect(h.codeOf(refused)).toBe('GROUP_REQUEST.LINES_REFUSED');
    expect(h.detailsOf(refused)).toEqual({ lines: [{ employeeId: u.head.employeeId, reason: 'HEAD_IN_GROUP' }] });
    expect(await h.requestRows()).toBe(rows);
  });

  it('reads the seats of one person of a group for the head who holds their step, and for nobody else (US-05-04 AC-3)', async () => {
    const u = await unit();
    const plan = await h.planOf(await h.subscription(10));
    const [e1, e2] = await h.colleagues(u, 2);
    const id = h.dataOf<{ request: { id: string } }>(
      // MF1-D: the head is no line of a group; asking the seats of the head is asking for a person who is not in it.
      await h.submitGroup(h.groupBody(plan, [e1, e2]), e1.account).expect(201),
    ).request.id;
    const outsider = await h.colleague(await unit());

    await h.similarSeats(id, u.head.account, { employeeId: e1.employeeId }).expect(200);
    const unnamed = await h.similarSeats(id, u.head.account).expect(422);
    const own = await h.similarSeats(id, u.head.account, { employeeId: u.head.employeeId }).expect(404);
    const notHolder = await h.similarSeats(id, e2.account, { employeeId: e1.employeeId }).expect(403);
    await h.similarSeats(id, outsider.account, { employeeId: e1.employeeId }).expect(404);

    expect(h.codeOf(unnamed)).toBe('ACCESS_REQUEST.EMPLOYEE_REQUIRED');
    expect(h.codeOf(own)).toBe('ACCESS_REQUEST.NOT_FOUND');
    expect(h.codeOf(notHolder)).toBe('ACCESS_REQUEST.NOT_THE_ASSIGNEE');
  });

  it('measures the time of a group like any request: where it waited and, once every grant is done, how long it took (US-05-15 AC-1)', async () => {
    const u = await unit();
    const subscription = await h.subscription(10);
    const plan = await h.planOf(subscription);
    const people = await h.colleagues(u, 2);
    const id = await h.groupApproved(u, plan, people);
    for (const person of people) {
      const task = h.dataOf<{ task: { id: string } }>(
        await h
          .grantLine({ requestId: id, beneficiaryEmployeeId: person.employeeId, subscriptionId: subscription }, h.it1)
          .expect(201),
      ).task;
      await h.claim(task.id).expect(200);
      await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
    }

    const timings = h.dataOf<{
      timings: { countedInKpi: boolean; grantCompletedAt: string | null; segments: Record<string, object | null> };
    }>(await h.timings(id, u.head.account).expect(200)).timings;

    expect(timings.countedInKpi).toBe(true);
    expect(timings.grantCompletedAt).not.toBeNull();
    expect(
      Object.entries(timings.segments)
        .filter(([, segment]) => segment !== null)
        .map(([kind]) => kind),
    ).toEqual(expect.arrayContaining(['NEED', 'SPEND_DECISION', 'GRANT']));
  });

  it('T-R38, FR-2.8, INV-07: a person with a term gives the months and is cut at the end of their own contract, on their own line only (AC-8)', async () => {
    const u = await unit();
    const subscription = await h.subscription(10);
    const plan = await h.planOf(subscription);
    const [e1, e2] = await h.colleagues(u, 2);
    const contractEnd = addDays(h.today(), 40);
    await h.ctx.sql.query(`UPDATE employees SET employment_type = 'INTERN', contract_end_date = $2 WHERE id = $1`, [
      e2.employeeId,
      contractEnd,
    ]);
    const withDay = {
      ...h.groupBody(plan, [e1, e2]),
      lines: [{ employeeId: e1.employeeId }, { employeeId: e2.employeeId, expectedEndDate: '2099-12-31' }],
    };
    const full = termRunOf({ start: h.today(), months: 3, contractEndDate: null });
    const cut = termRunOf({ start: h.today(), months: 3, contractEndDate: contractEnd });
    const year = Number(h.today().slice(0, 4));
    // The plan of `h.subscription` is K2, whose months are the calendar months with a day held (`QĐ-104k`(1)), as the server counts them.
    const months = (run: typeof full, inYear: number) =>
      calendarMonthsIn({ start: h.today(), lastHeldOn: run.end, year: inYear });

    const refused = await h.submitGroup(withDay, u.head.account).expect(422);
    const refusedNone = await h.submitGroup(h.groupBody(plan, [e1, e2]), u.head.account).expect(422);
    const refusedNull = await h
      .submitGroup(h.groupBody(plan, [e1, e2], { termMonths: null }), u.head.account)
      .expect(422);
    const sent = h.dataOf<{
      request: { id: string; pricing: { amount: { amount: string }; nextYearAmount: { amount: string } | null } };
    }>(await h.submitGroup(h.groupBody(plan, [e1, e2], { termMonths: 3 }), u.head.account).expect(201)).request;

    expect(cut.cutAt).toBe(contractEnd);
    expect(h.codeOf(refused)).toBe('VALIDATION_ERROR');
    for (const [response, reason] of [
      [refusedNone, 'TERM_REQUIRED'],
      [refusedNull, 'TERM_LONG_TERM_NOT_ALLOWED'],
    ] as const) {
      expect(response.body).toMatchObject({
        error: {
          code: 'GROUP_REQUEST.LINES_REFUSED',
          details: { lines: [{ employeeId: e2.employeeId, reason }] },
        },
      });
    }
    // Each person is priced for their own end: the staff member for 3 months, the intern for the calendar months up to the contract.
    expect(sent.pricing.amount.amount).toBe(String(M * (months(full, year) + months(cut, year))));
    const nextYear = M * (months(full, year + 1) + months(cut, year + 1));
    expect(sent.pricing.nextYearAmount?.amount ?? '0').toBe(String(nextYear));
    expect((await h.lineRows(sent.id)).map((line) => line.expected_end_date)).toEqual([null, null]);

    await h.sendOn([sent.id], u.head.account).expect(201);
    await h
      .decideSpendLines(sent.id, { lines: [approve(e1.employeeId), approve(e2.employeeId)] }, h.boss.account)
      .expect(200);
    for (const person of [e2, e1]) {
      await h
        .grantLine(
          { requestId: sent.id, beneficiaryEmployeeId: person.employeeId, subscriptionId: subscription },
          h.it1,
        )
        .expect(201);
    }
    // The seat of the staff member ends with the months; the seat of the intern ends at their contract (INV-07).
    const seats = await h.ctx.sql.query<{ employee_id: string; expected_end_date: string | null }>(
      `SELECT employee_id, expected_end_date::text FROM license_assignments WHERE employee_id = ANY($1::uuid[])`,
      [[e1.employeeId, e2.employeeId]],
    );
    expect(Object.fromEntries(seats.rows.map((row) => [row.employee_id, row.expected_end_date]))).toEqual({
      [e1.employeeId]: full.end,
      [e2.employeeId]: contractEnd,
    });
  });

  it('B-R1, INV-07: a person whose contract ended before the day of sending is refused on their own line, the check shows it and nothing is written', async () => {
    const u = await unit();
    const plan = await h.planOf(await h.subscription(10));
    const [e1, e2] = await h.colleagues(u, 2);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2020-01-01' WHERE id = $1`, [e2.employeeId]);
    await h.ctx.sql.query(`UPDATE employees SET employment_type = 'INTERN', contract_end_date = $2 WHERE id = $1`, [
      e2.employeeId,
      addDays(h.today(), -1),
    ]);
    const rows = await h.requestRows();

    const refused = await h.submitGroup(h.groupBody(plan, [e1, e2], { termMonths: 3 }), u.head.account).expect(422);

    expect(h.codeOf(refused)).toBe('GROUP_REQUEST.LINES_REFUSED');
    expect(h.detailsOf(refused)).toEqual({
      lines: [{ employeeId: e2.employeeId, reason: 'TERM_CONTRACT_ENDED' }],
    });
    expect(await h.requestRows()).toBe(rows);
  });

  it('MF1-D: refuses the head as a line of the group, so no head declares their own line in a step (AC-16, BR-MF1-02)', async () => {
    const u = await unit();
    const plan = await h.planOf(await h.subscription(10));
    const [e1, e2] = await h.colleagues(u, 2);
    const rows = await h.requestRows();

    // MF1-D (BR-MF1-02): a head is no line of a group any more; the group is refused for that line and nothing is written.
    const refused = await h.submitGroup(h.groupBody(plan, [e1, e2, u.head]), e1.account).expect(422);

    expect(h.codeOf(refused)).toBe('GROUP_REQUEST.LINES_REFUSED');
    expect(h.detailsOf(refused)).toEqual({ lines: [{ employeeId: u.head.employeeId, reason: 'HEAD_IN_GROUP' }] });
    expect(await h.requestRows()).toBe(rows);
  });

  it('BR-MF1-07c: checks the people approved again when the approver decides: a request that is blocked now goes back to its head, and nobody is decided (AC-9)', async () => {
    counter += 1;
    const u = await h.departmentWithHead(`P-Y${counter}`);
    const plan = await h.planOf(await h.subscription(100));
    const people = await h.colleagues(u, 2);
    const version = await h.budgetFor(u, { total: 1_000_000 * M });
    const following = await h.budgetFor(u, { total: 1_000_000 * M, year: h.next });
    const id = await h.groupWaiting(u, plan, people);
    const spent = await h.steps(id, 'SPEND_APPROVAL');
    expect(spent).toHaveLength(1);
    // All the money is held against the budget after the request was sent on, so the check made again is not an ordinary one any more.
    await h.commit(u, version.id, h.year, 1_000_000 * M, 'HELD');
    await h.commit(u, following.id, h.next, 1_000_000 * M, 'HELD');

    const bounced = await h
      .decideSpendLines(id, { lines: people.map((person) => approve(person.employeeId)) }, h.boss.account)
      .expect(409);

    expect(h.codeOf(bounced)).toBe('SPEND.RECHECKED_RETURNED_TO_HEAD');
    expect((bounced.body as { error: { details: { reasons: string[] } } }).error.details.reasons).toEqual([
      'OVER_RESERVE',
    ]);
    expect(await h.lineStates(id)).toEqual(['NEED_CONFIRMED', 'NEED_CONFIRMED']);
    expect(await h.commitments(id)).toEqual([]);
    expect((await h.steps(id, 'SPEND_APPROVAL')).map((step) => step.state)).toEqual(['CLOSED']);
    expect(await h.state(id)).toBe('AWAITING_SPEND_SUBMISSION');
  });

  it('has no line of the spending approver any more: the group is refused for that line, and nothing is written (US-05-17 AC-18, D-S21)', async () => {
    const u = await unit();
    const plan = await h.planOf(await h.subscription(10));
    const [e1] = await h.colleagues(u, 1);
    const approver = await h.colleague(u);
    await h.setRole('SPENDING_APPROVER', approver);
    const rows = await h.requestRows();
    try {
      const refused = await h.submitGroup(h.groupBody(plan, [e1, approver]), u.head.account).expect(422);

      expect(h.codeOf(refused)).toBe('GROUP_REQUEST.LINES_REFUSED');
      expect(h.detailsOf(refused)).toEqual({
        lines: [{ employeeId: approver.employeeId, reason: 'SPENDING_APPROVER' }],
      });
      expect(await h.requestRows()).toBe(rows);
    } finally {
      await h.setRole('SPENDING_APPROVER', h.boss);
    }
  });
});
