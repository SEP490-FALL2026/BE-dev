import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request, { type Response } from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../../src/modules/budgets/public/budgets.api';
import { AssignmentCarryRepo } from '../../../src/modules/licensing/assignment/assignment-carry.repo';
import { LicensingOpenGrantsApi } from '../../../src/modules/licensing/public/licensing-open-grants.api';
import { LicensingSeatMonthApi } from '../../../src/modules/licensing/public/licensing-seat-month.api';
import { RevocationListeners } from '../../../src/modules/licensing/public/licensing.extension-points';
import { YearStartCatchUpListener } from '../../../src/modules/requests/grant/year-start-catch-up.listener';
import { YearStartCommitmentsRepo } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.repo';
import { YearStartCommitmentsService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { insertEmergencySeat } from '../../support/emergency-seat-db';
import { insertPendingEvidence } from '../../support/evidence-file';
import { waitForLockWaiters } from '../../support/lock-wait';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Department } from '../../support/request-harness';
import { carry } from '../../support/subscription-periods';
import { lineWorld } from '../../support/w3-lines-world';

const h = new OffboardingHarness();
const today = '2026-12-05';
const first = '2026-12-01';
const second = '2027-01-01';
const third = '2027-02-01';

async function renewedChain(
  department: Department,
  emergency: boolean,
  code: string,
  options: { periods?: 1 | 2 | 3; originalFrom?: string; anotherHolder?: boolean } = {},
) {
  const world = await lineWorld(h.ctx.sql);
  const { vendorId, workspaceId } = await world.vendor('Figma');
  const planId = await world.plan(vendorId, 'Figma');
  const originalFrom = options.originalFrom ?? first;
  const starts = [originalFrom < first ? originalFrom : first, second, third].slice(0, options.periods ?? 3);
  const ends = ['2026-12-31', '2027-01-31', '2027-02-28'];
  const periods: string[] = [];
  const lines: string[] = [];
  for (const [index, startDate] of starts.entries()) {
    const quantity = index === 1 && (emergency || options.anotherHolder) ? 2 : 1;
    const period = await world.period(planId, workspaceId, {
      startDate,
      endDate: ends[index],
      quantity,
      renewedFromId: periods.at(-1) ?? null,
    });
    const line = await world.line(period, workspaceId, planId, {
      ledgerOpenedOn: startDate,
      ...(index < starts.length - 1 ? { closedOn: ends[index], closedReason: 'RENEWED' } : {}),
      renewedFromLineId: lines.at(-1) ?? null,
    });
    await world.adjust(line, startDate, quantity, index === 0 ? 'INITIAL' : 'RENEWAL');
    periods.push(period);
    lines.push(line);
  }
  const holder = await h.worker(department, code);
  await world.seat(periods[0], planId, holder.employeeId, originalFrom);
  for (let index = 1; index < periods.length; index += 1) {
    await carry(h, periods[index - 1], periods[index], starts[index]);
  }

  if (options.anotherHolder) {
    await world.seat(periods[1], planId, await world.person('STAYS'), second);
  }

  if (emergency) {
    await h.ctx.sql.query(
      `UPDATE workspaces SET emergency_identity = 'breakglass@co', emergency_occupies_seat = true,
                              emergency_holder_employee_id = $2, emergency_last_reviewed_on = $3 WHERE id = $1`,
      [workspaceId, world.nam, second],
    );
    await insertEmergencySeat(
      h.ctx.sql,
      {
        world,
        vendorId,
        workspaceId,
        planId,
        subscriptionId: periods[1],
        lineId: lines[1],
      },
      { from: second, until: third },
    );
  }

  const { rows } = await h.ctx.sql.query<{ id: string }>(
    'SELECT id FROM license_assignments WHERE employee_id = $1 ORDER BY valid_from',
    [holder.employeeId],
  );
  return { ids: rows.map((row) => row.id), lines, periods, planId, holder, workspaceId };
}

