import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { RunningUncommittedFactsService } from '../../../src/modules/budgets/running-uncommitted/running-uncommitted-facts.service';
import { GroupHarness, type Colleague } from '../../support/group-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();

/**
 * The running cost of the year after over real requests (redesign W8 B1; Owner D-10/F7 "tới ngày cuối của seat", `QĐ-104a`): a group of three for
 * 9 months at 600.000 a month, sent on and approved as spend on 15/11, granted by the IT Admin through the real routes. What the approval kept of
 * the year after is 4.800.000 for each person (Jan..Aug), and a seat counts that share, the same number the pass of 01/01 commits for it; a person
 * whose grant is gone holds nothing; a request that kept nothing counts its seats by months up to their last day, which a contractor has at the end of their
 * contract and a right of long use has not (the days are set by the real routes, never by editing a seat). This year a seat that is not held by a commitment
 * stops at its last day too (N1).
 */
describe('running uncommitted cost of the year after, over real requests and seats (integration, real PostgreSQL)', () => {
  let counter = 0;
  const TODAY = () => `${h.year}-11-20`;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  afterEach(() => jest.restoreAllMocks());

  /** A department with room in the budget, whose people are in it since 01/01. */
  const unit = async (): Promise<Unit> => {
    counter += 1;
    const made = await h.departmentWithHead(`P-RUN${counter}`);
    await h.roomFor(made);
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
  /** A K2 plan at 600.000 a month and the subscription that sets the price. */
  const planAt600 = async () => {
    const subscription = await h.subscription(100, 'K2');
    await h.ctx.sql.query(
      `UPDATE subscriptions SET unit_price_minor = 600000, monthly_unit_price_minor = 600000, price_reporting_minor = 600000 WHERE id = $1`,
      [subscription],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET monthly_unit_price_minor = 600000 WHERE subscription_id = $1`,
      [subscription],
    );

    return { subscription, plan: await h.planOf(subscription) };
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
  /** The group of these people for 9 months, sent on and approved as spend on 15/11, then each person granted a seat by the IT Admin. */
  const grantedGroup = async (
    u: Unit,
    group: readonly Colleague[],
    extra: Record<string, unknown> = { termMonths: 9 },
  ): Promise<{ id: string }> => {
    const { subscription, plan } = await planAt600();
    pretendBusinessToday(h.ctx.app, `${h.year}-11-15`);
    const id = await h.groupWaiting(u, plan, group, extra);
    await h
      .decideSpendLines(
        id,
        { lines: group.map((person) => ({ employeeId: person.employeeId, decision: 'APPROVE' })) },
        h.boss.account,
      )
      .expect(200);
    for (const person of group) {
      const task = h.dataOf<{ task: { id: string } }>(
        await h
          .grantLine({ requestId: id, subscriptionId: subscription, beneficiaryEmployeeId: person.employeeId }, h.it1)
          .expect(201),
      ).task;
      await h.claim(task.id).expect(200);
      await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
    }

    return { id };
  };
  /** The rows of the shares of the year after are never changed or deleted through the app: the test says what an older release left by writing them with the guards off. */
  const editLineAmounts = async (statement: string, params: unknown[]): Promise<void> => {
    await h.ctx.sql.query('ALTER TABLE access_request_line_amounts DISABLE TRIGGER USER');
    try {
      await h.ctx.sql.query(statement, params);
    } finally {
      await h.ctx.sql.query('ALTER TABLE access_request_line_amounts ENABLE TRIGGER USER');
    }
  };
  const ofYear = async (u: Unit, year: number): Promise<bigint> => {
    const facts = h.ctx.app.get(RunningUncommittedFactsService, { strict: false });

    return (await facts.ofYear(year, TODAY())).get(u.department.unitId) ?? 0n;
  };
  /** A person with a term: their contract ends on this day, so a right of theirs ends there (`QĐ-104a`, INV-07). */
  const contractorUntil = async (person: Colleague, contractEnd: string): Promise<void> => {
    await h.ctx.sql.query(`UPDATE employees SET employment_type = 'INTERN', contract_end_date = $2 WHERE id = $1`, [
      person.employeeId,
      contractEnd,
    ]);
  };

  it('counts each seat of the group by the share of its person, and a person whose contract ends before the year after holds nothing: 2 × 4.800.000 = 9.600.000', async () => {
    const u = await unit();
    const group = await people(u, 3);
    // The third person is a contractor whose contract ends on 18/11: the real routes end their right there (`QĐ-104a`, INV-07), long before 01/01.
    await contractorUntil(group[2], `${h.year}-11-18`);
    const { id } = await grantedGroup(u, group);
    const shares = await h.ctx.sql.query<{ amount_minor: string }>(
      `SELECT amount_minor::text FROM access_request_line_amounts WHERE request_id = $1 AND budget_year = $2 AND NOT held AND employee_id = ANY($3::uuid[])`,
      [id, h.next, [group[0].employeeId, group[1].employeeId]],
    );
    expect(shares.rows.map((row) => row.amount_minor)).toEqual(['4800000', '4800000']);

    expect(await ofYear(u, h.next)).toBe(9_600_000n);
  });

  it('counts the share of a person as the approval kept it, not the price: one share of 3.000.000 and one of 4.800.000 = 7.800.000', async () => {
    const u = await unit();
    const group = await people(u, 2);
    const { id } = await grantedGroup(u, group);
    await editLineAmounts(
      `UPDATE access_request_line_amounts SET amount_minor = 3000000 WHERE request_id = $1 AND employee_id = $2 AND budget_year = $3`,
      [id, group[0].employeeId, h.next],
    );

    expect(await ofYear(u, h.next)).toBe(7_800_000n);
  });

  it('reads a share kept in another currency than dong as no share: the seats count by months to their last day (14/08 = 8 months, 2 × 4.800.000 = 9.600.000)', async () => {
    const u = await unit();
    const group = await people(u, 2);
    const { id } = await grantedGroup(u, group);
    await editLineAmounts(
      `UPDATE access_request_line_amounts SET amount_minor = 3000000 WHERE request_id = $1 AND budget_year = $2`,
      [id, h.next],
    );
    expect(await ofYear(u, h.next)).toBe(6_000_000n);

    await editLineAmounts(
      `UPDATE access_request_line_amounts SET currency = 'USD' WHERE request_id = $1 AND budget_year = $2`,
      [id, h.next],
    );

    expect(await ofYear(u, h.next)).toBe(9_600_000n);
  });

  it('counts the seats of a request that kept nothing up to their last day, as the real routes set it: a contract that ends 25/11 nothing next year, one that ends 18/01 one month (600.000), a right of long use twelve each (2 × 7.200.000)', async () => {
    const u = await unit();
    const contractors = await people(u, 2);
    await contractorUntil(contractors[0], `${h.year}-11-25`);
    await contractorUntil(contractors[1], `${h.next}-01-18`);
    const lasting = await people(u, 2);
    const cut = await grantedGroup(u, contractors);
    const long = await grantedGroup(u, lasting, { termMonths: 12 });
    // Simulate legacy pre-D1 open-ended assignments without expected_end_date.
    await h.ctx.sql.query(`ALTER TABLE license_assignments DISABLE TRIGGER license_assignment_reject_change`);
    try {
      await h.ctx.sql.query(
        `UPDATE license_assignments SET expected_end_date = NULL WHERE source = 'REQUEST' AND employee_id = ANY($1::uuid[])`,
        [lasting.map((person) => person.employeeId)],
      );
    } finally {
      await h.ctx.sql.query(`ALTER TABLE license_assignments ENABLE TRIGGER license_assignment_reject_change`);
    }
    const ends = await h.ctx.sql.query<{ employee_id: string; expected_end_date: string | null }>(
      `SELECT employee_id, expected_end_date::text FROM license_assignments WHERE source = 'REQUEST' AND employee_id = ANY($1::uuid[])`,
      [[...contractors, ...lasting].map((person) => person.employeeId)],
    );
    expect(Object.fromEntries(ends.rows.map((row) => [row.employee_id, row.expected_end_date]))).toEqual({
      [contractors[0].employeeId]: `${h.year}-11-25`,
      [contractors[1].employeeId]: `${h.next}-01-18`,
      [lasting[0].employeeId]: null,
      [lasting[1].employeeId]: null,
    });
    // Requests of an older release kept nothing of the year after: the seats count by their months.
    for (const id of [cut.id, long.id]) {
      await editLineAmounts(`DELETE FROM access_request_line_amounts WHERE request_id = $1 AND budget_year = $2`, [
        id,
        h.next,
      ]);
    }

    expect(await ofYear(u, h.next)).toBe(15_000_000n);
  });

  it('N1, this year: a seat that no commitment holds stops at its last day: begun 05/10, ends 25/11 = October and November (1.200.000); with no end October to December (1.800.000)', async () => {
    const u = await unit();
    const { subscription } = await planAt600();
    const [ending, open] = await people(u, 2);
    // The baseline of the seats of a company, written by its import (no request, an end day when the person has one).
    pretendBusinessToday(h.ctx.app, TODAY());
    const emails = await h.ctx.sql.query<{ id: string; work_email: string }>(
      `SELECT id, work_email FROM employees WHERE id = ANY($1::uuid[])`,
      [[ending.employeeId, open.employeeId]],
    );
    const emailOf = (person: Colleague) => emails.rows.find((row) => row.id === person.employeeId)?.work_email ?? '';
    const file = [
      'employee_code,account_identifier,granted_on,expected_end_date',
      `${ending.code},${emailOf(ending)},${h.year}-10-05,${h.year}-11-25`,
      `${open.code},${emailOf(open)},${h.year}-10-05,`,
    ].join('\n');
    const preview = h.dataOf<{ id: string; previewVersion: number; summary: { errors: number } }>(
      await request(h.server())
        .post('/api/v1/seat-baseline-imports')
        .set(h.as(h.it1))
        .field('subscriptionId', subscription)
        .attach('file', Buffer.from(file, 'utf8'), 'seats.csv')
        .expect(201),
    );
    expect(preview.summary.errors).toBe(0);
    await request(h.server())
      .post(`/api/v1/seat-baseline-imports/${preview.id}/confirm`)
      .set(h.as(h.it1))
      .send({ previewVersion: preview.previewVersion, idempotencyKey: randomUUID() })
      .expect(200);

    expect(await ofYear(u, h.year)).toBe(3_000_000n);
  });
});
