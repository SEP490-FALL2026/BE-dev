import { randomUUID } from 'node:crypto';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatMonthSubscriptionService } from '../../../src/modules/budgets/seat-month/seat-month-subscription.service';
import { AssignmentChainRepo } from '../../../src/modules/licensing/seat-history/assignment-chain.repo';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';
import type { Unit } from '../../support/spend-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new RenewalHarness();
const periodStart = '2026-11-01';
const oldEnd = '2026-11-30';
const nextStart = '2026-12-01';
const grantedOn = '2026-12-10';

async function fixture(validFrom: string, pending: boolean) {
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
  const requestId = pending
    ? await pendingGrant({ department, head, member: employee }, planId)
    : await completedGrant(department, employee, planId);
  const assignmentId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
       account_identifier, normalized_account_identifier, valid_from, valid_from_basis, granted_on, created_by_app_user_id)
     VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7, 'RECORDED', $8, $9)`,
    [
      assignmentId,
      h.seed.organizationId,
      planId,
      subscriptionId,
      employee.employeeId,
      employee.account.email,
      validFrom,
      pending ? null : grantedOn,
      h.it1.appUserId,
    ],
  );
  const taskId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO provisioning_tasks
       (id, organization_id, assignment_id, kind, channel, status, max_attempts, request_id, claimed_at,
        claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
     VALUES ($1, $2, $3, 'GRANT', 'MANUAL', $4, 4, $5, now(), $6,
             CASE WHEN $7::bool THEN NULL ELSE now() END,
             CASE WHEN $7::bool THEN NULL ELSE $6::uuid END,
             CASE WHEN $7::bool THEN NULL ELSE 'Late grant' END, $6)`,
    [
      taskId,
      h.seed.organizationId,
      assignmentId,
      pending ? 'IN_PROGRESS' : 'COMPLETED',
      requestId,
      h.it1.appUserId,
      pending,
    ],
  );

  return { subscriptionId, line, assignmentId, taskId, requestId, departmentId: department.id };
}

async function pendingGrant(unit: Unit, planId: string) {
  await h.budgetFor(unit, { total: 100_000_000 });
  const id = await h.waitingForApprover(unit, planId, { amount: 310000 });
  await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
  await h.ctx.sql.query("UPDATE access_requests SET state = 'EXECUTING' WHERE id = $1", [id]);

  return id;
}

async function completedGrant(department: Unit['department'], employee: Unit['member'], planId: string) {
  const requestId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO access_requests
       (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind,
        budget_year, amount_months, amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
     VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Late grant', 1,
             '{"version":1}', $7, '2026-11-20T00:00:00Z', 'PRICED', 'RECURRING', 2026, 1, 310000, 'VND', 310000, 310000, 'MONTHLY')`,
    [requestId, h.seed.organizationId, planId, employee.employeeId, department.id, department.unitId, h.it1.appUserId],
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

async function carried(assignmentId: string) {
  return (
    await h.ctx.sql.query<{
      ended: string;
      cancelled: boolean;
      successor: string;
      starts: string;
      subscription: string;
    }>(
      `SELECT a.valid_until::text AS ended, a.cancelled_at IS NOT NULL AS cancelled, n.id AS successor,
            n.valid_from::text AS starts, n.subscription_id AS subscription
       FROM license_assignments a JOIN license_assignments n ON n.predecessor_id = a.id
      WHERE a.id = $1`,
      [assignmentId],
    )
  ).rows[0];
}

describe('late subscription renewal with a December grant (PostgreSQL)', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it.each([
    ['VD-G7', '2026-11-25', false],
    ['VD-G7b', grantedOn, true],
  ])('%s carries a completed grant from December 10 and preserves its request', async (_case, validFrom, cancelled) => {
    const { subscriptionId, line, assignmentId, requestId, departmentId } = await fixture(validFrom, false);
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await record(subscriptionId, line).expect(201);
    const right = await carried(assignmentId);
    expect(right).toMatchObject({ ended: grantedOn, cancelled, starts: grantedOn });
    expect(typeof right.successor).toBe('string');
    const chain = h.ctx.app.get(AssignmentChainRepo);
    const grant = await h.ctx.app.get(TransactionRunner).run((tx) => chain.grantOfChain(tx, right.successor));
    expect(grant?.requestId).toBe(requestId);
    if (cancelled) {
      const service = h.ctx.app.get(SeatMonthSubscriptionService);
      const runner = h.ctx.app.get(TransactionRunner);
      const now = new Date('2027-01-01T05:00:00Z');
      await runner.run((tx) => service.charge(tx, subscriptionId, nextStart, now));
      await runner.run((tx) => service.charge(tx, right.subscription, nextStart, now));
      const { rows } = await h.ctx.sql.query(
        `SELECT subscription_id, days, amount_minor::text AS amount FROM seat_month_charges
          WHERE subscription_id = ANY($1::uuid[]) AND department_id = $2 AND month = $3`,
        [[subscriptionId, right.subscription], departmentId, nextStart],
      );
      expect(rows).toEqual([{ subscription_id: right.subscription, days: 22, amount: '266129' }]);
    }
  });

  it('VD-G7f refuses an open grant and carries it after IT completes it', async () => {
    const { subscriptionId, line, assignmentId, taskId } = await fixture(grantedOn, true);
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    const refused = await record(subscriptionId, line).expect(409);
    expect(h.codeOf(refused)).toBe('SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS');
    expect(await carried(assignmentId)).toBeUndefined();
    pretendBusinessToday(h.ctx.app, grantedOn);
    await h.complete(taskId, { evidence: 'Done' }).expect(200);
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await record(subscriptionId, line).expect(201);
    expect(await carried(assignmentId)).toMatchObject({ ended: grantedOn, cancelled: true, starts: grantedOn });
  });
});