async function rights(ids: string[]) {
  return (
    await h.ctx.sql.query<{ id: string; until: string | null; cancelled: boolean }>(
      `SELECT id, valid_until::text AS until, cancelled_at IS NOT NULL AS cancelled
     FROM license_assignments WHERE id = ANY($1::uuid[]) ORDER BY valid_from`,
      [ids],
    )
  ).rows;
}

async function counts(table: 'seat_changes' | 'seat_purchases', lines: string[]) {
  return (
    await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*) FROM ${table} WHERE subscription_line_id = ANY($1::uuid[])`,
      [lines],
    )
  ).rows[0].count;
}

async function claimedRevocation(successor: string, day: string) {
  const taskId = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
                                     default_responsible_employee_id, revocation_source)
     VALUES ($1, $2, $3, 'REVOKE', 'MANUAL', 3, true, $4, 'RETURN')`,
    [taskId, h.seed.organizationId, successor, h.it1.employeeId],
  );
  await h.ctx.sql.query(
    `INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role)
     VALUES (gen_random_uuid(), $1, 'RETURN', 'SYSTEM')`,
    [taskId],
  );
  pretendBusinessToday(h.ctx.app, day);
  await h.claim(taskId).expect(200);
  return taskId;
}

const complete = (taskId: string) =>
  h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã xóa tài khoản Figma' });

async function taskEndAudit(taskId: string) {
  return (
    await h.ctx.sql.query<{ after: { validUntil: string } }>(
      `SELECT after FROM audit_events WHERE resource_id = $1 AND action = 'PROVISIONING_TASK.REVOCATION_COMPLETED'`,
      [taskId],
    )
  ).rows.map(({ after }) => after.validUntil);
}

