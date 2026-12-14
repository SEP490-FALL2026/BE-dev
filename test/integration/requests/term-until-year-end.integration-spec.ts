import request from 'supertest';
import { GroupHarness } from '../../support/group-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const h = new GroupHarness();

describe('termUntilYearEnd end-to-end rules (SPEC 1.7 §4.3, VD-19..VD-26)', () => {
  let subscriptionId: string;
  let planId: string;

  const setDay = (day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    setDay('2026-06-15');
    subscriptionId = await h.subscription(20);
    await h.ctx.sql.query(`UPDATE subscriptions SET start_date = '2026-01-01', end_date = '2027-12-31' WHERE id = $1`, [
      subscriptionId,
    ]);
    planId = await h.planOf(subscriptionId);
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  const makeUnit = async (code: string) => {
    const unit = await h.departmentWithHead(code);
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.roomFor(unit);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2020-01-01' WHERE id = ANY($1::uuid[])`, [
      [unit.head.employeeId, unit.member.employeeId],
    ]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2020-01-01' WHERE department_id = $1`, [
      unit.department.id,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = '2020-01-01' WHERE department_id = $1`, [
      unit.department.id,
    ]);
    return unit;
  };

  const approveAndGrant = async (requestId: string, unit: Awaited<ReturnType<typeof makeUnit>>, grantDay: string) => {
    await h.decide(requestId, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.sendOn([requestId], unit.head.account).expect(201);
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    setDay(grantDay);
    const task = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await request(h.server())
        .post('/api/v1/provisioning-tasks')
        .set(h.as(h.it1))
        .send({ requestId, subscriptionId })
        .expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Granted in vendor console' }, h.it1).expect(200);
    const row = (
      await h.ctx.sql.query<{ expected_end_date: string | null }>(
        `SELECT expected_end_date::text FROM license_assignments WHERE id = $1`,
        [task.assignmentId],
      )
    ).rows[0];
    return { assignmentId: task.assignmentId, expectedEndDate: row.expected_end_date };
  };

  it('VD-19 & VD-19b (MUT-12): omitted K2 submitted 15/06/2026 and granted 05/07/2026 ends on 31/12/2026', async () => {
    setDay('2026-06-15');
    const unit = await makeUnit('TUY-19B');
    const sent = await h.sent(unit.member, planId);

    expect(sent).toMatchObject({ termMonths: 7, termUntilYearEnd: true, expectedEndDate: null });
    expect(sent.pricing).toMatchObject({ amount: { amount: '7000000' }, nextYearAmount: null });

    const granted = await approveAndGrant(sent.id, unit, '2026-07-05');
    expect(granted.expectedEndDate).toBe('2026-12-31');
  });

  it('VD-19d (MUT-23): omitted K2 submitted 20/12/2026 (term_months 1) and granted 05/01/2027 runs 1 month to 04/02/2027', async () => {
    setDay('2026-12-20');
    const unit = await makeUnit('TUY-19D');
    const sent = await h.sent(unit.member, planId);

    expect(sent).toMatchObject({ termMonths: 1, termUntilYearEnd: true, expectedEndDate: null });
    await h.ctx.sql.query(`UPDATE access_requests SET submitted_at = '2026-12-20T05:00:00Z' WHERE id = $1`, [sent.id]);

    const granted = await approveAndGrant(sent.id, unit, '2027-01-05');
    expect(granted.expectedEndDate).toBe('2027-02-04');
  });

  it('VD-19e: NEW_SOFTWARE submitted without termMonths clears termUntilYearEnd and termMonths when IT concludes K4', async () => {
    setDay('2026-06-15');
    const unit = await makeUnit('TUY-19E');
    const proposed = h.dataOf<{ request: { id: string; termMonths: number | null; termUntilYearEnd: boolean } }>(
      await h.propose(h.proposeBody(), unit.member.account).expect(201),
    ).request;
    expect(proposed).toMatchObject({ termMonths: 7, termUntilYearEnd: true });

    await h.decide(proposed.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.saveAssessment(proposed.id, h.assessmentBody({ provisioningType: 'K4' }), h.it1).expect(200);
    await h.completeAssessment(proposed.id, h.it1).expect(200);

    const row = (
      await h.ctx.sql.query<{ term_months: number | null; term_until_year_end: boolean }>(
        `SELECT term_months, term_until_year_end FROM access_requests WHERE id = $1`,
        [proposed.id],
      )
    ).rows[0];
    expect(row).toEqual({ term_months: null, term_until_year_end: false });
  });

  it('VD-19f: supplement with termMonths: 5 clears termUntilYearEnd and updates term_months to 5', async () => {
    setDay('2026-06-15');
    const unit = await makeUnit('TUY-19F');
    const sent = await h.sent(unit.member, planId);
    expect(sent).toMatchObject({ termMonths: 7, termUntilYearEnd: true });

    await h.decide(sent.id, { decision: 'APPROVE' }, unit.head.account).expect(200);
    await h.addSupplement(sent.id, { termMonths: 5, reason: 'Shorter project' }, unit.head.account).expect(201);

    const row = (
      await h.ctx.sql.query<{ term_months: number | null; term_until_year_end: boolean }>(
        `SELECT term_months, term_until_year_end FROM access_requests WHERE id = $1`,
        [sent.id],
      )
    ).rows[0];
    expect(row).toEqual({ term_months: 5, term_until_year_end: false });
  });

  it('VD-21d & VD-24: group request submitted 15/06/2026 without termMonths caps per person (contract 30/09 = 4m, staff = 7m) and refuses null', async () => {
    setDay('2026-06-15');
    const unit = await makeUnit('TUY-21D');
    const [intern, staff] = await h.colleagues(unit, 2);
    await h.ctx.sql.query(
      `UPDATE employees SET hire_date = '2020-01-01', employment_type = 'INTERN', contract_end_date = '2026-09-30' WHERE id = $1`,
      [intern.employeeId],
    );
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2020-01-01' WHERE id = $1`, [staff.employeeId]);
    await h.ctx.sql.query(
      `UPDATE employee_placements SET valid_from = '2020-01-01' WHERE employee_id = ANY($1::uuid[])`,
      [[intern.employeeId, staff.employeeId]],
    );
    await h.ctx.sql.query(
      `UPDATE employee_placements SET valid_from = '2020-01-01' WHERE employee_id = ANY($1::uuid[])`,
      [[intern.employeeId, staff.employeeId]],
    );

    const refused = await h
      .submitGroup(h.groupBody(planId, [intern, staff], { termMonths: null }), unit.head.account)
      .expect(422);
    expect(h.codeOf(refused)).toBe('ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED');

    const sent = h.dataOf<{
      request: {
        id: string;
        termMonths: number | null;
        termUntilYearEnd: boolean;
        pricing: { amount: { amount: string }; nextYearAmount: unknown };
      };
    }>(await h.submitGroup(h.groupBody(planId, [intern, staff]), unit.head.account).expect(201)).request;

    expect(sent).toMatchObject({ termMonths: 7, termUntilYearEnd: true });
    expect(sent.pricing.amount.amount).toBe('11000000');
    expect(sent.pricing.nextYearAmount).toBeNull();
  });

  it('VD-26: renewal on 15/12/2026 for K2 seat ending 31/12/2026 without months starts 01/01/2027, 12 months, ends 31/12/2027', async () => {
    setDay('2026-06-15');
    const unit = await makeUnit('TUY-26');
    const sent = await h.sent(unit.member, planId);
    const { assignmentId } = await approveAndGrant(sent.id, unit, '2026-07-05');

    setDay('2026-12-15');
    const renewed = h.dataOf<{
      request: {
        termMonths: number | null;
        termUntilYearEnd: boolean;
        renewal: { newExpectedEndDate: string | null } | null;
      };
    }>(
      await request(h.server())
        .post('/api/v1/access-requests/renewals')
        .set(h.as(unit.member.account))
        .send({ assignmentId, businessReason: 'Continue next year' })
        .expect(201),
    ).request;

    expect(renewed).toMatchObject({
      termMonths: 12,
      termUntilYearEnd: true,
      renewal: { newExpectedEndDate: '2027-12-31' },
    });
  });
});
