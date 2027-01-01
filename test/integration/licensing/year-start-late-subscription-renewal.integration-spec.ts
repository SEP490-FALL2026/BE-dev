import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { YearStartCommitmentsService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';
import type { Unit } from '../../support/spend-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new RenewalHarness();
const periodStart = '2026-11-01';
const oldEnd = '2026-11-30';
const nextStart = '2026-12-01';
const grantedOn = '2026-12-10';

async function fixture(monthlyPrice = 310_000, approvalDay = '2026-11-20') {
  const world = await lineWorld(h.ctx.sql);
  const { vendorId, workspaceId } = await world.vendor('Late renewal');
  const planId = await world.plan(vendorId, 'Late renewal plan');
  const subscriptionId = await world.period(planId, workspaceId, {
    quantity: 1,
    startDate: periodStart,
    endDate: oldEnd,
  });
  const {
    department,
    head,
    members: [employee],
  } = await h.unit();
  await h.ctx.sql.query('UPDATE employee_placements SET valid_from = $2::date WHERE employee_id = $1', [
    employee.employeeId,
    '2026-01-05',
  ]);
  await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
    workspaceId,
    h.it1.employeeId,
  ]);
  await h.ctx.sql.query(
    `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
      commitment_term_months = 12, renewal_date = $3, notice_deadline = '2026-11-25' WHERE id = $1`,
    [subscriptionId, h.it1.employeeId, oldEnd],
  );
  const line = await world.line(subscriptionId, workspaceId, planId, {
    ledgerOpenedOn: periodStart,
    closedOn: oldEnd,
    closedReason: 'ENDED',
  });
  await world.adjust(line, periodStart, 1);
  const requestId = await completedGrant(department, head, employee, planId, monthlyPrice, approvalDay);
  const assignmentId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
       account_identifier, normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id, expected_end_date)
     VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7, 'RECORDED', $7, $8, '2027-03-09')`,
    [
      assignmentId,
      h.seed.organizationId,
      planId,
      subscriptionId,
      employee.employeeId,
      employee.account.email,
      grantedOn,
      h.it1.appUserId,
    ],
  );
  const taskId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO provisioning_tasks
       (id, organization_id, assignment_id, kind, channel, status, max_attempts, request_id, claimed_at,
        claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
     VALUES ($1, $2, $3, 'GRANT', 'MANUAL', 'COMPLETED', 4, $4, '2026-12-10T02:00:00Z', $5,
             '2026-12-10T03:00:00Z', $5, 'Late grant', $5)`,
    [taskId, h.seed.organizationId, assignmentId, requestId, h.it1.appUserId],
  );

  return { subscriptionId, line, assignmentId, requestId, department, employee };
}

async function completedGrant(
  department: Unit['department'],
  head: Unit['head'],
  employee: Unit['member'],
  planId: string,
  monthlyPrice: number,
  approvalDay: string,
) {
  const requestId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO access_requests
       (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind,
        budget_year, amount_months, amount_minor, next_year_amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
     VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Late grant', 3,
             '{"version":2,"branch":"PAID_IN_CATALOG","chain":["NEED","SPEND_APPROVAL","IT_EXECUTION"],"slaWorkingDays":3}', $7, $8, 'PRICED', 'RECURRING', 2026, 2, $9, $10, 'VND', $10, $10, 'MONTHLY')`,
    [
      requestId,
      h.seed.organizationId,
      planId,
      employee.employeeId,
      department.id,
      department.unitId,
      h.it1.appUserId,
      approvalDay,
      monthlyPrice * 2,
      monthlyPrice,
    ],
  );
  await h.ctx.sql.query(
    'INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)',
    [requestId, employee.employeeId],
  );
  await h.ctx.sql.query(
    `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row,
                                      sla_working_days, assigned_at, decided_at)
     VALUES (gen_random_uuid(), $1, 'NEED', 1, 'APPROVED', $2, 1, 3, $3, $4)`,
    [requestId, head.employeeId, approvalDay + 'T01:00:00Z', approvalDay + 'T02:00:00Z'],
  );
  return requestId;
}

function record(subscriptionId: string, subscriptionLineId: string) {
  return h.propose({
    subscriptionId,
    lines: [{ subscriptionLineId, quantity: 1 }],
    outcome: 'AS_DECIDED',
    nextPeriod: {
      lines: [{ subscriptionLineId, quantity: 1, monthlyUnitPrice: { amount: '375000', currency: 'VND' } }],
      billingCycle: 'ANNUAL',
      startDate: nextStart,
      endDate: '2027-11-30',
      noticeDeadline: '2027-11-20',
      autoRenew: false,
      allowsMidTermReduction: false,
    },
  });
}

async function pass() {
  pretendBusinessToday(h.ctx.app, '2027-01-01');
  await h.ctx.sql.query('DELETE FROM year_start_commitment_runs WHERE year = 2027');
  await h.ctx.app.get(YearStartCommitmentsService, { strict: false }).run(new Date('2027-01-01T04:00:00Z'));
}

async function commitments(requestId: string) {
  return (
    await h.ctx.sql.query<{ amount: string }>(
      'SELECT amount_minor::text AS amount FROM budget_commitments WHERE request_id = $1 AND year = 2027',
      [requestId],
    )
  ).rows;
}

async function revokeSuccessor(assignmentId: string) {
  const taskId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO provisioning_tasks (
       id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
       default_responsible_employee_id, revocation_source
     )
     SELECT $1, n.organization_id, n.id, 'REVOKE', 'MANUAL', 3, true, $3, 'RETURN'
       FROM license_assignments n WHERE n.predecessor_id = $2 AND n.source = 'RENEWAL_CARRY'`,
    [taskId, assignmentId, h.it1.employeeId],
  );
  await h.ctx.sql.query(
    "INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role) VALUES (gen_random_uuid(), $1, 'RETURN', 'SYSTEM')",
    [taskId],
  );
  pretendBusinessToday(h.ctx.app, '2027-01-15');
  await h.claim(taskId).expect(200);
  await h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Access removed' }).expect(200);
}