async function seedCommitments(department: Department, employeeId: string, planId: string, original: string) {
  const granted = randomUUID();
  const renewal = randomUUID();
  await h.ctx.sql.query('BEGIN');
  try {
    for (const [id, type, state, termMonths, year, amount, monthly] of [
      [granted, 'GRANT', 'COMPLETED', 1, 2026, 310000, 310000],
      [renewal, 'RENEWAL', 'AWAITING_EXECUTION', 12, 2027, 1200000, 100000],
    ] as const) {
      await h.ctx.sql.query(
        `INSERT INTO access_requests
         (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
          business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind,
          budget_year, amount_months, amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
         VALUES ($1, $2, $3, 'PAID_IN_CATALOG', $4, $5, $6, $7, $8, 'Figma', $9, '{"version":1}', $10,
                 '2026-12-01T00:00:00Z', 'PRICED', 'RECURRING', $11, $9, $12, 'VND', $13, $13, 'MONTHLY')`,
        [
          id,
          h.seed.organizationId,
          type,
          state,
          planId,
          employeeId,
          department.id,
          department.unitId,
          termMonths,
          h.it1.appUserId,
          year,
          amount,
          monthly,
        ],
      );
      await h.ctx.sql.query(
        'INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)',
        [id, employeeId],
      );
      await h.ctx.sql.query(
        `WITH commitment AS (
           INSERT INTO budget_commitments (id, organization_id, request_id, cost_center_id, year, amount_minor, currency,
             state, unattached_reason, seat_monthly_minor)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'VND', 'HELD', 'NO_BUDGET', $6)
           RETURNING id
         )
         INSERT INTO budget_commitment_months (commitment_id, month, seat_count, share_minor)
         SELECT id, month::date, 1, $6 FROM commitment, generate_series($7::date, $8::date, '1 month') AS month`,
        [
          h.seed.organizationId,
          id,
          department.unitId,
          year,
          amount,
          monthly,
          year === 2026 ? '2026-12-01' : '2027-01-01',
          `${year}-12-01`,
        ],
      );
    }
    await h.ctx.sql.query(
      `INSERT INTO access_request_renewals
         (request_id, assignment_id, previous_expected_end_date, new_expected_end_date, consecutive_months)
       VALUES ($1, $2, '2026-12-31', '2027-12-31', 13)`,
      [renewal, original],
    );
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id, max_attempts,
           claimed_at, claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, 'GRANT', 'MANUAL', 'COMPLETED', $3, 3, now(), $4, now(), $4, 'Đã cấp', $4)`,
      [h.seed.organizationId, original, granted, h.it1.appUserId],
    );
    await h.ctx.sql.query('COMMIT');
  } catch (error) {
    await h.ctx.sql.query('ROLLBACK');
    throw error;
  }
  return { granted, renewal };
}

async function releases(requestId: string) {
  return (
    await h.ctx.sql.query<{ reason: string; amount: string; reference: string }>(
      `SELECT r.reason, r.amount_minor::text AS amount, r.reason_text AS reference
       FROM budget_commitment_releases r JOIN budget_commitments c ON c.id = r.commitment_id
       WHERE c.request_id = $1 ORDER BY r.released_at, r.id`,
      [requestId],
    )
  ).rows;
}

async function grantOf(department: Department, chain: Awaited<ReturnType<typeof renewedChain>>) {
  const id = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO access_requests
       (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
        business_reason, term_months, policy, created_by_app_user_id, submitted_at, pricing_status, price_kind,
        budget_year, amount_months, amount_minor, next_year_amount_minor, amount_currency, unit_price_minor, monthly_price_minor, billing_cycle)
     VALUES ($1, $2, 'GRANT', 'PAID_IN_CATALOG', 'COMPLETED', $3, $4, $5, $6, 'Figma', 12, '{"version":1}', $7,
             '2026-12-15T00:00:00Z', 'PRICED', 'RECURRING', 2026, 1, 100000, 1200000, 'VND', 100000, 100000, 'MONTHLY')`,
    [
      id,
      h.seed.organizationId,
      chain.planId,
      chain.holder.employeeId,
      department.id,
      department.unitId,
      h.it1.appUserId,
    ],
  );
  await h.ctx.sql.query(
    'INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)',
    [id, chain.holder.employeeId],
  );
  await h.ctx.sql.query(
    `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, request_id, max_attempts,
         claimed_at, claimed_by_app_user_id, completed_at, completed_by_app_user_id, evidence, created_by_app_user_id)
     VALUES (gen_random_uuid(), $1, $2, 'GRANT', 'MANUAL', 'COMPLETED', $3, 3, now(), $4, '2026-12-15T03:00:00Z', $4, 'x', $4)`,
    [h.seed.organizationId, chain.ids[0], id, h.it1.appUserId],
  );
  return id;
}

