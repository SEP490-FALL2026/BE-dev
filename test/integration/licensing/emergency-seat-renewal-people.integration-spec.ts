import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import type { DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionRenewalSweepService } from '../../../src/modules/licensing/subscription-renewal/subscription-renewal-sweep.service';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import type { OldRightWire } from '../../../src/modules/personnel/transfer-effect/transfer-effect.dto';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { ApiAccount } from '../../support/api-accounts';
import { emergencySeatFixture, insertEmergencySeat, JAN_01 } from '../../support/emergency-seat-db';
import { insertPendingEvidence, insertProvisioningEvidenceFor } from '../../support/evidence-file';
import { k1Checklist } from '../../support/k1-checklist';
import { waitForLockShape } from '../../support/lock-wait';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const MANUAL_DAY = '2027-12-05';
const NEXT_START = '2028-01-01';
const SWEEP_DAY = '2028-01-02';
const atNoon = (day: string) => new Date(`${day}T05:00:00Z`);

type Fixture = Awaited<ReturnType<typeof emergencySeatFixture>>;
type PersonLock = 'renewal' | 'personnel';

describe('emergency seat renewal people locks', () => {
  const h = new OffboardingHarness();

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 300_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function fixtureFor(owner: ApiAccount, { autoRenew = false, rights = 0 } = {}) {
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights });
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
                                commitment_term_months = 12, renewal_date = '2028-01-01',
                                notice_deadline = '2027-12-24', auto_renew = $3
        WHERE id = $1`,
      [fixture.subscriptionId, owner.employeeId, autoRenew],
    );
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      owner.employeeId,
    ]);
    await insertEmergencySeat(h.ctx.sql, fixture);
    return fixture;
  }

  async function recorder(fixture: Fixture, owner: ApiAccount, proposedQuantity = 3) {
    const evidenceId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: owner.appUserId,
      purpose: 'RENEWAL_EVIDENCE',
    });
    return async () =>
      request(h.server())
        .post('/api/v1/subscription-renewals')
        .set(h.as(owner))
        .send({
          subscriptionId: fixture.subscriptionId,
          choice: proposedQuantity === 3 ? 'RENEW' : 'REDUCE',
          proposedQuantity,
          outcome: 'DIFFERENT',
          evidenceDocumentIds: [evidenceId],
          nextPeriod: {
            billingCycle: 'ANNUAL',
            purchasedQuantity: 3,
            unitPrice: { amount: '1000000', currency: 'VND' },
            autoRenew: true,
            allowsMidTermReduction: false,
            startDate: NEXT_START,
            endDate: '2028-12-31',
            noticeDeadline: '2028-12-01',
          },
        });
  }

  // Hold the first production transaction immediately after its people lock and release it only once PostgreSQL
  // reports that the second connection is blocked by it. Both production calls run through commit or rollback.
  async function overlap<T, U>(
    lock: PersonLock,
    employeeId: string,
    first: () => Promise<T>,
    second: () => Promise<U>,
  ): Promise<[T, U]> {
    let arrived!: (pid: number) => void;
    const held = new Promise<number>((resolve) => (arrived = resolve));
    let release!: () => void;
    const proceed = new Promise<void>((resolve) => (release = resolve));
    let paused = false;
    const pause = async (tx: DbTx) => {
      if (paused) return;
      paused = true;
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      arrived(pid);
      await proceed;
    };
    if (lock === 'renewal') {
      const api = h.ctx.app.get(OrganizationReadApi);
      const acquire = api.lockEmployeesForKeyShare.bind(api);
      jest.spyOn(api, 'lockEmployeesForKeyShare').mockImplementation(async (tx, ids) => {
        await acquire(tx, ids);
        if (ids.includes(employeeId)) await pause(tx);
      });
    } else {
      const api = h.ctx.app.get(OrganizationApi);
      const acquire = api.lockEmployeeForUpdate.bind(api);
      jest.spyOn(api, 'lockEmployeeForUpdate').mockImplementation(async (tx, id) => {
        await acquire(tx, id);
        if (id === employeeId) await pause(tx);
      });
    }

    const starting = first();
    let following: Promise<U> | undefined;
    try {
      const pid = await Promise.race([
        held,
        starting.then((result) => {
          const outcome = typeof result === 'object' && result !== null && 'body' in result ? result.body : result;
          throw new Error(
            `The first operation completed before acquiring the employee lock: ${JSON.stringify(outcome)}`,
          );
        }),
      ]);
      following = second();
      void following.catch(() => undefined);
      await waitForLockShape(
        h.ctx.sql,
        [pid],
        null,
        (wait) => wait.blockedBy.includes(pid),
        Date.now() + 5_000,
        'the second operation waits for the employee lock held by the first',
      );
    } finally {
      release();
      await Promise.allSettled(following ? [starting, following] : [starting]);
    }
    return [await starting, await following];
  }

  async function ownersOf(fixture: Fixture) {
    const { rows } = await h.ctx.sql.query<{ owner: string }>(
      `SELECT responsible_it_admin_employee_id AS owner FROM subscriptions
        WHERE id = $1 OR renewed_from_id = $1 ORDER BY start_date`,
      [fixture.subscriptionId],
    );
    return rows.map(({ owner }) => owner);
  }

  async function handoverFixture(tag: string, autoRenew: boolean) {
    const { department } = await h.departmentWithHead(`P-V37-${tag}`);
    const from = await h.worker(department, `V37-${tag}-A`, ['IT_ADMIN']);
    const to = await h.worker(department, `V37-${tag}-B`, ['IT_ADMIN']);
    const recorded = await h.recordedCase(from, { lastWorkingDay: '2028-03-01' });
    const fixture = await fixtureFor(from.account, { autoRenew, rights: 2 });
    const handover = async () =>
      request(h.server())
        .post(`/api/v1/offboarding-cases/${recorded.id}/it-admin-handover`)
        .set(h.as(h.sa))
        .send({ toItAdminEmployeeId: to.employeeId })
        .expect(200);
    const assertWorkspaceOwner = async () => {
      const { rows } = await h.ctx.sql.query('SELECT responsible_it_admin_employee_id FROM workspaces WHERE id = $1', [
        fixture.workspaceId,
      ]);
      expect(rows).toEqual([{ responsible_it_admin_employee_id: to.employeeId }]);
    };
    return { from, to, fixture, handover, assertWorkspaceOwner };
  }

  it.each(['personnel', 'renewal'] as const)('VD-37 automatic renewal and handover, %s first', async (first) => {
    const { from, to, fixture, handover, assertWorkspaceOwner } = await handoverFixture(
      `A-${first.toUpperCase()}`,
      true,
    );
    pretendBusinessToday(h.ctx.app, SWEEP_DAY);
    const renew = async () => h.ctx.app.get(SubscriptionRenewalSweepService).sweep(atNoon(SWEEP_DAY));
    const sweep =
      first === 'personnel'
        ? (await overlap(first, from.employeeId, handover, renew))[1]
        : (await overlap(first, from.employeeId, renew, handover))[0];

    expect(sweep.failed).toBe(0);
    expect(await ownersOf(fixture)).toEqual([to.employeeId, to.employeeId]);
    const { rows } = await h.ctx.sql.query(
      'SELECT auto_recorded FROM subscription_renewals WHERE subscription_id = $1',
      [fixture.subscriptionId],
    );
    expect(rows).toEqual([{ auto_recorded: true }]);
    await assertWorkspaceOwner();
  });

  it.each(['personnel', 'renewal'] as const)('VD-37 manual renewal and handover, %s first', async (first) => {
    const { from, to, fixture, handover, assertWorkspaceOwner } = await handoverFixture(
      `M-${first.toUpperCase()}`,
      false,
    );
    pretendBusinessToday(h.ctx.app, MANUAL_DAY);
    const renew = await recorder(fixture, from.account);
    if (first === 'personnel') {
      const [, response] = await overlap(first, from.employeeId, handover, renew);
      expect(response.status).toBe(403);
      expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.NOT_RESPONSIBLE');
      expect(await ownersOf(fixture)).toEqual([to.employeeId]);
    } else {
      const [response] = await overlap(first, from.employeeId, renew, handover);
      expect({ status: response.status, body: response.body as unknown }).toMatchObject({ status: 201 });
      expect(await ownersOf(fixture)).toEqual([to.employeeId, to.employeeId]);
    }
    await assertWorkspaceOwner();
  });

  it.each(['personnel', 'renewal'] as const)('VD-38 transfer revocation and renewal, %s first', async (first) => {
    const fixture = await fixtureFor(h.it1);
    const tag = first.toUpperCase();
    const source = await h.departmentWithHead(`P-V38-S-${tag}`);
    const destination = await h.departmentWithHead(`P-V38-D-${tag}`);
    const person = await h.worker(source.department, `V38-E-${tag}`);
    await fixture.world.seat(fixture.subscriptionId, fixture.planId, person.employeeId, JAN_01);
    const {
      rows: [original],
    } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
      [fixture.subscriptionId, person.employeeId],
    );
    pretendBusinessToday(h.ctx.app, SWEEP_DAY);
    const transfer = await h.moveToday(person, destination.department, { effectiveOn: SWEEP_DAY });
    expect(transfer.status).toBe('EFFECTIVE');
    const snapshot = await h.ctx.sql.query<{ assignment_id: string }>(
      `SELECT right_info->>'assignmentId' AS assignment_id
         FROM department_transfers, jsonb_array_elements(snapshot_before->'rights') right_info WHERE id = $1`,
      [transfer.id],
    );
    expect(snapshot.rows).toEqual([{ assignment_id: original.id }]);
    const renew = await recorder(fixture, h.it1);
    const revoke = async () => h.ctx.app.get(TransferRevocationService).sweep(atNoon(SWEEP_DAY));
    const { pass, response } =
      first === 'personnel'
        ? await overlap(first, person.employeeId, revoke, renew).then(([pass, response]) => ({ pass, response }))
        : await overlap(first, person.employeeId, renew, revoke).then(([response, pass]) => ({ pass, response }));

    const { rows: rights } = await h.ctx.sql.query<{ id: string; valid_until: string | null }>(
      `SELECT id, valid_until::text FROM license_assignments
        WHERE id = $1 OR predecessor_id = $1 ORDER BY valid_from`,
      [original.id],
    );
    if (first === 'personnel') {
      expect(response.status).toBe(409);
      expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS');
      expect(await ownersOf(fixture)).toEqual([h.it1.employeeId]);
      expect(rights).toEqual([{ id: original.id, valid_until: null }]);
    } else {
      expect(response.status).toBe(201);
      expect(await ownersOf(fixture)).toEqual([h.it1.employeeId, h.it1.employeeId]);
      expect(rights).toHaveLength(2);
      expect(rights[0]).toEqual({ id: original.id, valid_until: NEXT_START });
      expect(rights[1].valid_until).toBeNull();
    }
    expect(pass).toMatchObject({ failed: 0, transfers: 1, rights: 1, closed: 0 });
    const { rows: tasks } = await h.ctx.sql.query(
      `SELECT task.assignment_id, task.status::text FROM provisioning_tasks task
        JOIN provisioning_task_reasons reason ON reason.task_id = task.id
        WHERE task.kind = 'REVOKE' AND reason.source = 'TRANSFER' AND reason.reference_id = $1`,
      [transfer.id],
    );
    expect(tasks).toEqual([{ assignment_id: rights[rights.length - 1].id, status: 'QUEUED' }]);
  });

  it.each([
    ['a', SWEEP_DAY, true, false],
    ['b', '2027-12-06', true, false],
    ['c', SWEEP_DAY, false, false],
    ['d', SWEEP_DAY, true, true],
  ] as const)(
    'VD-43(%s) reads the state of the right across its renewal chain',
    async (part, effectiveOn, sweep, complete) => {
      const source = await h.departmentWithHead(`P-V43-S-${part}`);
      const destination = await h.departmentWithHead(`P-V43-D-${part}`);
      const person = await h.worker(source.department, `V43-E-${part}`);
      await h.setItAdminInCharge(destination.department, { employeeId: h.it1.employeeId, account: h.it1 });
      const fixture = await fixtureFor(h.it1);
      await fixture.world.seat(fixture.subscriptionId, fixture.planId, person.employeeId, JAN_01);
      const {
        rows: [original],
      } = await h.ctx.sql.query<{ id: string }>(
        'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
        [fixture.subscriptionId, person.employeeId],
      );
      const renew = await recorder(fixture, h.it1, part === 'b' ? 2 : 3);
      if (part === 'b') {
        pretendBusinessToday(h.ctx.app, MANUAL_DAY);
        expect((await renew()).status).toBe(201);
      }
      pretendBusinessToday(h.ctx.app, effectiveOn);
      const transfer = await h.moveToday(person, destination.department, { effectiveOn });
      expect(transfer.status).toBe('EFFECTIVE');
      if (part !== 'b') expect((await renew()).status).toBe(201);
      let taskId: string | undefined;
      if (sweep) {
        const sweepDay = part === 'b' ? '2027-12-07' : SWEEP_DAY;
        pretendBusinessToday(h.ctx.app, sweepDay);
        await h.ctx.app.get(TransferRevocationService).sweep(atNoon(sweepDay));
        const { rows } = await h.ctx.sql.query<{ id: string }>(
          `SELECT t.id FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
         JOIN provisioning_task_reasons r ON r.task_id = t.id
         WHERE a.predecessor_id = $1 AND r.source = 'TRANSFER' AND r.reference_id = $2`,
          [original.id, transfer.id],
        );
        expect(rows).toHaveLength(1);
        taskId = rows[0].id;
        if (complete) {
          const claim = await h.claim(taskId);
          expect({ status: claim.status, body: claim.body as unknown }).toMatchObject({ status: 200 });
          const completion = await h.revoked(taskId, {
            completion: 'ACCOUNT_REMOVED',
            evidence: 'Removed from the workspace',
            evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, h.it1)],
          });
          expect({ status: completion.status, body: completion.body as unknown }).toMatchObject({ status: 200 });
          pretendBusinessToday(h.ctx.app, '2028-01-03');
        }
      }
      const detail = h.dataOf(await h.readTransfer(transfer.id, h.sa).expect(200));
      expect(detail).toMatchObject({
        oldRights: [
          {
            assignmentId: original.id,
            state: complete ? 'ENDED' : sweep ? 'REVOKING' : 'HELD',
            revocation: !complete && sweep ? { taskId, status: 'QUEUED' } : null,
          },
        ],
      });
    },
  );

  it('VD-43(e) neither shows nor revokes a new Request right as a renewal of a snapshot right', async () => {
    const source = await h.departmentWithHead('P-V43-S-e');
    const destination = await h.departmentWithHead('P-V43-D-e');
    const person = await h.worker(source.department, 'V43-E-e');
    const fixture = await fixtureFor(h.it1);
    await fixture.world.seat(fixture.subscriptionId, fixture.planId, person.employeeId, JAN_01, '2027-12-07');
    const {
      rows: [original],
    } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
      [fixture.subscriptionId, person.employeeId],
    );
    pretendBusinessToday(h.ctx.app, '2027-12-06');
    const transfer = await h.moveToday(person, destination.department, { effectiveOn: '2027-12-06' });
    const {
      rows: [replacement],
    } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments (
          id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
          normalized_account_identifier, valid_from, valid_from_basis, predecessor_id, created_by_app_user_id
        )
        SELECT gen_random_uuid(), organization_id, kind, 'REQUEST', plan_id, subscription_id, employee_id,
               account_identifier, normalized_account_identifier, valid_until, 'ACTUAL', id, created_by_app_user_id
          FROM license_assignments WHERE id = $1 RETURNING id`,
      [original.id],
    );
    pretendBusinessToday(h.ctx.app, '2027-12-08');
    await h.ctx.app.get(TransferRevocationService).sweep(atNoon('2027-12-08'));
    expect(
      (await h.ctx.sql.query('SELECT id FROM provisioning_tasks WHERE assignment_id = $1', [replacement.id])).rows,
    ).toEqual([]);
    expect(h.dataOf(await h.readTransfer(transfer.id, h.sa).expect(200))).toMatchObject({
      oldRights: [{ assignmentId: original.id, state: 'ENDED', revocation: null }],
    });
  });

  async function transferWithTwoRights(part: string, kind: 'K1' | 'K2') {
    const source = await h.departmentWithHead(`P-V47-S-${part}`);
    const destination = await h.departmentWithHead(`P-V47-D-${part}`);
    const person = await h.worker(source.department, `V47-E-${part}`);
    await h.setItAdminInCharge(destination.department, { employeeId: h.it1.employeeId, account: h.it1 });
    const fixture = part === 'd' ? await emergencySeatFixture(h.ctx.sql, { rights: 0 }) : await fixtureFor(h.it1);
    const other = await fixtureFor(h.it1);
    const subscriptionId = kind === 'K1' ? await h.subscription(3, 'K1') : fixture.subscriptionId;
    const planId = kind === 'K1' ? await h.planOf(subscriptionId) : fixture.planId;
    await fixture.world.seat(subscriptionId, planId, person.employeeId, JAN_01);
    await other.world.seat(other.subscriptionId, other.planId, person.employeeId, JAN_01);
    const {
      rows: [original],
    } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM license_assignments WHERE subscription_id = $1 AND employee_id = $2',
      [subscriptionId, person.employeeId],
    );
    return { fixture, person, original, destination };
  }

  it.each([
    ['a', 'K1', 'REVOKING'],
    ['b', 'K2', 'ENDED'],
    ['c', 'K1', 'ENDED'],
  ] as const)('VD-47(%s) reads a completed revocation in the transfer snapshot', async (part, kind, state) => {
    const { fixture, person, original, destination } = await transferWithTwoRights(part, kind);
    if (kind === 'K2') {
      pretendBusinessToday(h.ctx.app, MANUAL_DAY);
      const renew = await recorder(fixture, h.it1, 2);
      expect((await renew()).status).toBe(201);
    }
    const effectiveOn = '2027-12-06';
    const sweepDay = '2027-12-07';
    pretendBusinessToday(h.ctx.app, effectiveOn);
    const transfer = await h.moveToday(person, destination.department, { effectiveOn });
    pretendBusinessToday(h.ctx.app, sweepDay);
    await h.ctx.app.get(TransferRevocationService).sweep(atNoon(sweepDay));
    const { rows: tasks } = await h.ctx.sql.query<{ id: string }>(
      `SELECT t.id FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
         JOIN provisioning_task_reasons r ON r.task_id = t.id
        WHERE r.source = 'TRANSFER' AND r.reference_id = $1 AND
          ((a.id = $2 AND $3 = 'K1') OR (a.predecessor_id = $2 AND $3 = 'K2'))`,
      [transfer.id, original.id, kind],
    );
    expect(tasks).toHaveLength(1);
    const taskId = tasks[0].id;
    const paidThroughOn = addDays(sweepDay, 30);
    await h.claim(taskId).expect(200);
    await h
      .revoked(taskId, {
        evidence: 'Revocation completed',
        evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, h.it1)],
        ...(kind === 'K1'
          ? {
              completion: 'RENEWAL_CANCELLED',
              paidThroughOn,
              accessState: 'UNTIL_PAID_END',
              k1Checklist: k1Checklist('STILL_EMPLOYED', 'Checklist completed'),
            }
          : { completion: 'ACCOUNT_REMOVED' }),
      })
      .expect(200);
    if (part === 'c') pretendBusinessToday(h.ctx.app, addDays(paidThroughOn, 1));
    if (part === 'b') {
      const { rows } = await h.ctx.sql.query(
        `SELECT a.valid_until::text AS carried_until, a.cancelled_at IS NOT NULL AS carry_cancelled,
                original.valid_until::text AS original_until, t.status::text AS task_status
           FROM provisioning_tasks t
           JOIN license_assignments a ON a.id = t.assignment_id
           JOIN license_assignments original ON original.id = a.predecessor_id
          WHERE t.id = $1`,
        [taskId],
      );
      expect(rows).toEqual([
        { carried_until: NEXT_START, carry_cancelled: true, original_until: sweepDay, task_status: 'COMPLETED' },
      ]);
    }

    const right = {
      assignmentId: original.id,
      state,
      revocation: state === 'ENDED' ? null : { taskId, status: 'COMPLETED' },
    };
    const detail = h.dataOf<{ oldRights: OldRightWire[] }>(await h.readTransfer(transfer.id, h.sa).expect(200));
    expect(detail.oldRights.find((oldRight) => oldRight.assignmentId === original.id)).toMatchObject(right);
    if (part === 'a') {
      const mine = await request(h.server())
        .get('/api/v1/me/department-transfer')
        .set(h.as(person.account))
        .expect(200);
      const personalView = h.dataOf<{ rights: OldRightWire[] }>(mine);
      expect(personalView.rights.find((oldRight) => oldRight.assignmentId === original.id)).toMatchObject(right);
    }
  });

  it('VD-47(d) selects the open revocation of the latest renewal link', async () => {
    const { fixture, person, original, destination } = await transferWithTwoRights('d', 'K2');
    pretendBusinessToday(h.ctx.app, MANUAL_DAY);
    const transfer = await h.moveToday(person, destination.department, { effectiveOn: MANUAL_DAY });
    let predecessorId = original.id;
    let subscriptionId = fixture.subscriptionId;
    let lineId = fixture.lineId;
    let latestTaskId: string | undefined;
    for (const [startDate, endDate] of [
      [NEXT_START, '2028-12-31'],
      ['2029-01-01', '2029-12-31'],
    ]) {
      await h.ctx.sql.query("UPDATE subscription_lines SET closed_on = $2, closed_reason = 'RENEWED' WHERE id = $1", [
        lineId,
        addDays(startDate, -1),
      ]);
      subscriptionId = await fixture.world.period(fixture.planId, fixture.workspaceId, {
        renewedFromId: subscriptionId,
        startDate,
        endDate,
      });
      lineId = await fixture.world.line(subscriptionId, fixture.workspaceId, fixture.planId, {
        ledgerOpenedOn: startDate,
        renewedFromLineId: lineId,
      });
      await fixture.world.adjust(lineId, startDate, 5);
      await h.ctx.sql.query('UPDATE license_assignments SET valid_until = $2 WHERE id = $1', [
        predecessorId,
        startDate,
      ]);
      const {
        rows: [link],
      } = await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO license_assignments (
           id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
           normalized_account_identifier, valid_from, valid_from_basis, predecessor_id, created_by_app_user_id
         )
         SELECT gen_random_uuid(), organization_id, kind, 'RENEWAL_CARRY', plan_id, $2, employee_id,
                account_identifier, normalized_account_identifier, valid_until, 'ACTUAL', id, created_by_app_user_id
           FROM license_assignments WHERE id = $1 RETURNING id`,
        [predecessorId, subscriptionId],
      );
      predecessorId = link.id;
      const {
        rows: [task],
      } = await h.ctx.sql.query<{ id: string }>(
        `WITH task AS (
           INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, revocation_source,
             max_attempts, created_by_app_user_id)
           VALUES (gen_random_uuid(), $1, $2, 'REVOKE', 'MANUAL', 'TRANSFER', 4, $3) RETURNING id
         )
         INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role, reference_kind, reference_id)
         SELECT gen_random_uuid(), id, 'TRANSFER', 'TRANSFER_PROCESS', 'DEPARTMENT_TRANSFER', $4 FROM task
         RETURNING task_id AS id`,
        [h.seed.organizationId, link.id, h.it1.appUserId, transfer.id],
      );
      latestTaskId = task.id;
    }
    const detail = h.dataOf<{ oldRights: OldRightWire[] }>(await h.readTransfer(transfer.id, h.sa).expect(200));
    expect(detail.oldRights.find((right) => right.assignmentId === original.id)).toMatchObject({
      state: 'REVOKING',
      revocation: { taskId: latestTaskId, status: 'QUEUED' },
    });
  });
});