describe('December grants carried by late subscription renewal', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-S1a creates two monthly holds when the original assignment was replaced on its grant day', async () => {
    const { subscriptionId, line, assignmentId, requestId } = await fixture();
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await record(subscriptionId, line).expect(201);

    const successor = await h.ctx.sql.query(
      `SELECT a.cancelled_at IS NOT NULL AS cancelled, n.valid_from::text AS starts
         FROM license_assignments a JOIN license_assignments n ON n.predecessor_id = a.id
        WHERE a.id = $1 AND n.source = 'RENEWAL_CARRY'`,
      [assignmentId],
    );
    expect(successor.rows).toEqual([{ cancelled: true, starts: grantedOn }]);

    await pass();

    expect(await commitments(requestId)).toEqual([{ amount: '620000' }]);
    const months = await h.ctx.sql.query(
      `SELECT m.month::text, m.share_minor::text AS share
         FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id
        WHERE c.request_id = $1 AND c.year = 2027 ORDER BY m.month`,
      [requestId],
    );
    expect(months.rows).toEqual([
      { month: '2027-01-01', share: '310000' },
      { month: '2027-02-01', share: '310000' },
    ]);
    const holds = await h.ctx.sql.query(
      'SELECT months, granted_on::text FROM year_start_seat_holds WHERE request_id = $1 AND budget_year = 2027',
      [requestId],
    );
    expect(holds.rows).toEqual([{ months: 2, granted_on: grantedOn }]);
  });

  it('VD-S1b shows the same amount in the December carry-over and request cost views', async () => {
    const { subscriptionId, line, requestId, department, employee } = await fixture();
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await record(subscriptionId, line).expect(201);
    pretendBusinessToday(h.ctx.app, '2026-12-20');

    const carried = await request(h.server())
      .get(`/api/v1/budget-cycles/2027/carried-over?costCenterId=${department.unitId}`)
      .set(h.as(h.finance))
      .expect(200);
    expect(h.dataOf<{ lateGrantCarries: unknown[] }>(carried).lateGrantCarries).toEqual([
      {
        requestId,
        employeeId: employee.employeeId,
        extraMonths: 1,
        grantedOn,
        amount: { amount: '310000', currency: 'VND' },
      },
    ]);
    expect(h.dataOf<{ items: unknown[] }>(carried).items).toContainEqual(
      expect.objectContaining({
        requestId,
        amount: { amount: '620000', currency: 'VND' },
      }),
    );
    const detail = await request(h.server())
      .get(`/api/v1/access-requests/${requestId}`)
      .set(h.as(employee.account))
      .expect(200);
    expect(h.dataOf<{ request: { cost: unknown } }>(detail).request.cost).toMatchObject({
      currentYear: { amount: { amount: '310000' } },
      nextYear: { amount: { amount: '620000' } },
    });
  });

  it('VD-S1c returns the unused part of January and all of February after revocation', async () => {
    const { subscriptionId, line, assignmentId, requestId, department } = await fixture();
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await record(subscriptionId, line).expect(201);
    await pass();
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });

    await revokeSuccessor(assignmentId);

    const { rows } = await h.ctx.sql.query(
      `SELECT released_minor::text AS released, (amount_minor - released_minor)::text AS held
         FROM budget_commitments WHERE request_id = $1 AND year = 2027`,
      [requestId],
    );
    expect(rows).toEqual([{ released: '480000', held: '140000' }]);
  });

  it('VD-R1e hides the original carry after the successor right is revoked', async () => {
    const { subscriptionId, line, assignmentId, requestId, department } = await fixture(300_000, '2026-11-01');
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await record(subscriptionId, line).expect(201);
    await pass();
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });

    const carries = async () => {
      const response = await request(h.server())
        .get(`/api/v1/budget-cycles/2027/carried-over?costCenterId=${department.unitId}`)
        .set(h.as(h.finance))
        .expect(200);
      return h
        .dataOf<{ lateGrantCarries: { requestId: string }[] }>(response)
        .lateGrantCarries.filter((row) => row.requestId === requestId);
    };
    expect(await carries()).toHaveLength(1);
    await revokeSuccessor(assignmentId);
    expect(await carries()).toEqual([]);
  });

  it('VD-S1d keeps a cancelled assignment without a successor out of the pass', async () => {
    const { assignmentId, requestId } = await fixture();
    await h.ctx.sql.query(
      'UPDATE license_assignments SET cancelled_at = now(), valid_until = valid_from WHERE id = $1',
      [assignmentId],
    );

    await pass();

    expect(await commitments(requestId)).toEqual([]);
  });
});