describe('revocation of future renewal carries (PostgreSQL)', () => {
  let department: Department;
  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-G5');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
  }, 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it.each([false, true])(
    'VD-G5f completes a three-period chain at exact capacity (emergency = %s)',
    async (emergency) => {
      const { ids, lines } = await renewedChain(department, emergency, emergency ? 'E-G5F-E' : 'E-G5F-F');
      const [original, middle, successor] = ids;
      expect(ids).toHaveLength(3);
      const changes = await counts('seat_changes', lines);
      const purchases = await counts('seat_purchases', lines);
      const taskId = await claimedRevocation(successor, today);
      await complete(taskId).expect(200);

      expect(await rights(ids)).toEqual([
        { id: original, until: today, cancelled: false },
        { id: middle, until: second, cancelled: true },
        { id: successor, until: third, cancelled: true },
      ]);
      expect(await counts('seat_changes', lines)).toBe(changes);
      expect(await counts('seat_purchases', lines)).toBe(purchases);
      const { rows } = await h.ctx.sql.query<{ action: string; resource_id: string }>(
        `SELECT action, resource_id FROM audit_events
       WHERE after->>'revocationTaskId' = $1 AND resource_id = ANY($2::text[])`,
        [taskId, ids],
      );
      expect(rows).toHaveLength(3);
      expect(rows).toEqual(
        expect.arrayContaining([
          { action: 'LICENSE_ASSIGNMENT.ENDED', resource_id: original },
          { action: 'LICENSE_ASSIGNMENT.CANCELLED', resource_id: middle },
          { action: 'LICENSE_ASSIGNMENT.CANCELLED', resource_id: successor },
        ]),
      );
    },
  );

  it.each([
    ['VD-G5', 'E-G5', first, today, today, second, true],
    ['VD-G5c', 'E-G5C', first, '2027-01-03', second, '2027-01-03', false],
    ['VD-G5d', 'E-G5D', today, today, '2026-12-06', second, true],
  ] as const)(
    '%s ends the current right and audits the completion date',
    async (_vd, code, originalFrom, day, originalEnd, successorEnd, cancelled) => {
      const { ids } = await renewedChain(department, false, code, { originalFrom, periods: 2 });
      const [original, successor] = ids;
      const taskId = await claimedRevocation(successor, day);
      await complete(taskId).expect(200);
      expect(await rights(ids)).toEqual([
        { id: original, until: originalEnd, cancelled: false },
        { id: successor, until: successorEnd, cancelled },
      ]);
      expect(await taskEndAudit(taskId)).toEqual([cancelled ? originalEnd : successorEnd]);
    },
  );

  it('discards a future carry cancelled by revocation when reading the tail of that right', async () => {
    const {
      ids: [, successor],
    } = await renewedChain(department, false, 'E-VOID-TAIL', { periods: 2 });
    const terms = h.ctx.app.get(LicensingSeatMonthApi, { strict: false });
    const grants = h.ctx.app.get(LicensingOpenGrantsApi, { strict: false });
    const roots = { grantRequestIds: [], namedRoots: [{ requestId: randomUUID(), assignmentId: successor }] };
    expect((await terms.renewalCarryTailDatesOf([successor])).has(successor)).toBe(true);
    expect(await grants.listHeldSeatsOfRequests(roots, today)).toHaveLength(1);

    await complete(await claimedRevocation(successor, today)).expect(200);

    expect((await terms.renewalCarryTailDatesOf([successor])).has(successor)).toBe(false);
    expect(await grants.listHeldSeatsOfRequests(roots, today)).toEqual([]);
  });

  it.each([true, false])(
    'VD-G5e serializes the next renewal and revocation (revocation first = %s)',
    async (revokeFirst) => {
      const { ids, periods, workspaceId } = await renewedChain(department, false, revokeFirst ? 'E-G5EA' : 'E-G5EB', {
        periods: 2,
        anotherHolder: true,
      });
      const [original, successor] = ids;
      await h.ctx.sql.query(
        `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
                                commitment_term_months = 12, renewal_date = '2027-01-31',
                                notice_deadline = '2026-12-03', vendor_minimum_seats = 2 WHERE id = $1`,
        [periods[1], h.it1.employeeId],
      );
      await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
        workspaceId,
        h.it1.employeeId,
      ]);
      const taskId = await claimedRevocation(successor, today);
      const noteId = await insertPendingEvidence(h.ctx.sql, {
        organizationId: h.seed.organizationId,
        appUserId: h.it1.appUserId,
        purpose: 'RENEWAL_EVIDENCE',
      });
      const renew = () =>
        request(h.server())
          .post('/api/v1/subscription-renewals')
          .set(h.as(h.it1))
          .send({
            subscriptionId: periods[1],
            choice: 'RENEW',
            proposedQuantity: 2,
            outcome: 'AS_DECIDED',
            note: 'Hai seat là số lượng tối thiểu của hợp đồng',
            evidenceDocumentIds: [noteId],
            nextPeriod: {
              purchasedQuantity: 2,
              unitPrice: { amount: '4500000', currency: 'VND' },
              billingCycle: 'ANNUAL',
              startDate: third,
              endDate: '2028-01-31',
              noticeDeadline: '2028-01-01',
              autoRenew: true,
              allowsMidTermReduction: false,
            },
          });

      const writer = new Client({ connectionString: h.ctx.database.url });
      await writer.connect();
      const pending: Promise<Response>[] = [];
      try {
        await writer.query('BEGIN');
        await writer.query('SELECT id FROM subscriptions WHERE id = $1 FOR UPDATE', [periods[1]]);
        pending.push(Promise.resolve(revokeFirst ? complete(taskId) : renew()));
        void pending[0].catch(() => undefined);
        await waitForLockWaiters(h.ctx.sql, 1);
        pending.push(Promise.resolve(revokeFirst ? renew() : complete(taskId)));
        void pending[1].catch(() => undefined);
        await waitForLockWaiters(h.ctx.sql, 2);
        await writer.query('COMMIT');
        const [firstResponse, secondResponse] = await Promise.all(pending);
        const revoked = revokeFirst ? firstResponse : secondResponse;
        const renewed = revokeFirst ? secondResponse : firstResponse;
        expect(revoked.status).toBe(200);
        expect(renewed.status).toBe(revokeFirst ? 201 : 409);
        if (!revokeFirst) expect(h.codeOf(renewed)).toBe('SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS');
        const { rows: next } = await h.ctx.sql.query<{ id: string }>(
          'SELECT id FROM subscriptions WHERE renewed_from_id = $1',
          [periods[1]],
        );
        expect(next).toHaveLength(revokeFirst ? 1 : 0);
        expect(await rights(ids)).toEqual([
          { id: original, until: today, cancelled: false },
          { id: successor, until: second, cancelled: true },
        ]);
        const carried = await h.ctx.sql.query('SELECT id FROM license_assignments WHERE predecessor_id = $1', [
          successor,
        ]);
        expect(carried.rows).toEqual([]);
      } finally {
        await writer.query('ROLLBACK').catch(() => undefined);
        await writer.end();
        await Promise.allSettled(pending);
      }
    },
  );

  it('VD-G5e2 refuses a stale chain and retries with the new, noncontiguous predecessor', async () => {
    const { ids, periods } = await renewedChain(department, false, 'E-G5E2', {
      originalFrom: '2026-11-01',
      periods: 2,
    });
    const [original, successor] = ids;
    const taskId = await claimedRevocation(successor, today);
    const writer = new Client({ connectionString: h.ctx.database.url });
    await writer.connect();
    let pending: Promise<Response> | undefined;
    try {
      await writer.query('BEGIN');
      await writer.query('SELECT id FROM subscriptions WHERE id = $1 FOR UPDATE', [periods[0]]);
      pending = Promise.resolve(complete(taskId).expect(503));
      void pending.catch(() => undefined);
      await waitForLockWaiters(h.ctx.sql, 1);
      await writer.query("UPDATE license_assignments SET valid_until = '2026-11-30' WHERE id = $1", [original]);
      await writer.query('COMMIT');
      await pending;
      expect(await taskEndAudit(taskId)).toEqual([]);
      expect(await rights(ids)).toEqual([
        { id: original, until: '2026-11-30', cancelled: false },
        { id: successor, until: null, cancelled: false },
      ]);
    } finally {
      await writer.query('ROLLBACK').catch(() => undefined);
      await writer.end();
      await pending?.catch(() => undefined);
    }

    await complete(taskId).expect(200);
    expect(await rights(ids)).toEqual([
      { id: original, until: '2026-11-30', cancelled: false },
      { id: successor, until: second, cancelled: true },
    ]);
    expect(await taskEndAudit(taskId)).toEqual([today]);
  });

  it('VD-G5g cancels a future successor while leaving the gap and the predecessor intact', async () => {
    const {
      ids: [original, successor],
    } = await renewedChain(department, false, 'E-G5G', {
      periods: 2,
      originalFrom: '2026-11-01',
    });
    await h.ctx.sql.query("UPDATE license_assignments SET valid_until = '2026-11-30' WHERE id = $1", [original]);
    const task = await claimedRevocation(successor, today);

    await complete(task).expect(200);

    expect(await rights([original, successor])).toEqual([
      { id: original, until: '2026-11-30', cancelled: false },
      { id: successor, until: second, cancelled: true },
    ]);
    expect(await taskEndAudit(task)).toEqual([today]);
  });

  it.each([false, true])('VD-G5b/VD-G5h releases both commitments once (transfer paid = %s)', async (transferred) => {
    const { ids, planId, holder } = await renewedChain(department, false, transferred ? 'E-G5H' : 'E-G5B', {
      periods: 2,
    });
    const [original, successor] = ids;
    const { granted, renewal } = await seedCommitments(department, holder.employeeId, planId, original);
    const reference = `transfer:${randomUUID()}:assignment:${original}`;
    if (transferred) {
      await h.ctx.app.get(TransactionRunner).run((tx) =>
        h.ctx.app.get(BudgetsApi).releaseForRequest(tx, {
          requestId: granted,
          reason: 'TRANSFER_EFFECTIVE',
          reference,
          amounts: [{ year: 2026, amountMinor: 270000n, months: [{ month: first, amountMinor: 270000n }] }],
          now: new Date(`${today}T04:00:00Z`),
        }),
      );
    }
    const taskId = await claimedRevocation(successor, today);
    await complete(taskId).expect(200);
    expect(await releases(granted)).toEqual(
      transferred
        ? [{ reason: 'TRANSFER_EFFECTIVE', amount: '270000', reference }]
        : [{ reason: 'REVOKED', amount: '270000', reference: `revocationTask:${taskId}` }],
    );
    expect(await releases(renewal)).toEqual([
      { reason: 'REVOKED', amount: '1200000', reference: `revocationTask:${taskId}` },
    ]);
  });

  it('VD-G5i records one member reduction on the next payment day for an ordinary K2 right', async () => {
    const { ids, lines, periods } = await renewedChain(department, false, 'E-G5I', { periods: 1 });
    await h.ctx.sql.query(
      `UPDATE subscriptions SET seat_counting = 'MEMBERS', renewal_date = '2026-12-12' WHERE id = $1`,
      [periods[0]],
    );
    const taskId = await claimedRevocation(ids[0], today);
    await complete(taskId).expect(200);
    expect(await rights(ids)).toEqual([{ id: ids[0], until: today, cancelled: false }]);
    const { rows } = await h.ctx.sql.query(
      `SELECT reason, delta, effective_on::text AS day FROM seat_changes
       WHERE subscription_line_id = $1 AND source = 'MEMBER'`,
      [lines[0]],
    );
    expect(rows).toEqual([{ reason: 'REDUCE', delta: -1, day: '2026-12-12' }]);
  });

  it('VD-G5j rolls back the assignment writes when a completion listener fails and records a single retry', async () => {
    const { ids } = await renewedChain(department, false, 'E-G5J', { periods: 2 });
    const taskId = await claimedRevocation(ids[1], today);
    const listeners = h.ctx.app.get(RevocationListeners);
    const emit = listeners.emit.bind(listeners);
    const fault = jest.spyOn(listeners, 'emit').mockImplementation(async (tx, event) => {
      if (event.moment === 'AFTER_WORK') throw new Error('Test listener rejects completion');
      await emit(tx, event);
    });
    const before = await rights(ids);
    await complete(taskId).expect(500);
    expect(await rights(ids)).toEqual(before);
    expect(await taskEndAudit(taskId)).toEqual([]);
    fault.mockRestore();

    await complete(taskId).expect(200);
    const after = await rights(ids);
    await complete(taskId).expect(409);
    expect(await rights(ids)).toEqual(after);
    expect(await taskEndAudit(taskId)).toEqual([today]);
  });

  it.each([false, true])('proves both takeBack updates at exact capacity (emergency = %s)', async (emergency) => {
    const { ids } = await renewedChain(department, emergency, emergency ? 'E-G5FP-E' : 'E-G5FP-F');
    const [original, middle, successor] = ids;
    const carryRepo = h.ctx.app.get(AssignmentCarryRepo);
    const now = new Date(`${today}T04:00:00Z`);
    await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      expect(await carryRepo.takeBack(tx, middle, 'CANCELLED', now)).toBe(true);
      expect(await carryRepo.takeBack(tx, original, 'CANCELLED', now)).toBe(true);
      await tx.$executeRaw`UPDATE license_assignments SET valid_until = ${today}::date WHERE id = ${original}::uuid`;
    });
    expect(await rights(ids)).toEqual([
      { id: original, until: today, cancelled: false },
      { id: middle, until: second, cancelled: true },
      { id: successor, until: third, cancelled: true },
    ]);
  });

  it.each([
    ['VD-F9', 'after', 2],
    ['VD-F9', 'before', 2],
    ['VD-F9b', 'during', 2],
    ['VD-S2', 'after', 3],
    ['VD-S2', 'before', 3],
  ] as const)('%s settles the same amount when revocation completes %s the pass', async (_example, order, periods) => {
    const department = await h.departmentWithUnit(`P-YEAR-END-${periods}-${order}`);
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    const chain = await renewedChain(department, false, `REVOKE-${periods}-${order}`, {
      periods,
      originalFrom: '2026-12-01',
    });
    await h.ctx.sql.query(
      "UPDATE license_assignments SET granted_on = CASE WHEN id = $2 THEN '2026-12-15'::date ELSE granted_on END, expected_end_date = '2027-12-14' WHERE id = ANY($1::uuid[])",
      [chain.ids, chain.ids[0]],
    );
    const requestId = await grantOf(department, chain);
    await h.ctx.sql.query('DELETE FROM year_start_commitment_runs WHERE year = 2027');
    const pass = () =>
      h.ctx.app.get(YearStartCommitmentsService, { strict: false }).run(new Date('2027-01-02T03:00:00Z'));
    const task = await claimedRevocation(chain.ids.at(-1)!, '2027-01-02');

    const completeOnJanuary2 = async () => {
      await complete(task).expect(200);
      // The HTTP harness signs its tokens on the real clock. Backdate only the persisted task in this test database.
      await h.ctx.sql.query('BEGIN');
      try {
        await h.ctx.sql.query('ALTER TABLE provisioning_tasks DISABLE TRIGGER USER');
        await h.ctx.sql.query("UPDATE provisioning_tasks SET completed_at = '2027-01-02T02:00:00Z' WHERE id = $1", [
          task,
        ]);
        await h.ctx.sql.query('ALTER TABLE provisioning_tasks ENABLE TRIGGER USER');
        await h.ctx.sql.query('COMMIT');
      } catch (error) {
        await h.ctx.sql.query('ROLLBACK');
        throw error;
      }
    };
    if (order === 'before') {
      await completeOnJanuary2();
      await pass();
    } else if (order === 'after') {
      await pass();
      await completeOnJanuary2();
    } else {
      const repo = h.ctx.app.get(YearStartCommitmentsRepo, { strict: false });
      const finish = repo.complete.bind(repo);
      const completePass = jest.spyOn(repo, 'complete').mockImplementationOnce(async (...args) => {
        const { rows: commitments } = await h.ctx.sql.query(
          'SELECT id FROM budget_commitments WHERE request_id = $1 AND year = 2027',
          [requestId],
        );
        expect(commitments).toHaveLength(1);
        await completeOnJanuary2();
        return finish(...args);
      });
      try {
        await pass();
      } finally {
        completePass.mockRestore();
      }
      const catchUp = h.ctx.app.get(YearStartCatchUpListener, { strict: false });
      await h.ctx.app.get(TransactionRunner).run((tx) =>
        catchUp.handle(tx, {
          organizationId: h.seed.organizationId,
          year: 2027,
          now: new Date('2027-01-02T03:00:00Z'),
        }),
      );
      expect(await releases(requestId)).toEqual([
        { reason: 'REVOKED', amount: '1196774', reference: `revocationTask:${task}` },
      ]);
    }

    const { rows } = await h.ctx.sql.query(
      `SELECT (amount_minor - released_minor)::text AS held
         FROM budget_commitments WHERE request_id = $1 AND year = 2027`,
      [requestId],
    );
    expect(rows).toEqual([{ held: '3226' }]);
  });
});
