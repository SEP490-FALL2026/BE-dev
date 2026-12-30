import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SubscriptionRenewalSweepService } from '../../../src/modules/licensing/subscription-renewal/subscription-renewal-sweep.service';
import { OffboardingHarness, type CaseWire } from '../../support/offboarding-harness';
import { nextPeriod } from '../../support/subscription-periods';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Department } from '../../support/request-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new OffboardingHarness();
const oldEnd = '2026-12-31';
const newStart = '2027-01-01';
const afterRenewal = '2027-01-04';
const start = '2026-12-01';
let department: Department;
let serial = 0;

function day(value: string) {
  pretendBusinessToday(h.ctx.app, value);
  jest.spyOn(h, 'today').mockReturnValue(value);
}

async function fixture() {
  day(oldEnd);
  const world = await lineWorld(h.ctx.sql);
  const { vendorId, workspaceId } = await world.vendor('Figma automatic');
  const planId = await world.plan(vendorId, 'Figma professional');
  const subscriptionId = await world.period(planId, workspaceId, {
    quantity: 5,
    startDate: start,
    endDate: oldEnd,
    autoRenew: true,
  });
  await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
    subscriptionId,
    h.it1.employeeId,
  ]);
  await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
    workspaceId,
    h.it1.employeeId,
  ]);
  const lineId = await world.line(subscriptionId, workspaceId, planId, { ledgerOpenedOn: start });
  await world.adjust(lineId, start, 5);
  const person = await h.worker(department, `E-G8-${++serial}`);
  for (let index = 0; index < 5; index += 1) {
    const employeeId = index === 0 ? person.employeeId : await world.person(`KEEP-${index}`);
    await world.seat(subscriptionId, planId, employeeId, start);
  }
  const {
    rows: [right],
  } = await h.ctx.sql.query<{ id: string }>(
    'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
    [subscriptionId, person.employeeId],
  );
  return { person, subscriptionId, assignmentId: right.id, planId };
}

async function holdJanuary({ assignmentId, planId, person }: Awaited<ReturnType<typeof fixture>>) {
  const requestId = randomUUID();
  const renewalId = randomUUID();
  await h.ctx.sql.query(
    `WITH requests AS (
       INSERT INTO access_requests
         (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
          business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind,
          budget_year, amount_months, amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
       SELECT id, $3, type::"AccessRequestType", 'PAID_IN_CATALOG', state::"AccessRequestState", $4, $5, $6, $7, 'Figma', 1,
              '{"version":1}', $8, '2026-12-01T00:00:00Z', 'PRICED', 'RECURRING', year, 1, 310000,
              'VND', 310000, 310000, 'MONTHLY'
       FROM (VALUES ($1::uuid, 'GRANT', 'COMPLETED', 2026), ($2::uuid, 'RENEWAL', 'AWAITING_EXECUTION', 2027))
         AS r(id, type, state, year)
       RETURNING id
     ), beneficiaries AS (
       INSERT INTO access_request_beneficiaries (request_id, employee_id, position)
       SELECT id, $5, 1 FROM requests
     ), renewal AS (
       INSERT INTO access_request_renewals
          (request_id, assignment_id, previous_expected_end_date, new_expected_end_date, consecutive_months)
       SELECT id, $9, '2026-12-31', '2027-01-31', 2 FROM requests WHERE id = $2
     ), grant_task AS (
       INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id,
         max_attempts, claimed_at, claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
       SELECT gen_random_uuid(), $3, $9, 'GRANT', 'MANUAL', 'COMPLETED', id, 3, now(), $8, now(), $8, 'Figma', $8
       FROM requests WHERE id = $1
     ), commitment AS (
       INSERT INTO budget_commitments (id, organization_id, request_id, cost_center_id, year, amount_minor, currency,
         state, unattached_reason, seat_monthly_minor)
       SELECT gen_random_uuid(), $3, id, $7, 2027, 310000, 'VND', 'HELD', 'NO_BUDGET', 310000 FROM requests WHERE id = $2
       RETURNING id
     )
     INSERT INTO budget_commitment_months (commitment_id, month, seat_count, share_minor)
     SELECT id, '2027-01-01', 1, 310000 FROM commitment`,
    [
      requestId,
      renewalId,
      h.seed.organizationId,
      planId,
      person.employeeId,
      department.id,
      department.unitId,
      h.it1.appUserId,
      assignmentId,
    ],
  );
  return renewalId;
}

