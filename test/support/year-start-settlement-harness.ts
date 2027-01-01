import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { YearStartCommitmentsService } from '../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { insertPendingEvidence } from './evidence-file';
import { GroupHarness, type Colleague } from './group-harness';
import { k1Checklist } from './k1-checklist';
import { pretendBusinessToday } from './pretend-today';
import { revocationRequest } from './provisioning-completion';
import type { Unit } from './spend-harness';

export interface CommitmentRow {
  year: number;
  amount_minor: string;
  origin: string;
  seat_monthly_minor: string | null;
}

export function yearStartSettlementHarness() {
  const h = new GroupHarness();
  let counter = 0;

  async function resetRuns() {
    // The year of the suite is done (as it is once its pass ran), and nothing is for the year that begins: the pass of a test is the first of it.
    await h.ctx.sql.query(
      `INSERT INTO year_start_commitment_runs (organization_id, year, started_at, completed_at)
       SELECT id, $1, now(), now() FROM organizations ON CONFLICT DO NOTHING`,
      [h.year],
    );
    await h.ctx.sql.query(`DELETE FROM year_start_commitment_runs WHERE year = $1`, [h.next]);
  }

  /** A department with room in the budget of this year and the next, whose people are in it since 01/01 (the fixed days come before the real one). */
  const unit = async (): Promise<Unit> => {
    counter += 1;
    const made = await h.departmentWithHead(`P-KEPT${counter}`);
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
  const setPrice = async (subscriptionId: string, monthly: number) => {
    await h.ctx.sql.query(
      `UPDATE subscriptions SET unit_price_minor = $2, monthly_unit_price_minor = $2, price_reporting_minor = $2 WHERE id = $1`,
      [subscriptionId, monthly],
    );
    await h.ctx.sql.query(`UPDATE subscription_lines SET monthly_unit_price_minor = $2 WHERE subscription_id = $1`, [
      subscriptionId,
      monthly,
    ]);
  };
  /** A plan of that kind at that price a month, and the subscription that sets the price. */
  const planAt = async (kind: 'K1' | 'K2', monthly: number) => {
    const subscription = await h.subscription(100, kind);
    await setPrice(subscription, monthly);

    return { subscription, plan: await h.planOf(subscription) };
  };
  /**
   * The people of a department for a group: they are made on the real day, and the fixed days come after their start, so the hire date and
   * the day they belong to the department (`valid_from` of the placement, the real day of today) go back to 01/01 as `unit()` does for the
   * first ones. Left at the real day, the people belong to the department only from today and the days after 15/11 count them out.
   */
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
  /** A request of the member for months of use (null: no end), sent on by the head and approved as spend by the approver on `day`. */
  const approvedOn = async (
    u: Unit,
    plan: string,
    termMonths: number | null | undefined,
    day: string,
  ): Promise<string> => {
    pretendBusinessToday(h.ctx.app, day);
    const sent = await h.sent(u.member, plan, { termMonths });
    await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.sendOn([sent.id], u.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return sent.id;
  };
  const kept = async (requestId: string) =>
    (
      await h.ctx.sql.query<{ amount_minor: string; next_year_amount_minor: string | null }>(
        `SELECT amount_minor::text, next_year_amount_minor::text FROM access_requests WHERE id = $1`,
        [requestId],
      )
    ).rows[0];
  const passOn = (day = `${h.next}-01-01`) => {
    pretendBusinessToday(h.ctx.app, day);

    return h.ctx.app.get(YearStartCommitmentsService, { strict: false }).run(new Date());
  };
  const rows = async (requestId: string): Promise<CommitmentRow[]> =>
    (
      await h.ctx.sql.query<CommitmentRow>(
        `SELECT year, amount_minor::text, origin::text, seat_monthly_minor::text
           FROM budget_commitments WHERE request_id = $1 AND year = $2`,
        [requestId, h.next],
      )
    ).rows;
  /** The group of these people for months of use, sent on and approved as spend on `day`, every person approved. */
  const groupApprovedOn = async (
    u: Unit,
    plan: string,
    group: readonly Colleague[],
    day: string,
    months = 9,
  ): Promise<string> => {
    pretendBusinessToday(h.ctx.app, day);
    const id = await h.groupWaiting(u, plan, group, { termMonths: months });
    await h
      .decideSpendLines(
        id,
        { lines: group.map((person) => ({ employeeId: person.employeeId, decision: 'APPROVE' })) },
        h.boss.account,
      )
      .expect(200);

    return id;
  };
  /** A seat of the group granted to the person by the IT Admin and carried out. */
  const granted = async (requestId: string, subscriptionId: string, person: Colleague): Promise<void> => {
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId, subscriptionId, beneficiaryEmployeeId: person.employeeId }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
  };

  const grantMonthlyK1 = async (requestId: string, subscriptionId: string, day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId, subscriptionId }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { k1Checklist: k1Checklist('GRANT', 'Confirmed with the vendor') }).expect(200);
  };

  async function monthHolds(id: string) {
    return (
      await h.ctx.sql.query<{ month: string; share: string; released: string }>(
        `SELECT m.month::text, m.share_minor::text AS share, m.released_minor::text AS released
         FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id
        WHERE c.request_id = $1 AND c.year = $2 ORDER BY m.month`,
        [id, h.next],
      )
    ).rows;
  }

  async function openGrant(requestId: string, subscriptionId: string, day: string, employeeId?: string) {
    pretendBusinessToday(h.ctx.app, day);
    const task = h.dataOf<{ task: { id: string } }>(
      await h
        .grantLine({ requestId, subscriptionId, ...(employeeId ? { beneficiaryEmployeeId: employeeId } : {}) }, h.it1)
        .expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    return task.id;
  }

  async function finishGrant(task: string, day: string) {
    pretendBusinessToday(h.ctx.app, day);
    await h.complete(task, { evidence: 'Invited by work email' }).expect(200);
  }

  async function finishRevocation(
    requestId: string,
    employeeId: string,
    day: string,
    body: object = {
      completion: 'ACCOUNT_REMOVED',
      evidence: 'Access removed',
    },
  ) {
    const taskId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (
         id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
         default_responsible_employee_id, revocation_source
       )
       SELECT $1, a.organization_id, a.id, 'REVOKE', 'MANUAL', 3, true, $4, 'RETURN'
         FROM provisioning_tasks t JOIN license_assignments a ON a.id = t.assignment_id
        WHERE t.kind = 'GRANT' AND t.request_id = $2 AND a.employee_id = $3`,
      [taskId, requestId, employeeId, h.it1.employeeId],
    );
    await h.ctx.sql.query(
      "INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role) VALUES (gen_random_uuid(), $1, 'RETURN', 'SYSTEM')",
      [taskId],
    );
    pretendBusinessToday(h.ctx.app, day);
    await h.claim(taskId).expect(200);
    const evidence = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });
    const completion = revocationRequest(taskId, { ...body, evidenceDocumentIds: [evidence] });
    await request(h.server()).post(completion.path).set(h.as(h.it1)).send(completion.body).expect(200);
  }

  async function carries(u: Unit, requestId: string) {
    const response = await request(h.server())
      .get(`/api/v1/budget-cycles/${h.next}/carried-over?costCenterId=${u.department.unitId}`)
      .set(h.as(h.finance))
      .expect(200);
    const data = h.dataOf<{
      lateGrantCarries: { requestId: string; employeeId: string }[];
      items: { requestId: string; amount: unknown }[];
    }>(response);
    return {
      extra: data.lateGrantCarries.filter((row) => row.requestId === requestId),
      items: data.items.filter((row) => row.requestId === requestId),
    };
  }

  function contract(employeeId: string, endOn: string | null) {
    return h.ctx.sql.query(
      `UPDATE employees SET employment_type = CASE WHEN $2::date IS NULL THEN 'STAFF'::"EmploymentType"
                                                  ELSE 'INTERN'::"EmploymentType" END, contract_end_date = $2
        WHERE id = $1`,
      [employeeId, endOn],
    );
  }

  return {
    h,
    resetRuns,
    unit,
    setPrice,
    planAt,
    people,
    approvedOn,
    kept,
    passOn,
    rows,
    groupApprovedOn,
    granted,
    grantMonthlyK1,
    monthHolds,
    openGrant,
    finishGrant,
    finishRevocation,
    carries,
    contract,
  };
}