async function recordDeparture(
  person: Awaited<ReturnType<typeof fixture>>['person'],
  mode: 'BLOCK_NOW' | 'WITH_LAST_DAY' = 'BLOCK_NOW',
) {
  const departure = await h.recordedCase(person, {
    accessBlockMode: mode,
    lastWorkingDay: mode === 'BLOCK_NOW' ? undefined : oldEnd,
  });
  await h
    .revokeRights(departure.id, {
      accountLock: {
        note: 'Đã khóa tài khoản công ty, phiên và token',
        evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')],
      },
    })
    .expect(200);
  return departure;
}

async function sweep(date: string) {
  day(date);
  return h.ctx.app.get(SubscriptionRenewalSweepService).sweep(new Date(`${date}T04:00:00Z`));
}

async function renewedFrom(subscriptionId: string) {
  return (
    await h.ctx.sql.query<{ id: string; start: string; quantity: number }>(
      'SELECT id, start_date::text AS start, purchased_quantity AS quantity FROM subscriptions WHERE renewed_from_id = $1',
      [subscriptionId],
    )
  ).rows;
}

async function incident(subscriptionId: string) {
  return (
    await h.ctx.sql.query<{ recipient: string; count: string | null }>(
      `SELECT recipient_employee_id AS recipient, params->>'leftRevokingCount' AS count FROM in_app_notifications
     WHERE code = 'SUBSCRIPTION_AUTO_RENEWAL_INCIDENT' AND params->>'subscriptionId' = $1 ORDER BY recipient_employee_id`,
      [subscriptionId],
    )
  ).rows;
}

describe('automatic renewal with open revocations (PostgreSQL)', () => {
  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-D6-G8');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
  }, 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-G8/VD-G8b/VD-G8c leaves the open revocation behind, keeps five paid seats, and records the incident once', async () => {
    const given = await fixture();
    const { person, subscriptionId, assignmentId } = given;
    const departure = await recordDeparture(person);
    await h.blockPass();
    await h
      .lockMailbox(departure.id, {
        note: 'Đã khóa hộp thư',
        evidenceDocumentIds: [await h.evidenceForLock('MAILBOX_LOCK_EVIDENCE')],
      })
      .expect(200);
    const taskId = await h.liveTaskOf(assignmentId);
    expect(taskId).not.toBeNull();
    expect((await h.caseRow(departure.id)).state).toBe('LEFT');

    await sweep(newStart);
    const next = await renewedFrom(subscriptionId);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ start: newStart, quantity: 5 });
    const carried = await h.ctx.sql.query<{ predecessor_id: string }>(
      'SELECT predecessor_id FROM license_assignments WHERE subscription_id = $1',
      [next[0].id],
    );
    expect(carried.rows).toHaveLength(4);
    expect(carried.rows.map((row) => row.predecessor_id)).not.toContain(assignmentId);
    expect((await h.assignmentRow(assignmentId)).valid_until).toBe(newStart);
    expect(await h.liveTaskOf(assignmentId)).toBe(taskId);
    const notices = await incident(subscriptionId);
    expect(notices).toContainEqual({ recipient: h.it1.employeeId, count: '1' });
    expect(notices.every((notice) => notice.count === '1')).toBe(true);
    expect(new Set(notices.map((row) => row.recipient)).size).toBe(notices.length);

    await sweep(newStart);
    expect(await renewedFrom(subscriptionId)).toEqual(next);
    expect(await incident(subscriptionId)).toEqual(notices);

    day(afterRenewal);
    const refused = await h.cancelCase(departure.id, { reason: 'Nhân sự ở lại' }).expect(409);
    expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.CASE_LEFT');
    expect(await h.liveTaskOf(assignmentId)).toBe(taskId);
    expect((await h.assignmentRow(assignmentId)).valid_until).toBe(newStart);
    const read = async () => h.dataOf<CaseWire>(await h.readCase(departure.id).expect(200));
    expect((await read()).revocation.rightsWithoutCompletedTask).toBe(1);
    expect((await read()).closed).toBe(false);
    const renewalId = await holdJanuary(given);
    await h.claim(taskId as string).expect(200);
    await h
      .revoked(taskId as string, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã thu hồi quyền Figma' })
      .expect(200);
    expect((await h.assignmentRow(assignmentId)).valid_until).toBe(newStart);
    expect((await read()).revocation.rightsWithoutCompletedTask).toBe(0);
    const { rows } = await h.ctx.sql.query<{ end: string }>(
      `SELECT after->>'validUntil' AS end FROM audit_events WHERE action = 'PROVISIONING_TASK.REVOCATION_COMPLETED'
        AND resource_id = $1`,
      [taskId],
    );
    expect(rows).toEqual([{ end: newStart }]);
    const releases = await h.ctx.sql.query(
      `SELECT release.reason, release.amount_minor::text AS amount, release.reason_text AS reference
         FROM budget_commitment_releases release JOIN budget_commitments commitment ON commitment.id = release.commitment_id
        WHERE commitment.request_id = $1`,
      [renewalId],
    );
    expect(releases.rows).toEqual([{ reason: 'REVOKED', amount: '310000', reference: `revocationTask:${taskId}` }]);
    await h.departureClosurePass();
    expect((await h.caseRow(departure.id)).closed_at).not.toBeNull();
  });

  it('VD-G8e keeps refusing a manual result while a revocation is open', async () => {
    const { person, subscriptionId } = await fixture();
    await recordDeparture(person);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET billing_cycle = 'ANNUAL', commitment_term_months = 12, renewal_date = $2,
         notice_deadline = '2026-12-25' WHERE id = $1`,
      [subscriptionId, oldEnd],
    );
    const {
      rows: [line],
    } = await h.ctx.sql.query<{ id: string }>('SELECT id FROM subscription_lines WHERE subscription_id = $1', [
      subscriptionId,
    ]);
    const answer = await request(h.server())
      .post('/api/v1/subscription-renewals')
      .set(h.as(h.it1))
      .send({
        subscriptionId,
        lines: [{ subscriptionLineId: line.id, quantity: 5 }],
        outcome: 'AS_DECIDED',
        nextPeriod: {
          lines: [
            { subscriptionLineId: line.id, quantity: 5, monthlyUnitPrice: { amount: '375000', currency: 'VND' } },
          ],
          billingCycle: 'ANNUAL',
          startDate: newStart,
          endDate: '2027-12-31',
          noticeDeadline: '2027-12-25',
          autoRenew: true,
          allowsMidTermReduction: false,
        },
      });
    expect([answer.status, answer.body]).toEqual([409, expect.anything()]);
    expect(h.codeOf(answer)).toBe('SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS');
    expect(await renewedFrom(subscriptionId)).toEqual([]);
  });

  it.each([false, true])('VD-G8g withdraws a reason without reviving the old seat (claimed = %s)', async (claimed) => {
    const { person, subscriptionId, assignmentId } = await fixture();
    const departure = await recordDeparture(person, 'WITH_LAST_DAY');
    const taskId = await h.liveTaskOf(assignmentId);
    if (claimed) await h.claim(taskId as string).expect(200);
    await sweep(newStart);
    const [next] = await renewedFrom(subscriptionId);
    expect(next).toBeDefined();
    day(afterRenewal);

    const cancelled = await h.cancelCase(departure.id, { reason: 'Nhân sự ở lại' }).expect(200);
    expect(h.dataOf<{ revocationsWithdrawn: unknown }>(cancelled).revocationsWithdrawn).toMatchObject({
      cancelled: claimed ? 0 : 1,
      itAdminToClose: claimed ? 1 : 0,
    });
    expect((await h.assignmentRow(assignmentId)).valid_until).toBe(newStart);
    const { rowCount } = await h.ctx.sql.query(
      'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
      [next.id, person.employeeId],
    );
    expect(rowCount).toBe(0);
    const { rows } = await h.ctx.sql.query<{ open: boolean }>(
      `SELECT (after->>'assignmentStillOpen')::boolean AS open FROM audit_events
       WHERE resource_id = $1 AND action = 'PROVISIONING_TASK.CANCELLED'`,
      [taskId],
    );
    expect(rows).toEqual(claimed ? [] : [{ open: false }]);
  });

  it.each([
    ['cancelled right', null, null],
    ['right ending later', '2027-01-05', null],
    ['no continuation of the subscription', newStart, null],
    ['renewal successor', newStart, 'RENEWAL_CARRY'],
    ['in-place successor', newStart, 'REQUEST'],
  ] as const)('VD-G8f preserves the existing refusal when the task names a %s', async (_label, end, successor) => {
    const { assignmentId, subscriptionId } = await fixture();
    const { taskId } = await h.open(assignmentId, 'RETURN');
    await h.claim(taskId).expect(200);
    if (end === null) {
      await h.ctx.sql.query(
        'UPDATE license_assignments SET cancelled_at = now(), valid_until = valid_from WHERE id = $1',
        [assignmentId],
      );
    } else {
      await h.ctx.sql.query('UPDATE license_assignments SET valid_until = $2 WHERE id = $1', [assignmentId, end]);
    }
    if (successor !== null) {
      const renewed = await nextPeriod(h, subscriptionId, 'ACTIVE', newStart);
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
           account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
           predecessor_id, switch_source_assignment_id, granted_on, created_by_app_user_id)
         SELECT gen_random_uuid(), organization_id, kind, $3::"AssignmentSource", plan_id, $2, employee_id,
                account_identifier, normalized_account_identifier, $4, 'RECORDED',
                CASE WHEN $3 = 'RENEWAL_CARRY' THEN id ELSE NULL END,
                CASE WHEN $3 = 'REQUEST' THEN id ELSE NULL END,
                CASE WHEN $3 = 'REQUEST' THEN $4::date ELSE NULL END, $5
           FROM license_assignments WHERE id = $1`,
        [assignmentId, renewed, successor, newStart, h.it1.appUserId],
      );
    }
    day(afterRenewal);
    const before = await h.assignmentRow(assignmentId);
    const refused = await h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã thu hồi quyền Figma' });
    expect(refused.status).toBe(409);
    expect(h.codeOf(refused)).toBe('LICENSE_ASSIGNMENT.NOT_OPEN');
    expect(await h.assignmentRow(assignmentId)).toEqual(before);
    const { rowCount } = await h.ctx.sql.query(
      `SELECT id FROM audit_events WHERE resource_id = $1 AND action = 'PROVISIONING_TASK.REVOCATION_COMPLETED'`,
      [taskId],
    );
    expect(rowCount).toBe(0);
  });

  it.each(['other assignment', 'same assignment', 'withdrawn reason'] as const)(
    'VD-G8d does not record the automatic renewal with %s still open',
    async (kind) => {
      const { person, subscriptionId, assignmentId } = await fixture();
      await recordDeparture(person);
      const taskId = await h.liveTaskOf(assignmentId);
      if (kind === 'withdrawn reason') {
        await h.claim(taskId as string).expect(200);
        const {
          rows: [reason],
        } = await h.ctx.sql.query<{ id: string }>('SELECT id FROM provisioning_task_reasons WHERE task_id = $1', [
          taskId,
        ]);
        await h.ctx.sql.query(
          `UPDATE provisioning_task_reasons SET withdrawn_at = now(), withdrawn_by_app_user_id = $2,
             withdraw_cause = 'CASE_CANCELLED' WHERE id = $1`,
          [reason.id, h.it1.appUserId],
        );
      } else {
        const {
          rows: [other],
        } = await h.ctx.sql.query<{ id: string }>(
          'SELECT id FROM license_assignments WHERE subscription_id = $1 AND id <> $2 ORDER BY id LIMIT 1',
          [subscriptionId, assignmentId],
        );
        await h.ctx.sql.query(
          `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id,
                                           max_attempts, created_by_app_user_id)
           VALUES (gen_random_uuid(), $1, $2, 'GRANT', 'MANUAL', 'QUEUED', $3, 4, $4)`,
          [h.seed.organizationId, kind === 'same assignment' ? assignmentId : other.id, randomUUID(), h.it1.appUserId],
        );
      }
      const result = await sweep(newStart);
      expect(result.failed).toBeGreaterThan(0);
      expect(await renewedFrom(subscriptionId)).toEqual([]);
      expect(await incident(subscriptionId)).toEqual([]);
    },
  );
});
