import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { nthWorkingDayFrom } from '../../../src/core/working-days';
import { AssignmentRepo } from '../../../src/modules/licensing/assignment/assignment.repo';
import type { RoleRightItem } from '../../../src/modules/licensing/role-right/role-right.dto';
import { RoleRightEndService } from '../../../src/modules/licensing/role-right/role-right-end.service';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import type { ApiAccount } from '../../support/api-accounts';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { waitForLockWaiters } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RevocationHarness } from '../../support/revocation-harness';

const TODAY = '2026-12-20';

describe('role rights after a failed role-end revocation (integration, PostgreSQL)', () => {
  const h = new RevocationHarness();
  let approver: ApiAccount;
  let approverCode: string;
  let accountNumber = 0;

  beforeAll(async () => {
    await h.start();
  }, 240000);

  beforeEach(async () => {
    pretendBusinessToday(h.ctx.app, TODAY);
    approverCode = `END-AGAIN-${++accountNumber}`;
    approver = await h.account(approverCode, await h.person(approverCode), 'EMPLOYEE');
  });

  afterAll(async () => {
    await h.stop();
  });

  const adminAuth = () => ({ Authorization: `Bearer ${h.admin}` });

  const roleOf = (account: ApiAccount, role: 'EMPLOYEE' | 'SPENDING_APPROVER' | 'IT_ADMIN') =>
    request(h.server()).put(`/api/v1/app-users/${account.appUserId}/role`).set(adminAuth()).send({ role }).expect(200);

  const sweep = (day = TODAY) => h.ctx.app.get(RoleRightEndService).sweep(new Date(`${day}T05:00:00.000Z`));

  async function grantK2(account: ApiAccount, subscriptionId: string) {
    const {
      rows: [line],
    } = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM subscription_lines WHERE subscription_id = $1 AND closed_on IS NULL',
      [subscriptionId],
    );
    const fileId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'ROLE_RIGHT_EVIDENCE',
    });
    const granted = await request(h.server())
      .post('/api/v1/role-rights')
      .set(h.as(h.it1))
      .send({
        beneficiaryEmployeeId: account.employeeId,
        source: { kind: 'SUBSCRIPTION_LINE', subscriptionLineId: line.id },
        accountIdentifier: `${randomUUID()}@acme.vn`,
        evidenceDocumentIds: [fileId],
      })
      .expect(201);

    return h.dataOf<RoleRightItem>(granted).assignmentId;
  }

  const tasksOf = async (id: string) =>
    (
      await h.ctx.sql.query<{ id: string; status: string; source: string; due_on: string | null }>(
        `SELECT id, status::text, revocation_source::text AS source, to_char(due_on, 'YYYY-MM-DD') AS due_on
           FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' ORDER BY created_at, id`,
        [id],
      )
    ).rows;

  const reasonsOf = async (taskId: string) =>
    (
      await h.ctx.sql.query<{ source: string; reference_kind: string; reference_id: string; withdrawn: boolean }>(
        `SELECT source::text, reference_kind, reference_id, withdrawn_at IS NOT NULL AS withdrawn
           FROM provisioning_task_reasons WHERE task_id = $1 ORDER BY source::text, reference_id`,
        [taskId],
      )
    ).rows;

  const roleEndedReason = (id: string) => ({
    source: 'ROLE_ENDED',
    reference_kind: 'ROLE_RIGHT',
    reference_id: id,
    withdrawn: false,
  });

  async function closeFailed(taskId: string) {
    await h.claim(taskId).expect(200);
    await h.fail(taskId, { reason: 'Provider error' }).expect(200);
    await h.closeFailed(taskId, { reason: 'Will resolve out of band' }).expect(200);
  }

  async function storedTimes(account: ApiAccount, taskId: string) {
    const {
      rows: [times],
    } = await h.ctx.sql.query<{ revoked_at: Date; closed_at: Date }>(
      `SELECT (SELECT max(revoked_at) FROM role_grants WHERE app_user_id = $1 AND role = 'SPENDING_APPROVER') AS revoked_at,
              closed_at FROM provisioning_tasks WHERE id = $2`,
      [account.appUserId, taskId],
    );
    return { revokedAt: times.revoked_at.getTime(), closedAt: times.closed_at.getTime() };
  }

  async function endFirstTerm(subscriptionId: string) {
    await roleOf(approver, 'SPENDING_APPROVER');
    const assignmentId = await grantK2(approver, subscriptionId);
    await roleOf(approver, 'EMPLOYEE');
    await sweep();
    const [first] = await tasksOf(assignmentId);
    return { assignmentId, first };
  }

  const subscription = () => h.subscription(1, 'K2', { startDate: '2026-12-01', endDate: '2027-01-01' });

  async function endSecondTerm(subscriptionId: string) {
    const { assignmentId, first } = await endFirstTerm(subscriptionId);
    await roleOf(approver, 'SPENDING_APPROVER');
    await closeFailed(first.id);
    await roleOf(approver, 'EMPLOYEE');
    return { assignmentId, first };
  }

  async function expectNoChangeOnSweep(assignmentId: string, taskId: string) {
    const tasks = await tasksOf(assignmentId);
    const reasons = await reasonsOf(taskId);
    const { revokedAt, closedAt } = await storedTimes(approver, taskId);
    expect(revokedAt).toBeLessThan(closedAt);

    await sweep();

    expect(await tasksOf(assignmentId)).toEqual(tasks);
    expect(await reasonsOf(taskId)).toEqual(reasons);
  }

  it('VD-30 only selects and revokes the role right, leaving ordinary personal seats alone', async () => {
    const ordinaryCode = 'END-AGAIN-ORDINARY';
    await h.account(ordinaryCode, await h.person(ordinaryCode), 'EMPLOYEE');
    const ordinarySubscription = await h.subscription(2, 'K2', { startDate: '2026-12-01', endDate: '2027-01-01' });
    await roleOf(approver, 'SPENDING_APPROVER');
    const roleRight = await grantK2(approver, await subscription());
    const approverSeat = await h.seat({ subscriptionId: ordinarySubscription }, approverCode, '2026-12-01');
    const ordinarySeat = await h.seat({ subscriptionId: ordinarySubscription }, ordinaryCode, '2026-12-01');
    await roleOf(approver, 'EMPLOYEE');

    const candidates = await h.ctx.app.get(AssignmentRepo).openRoleRights(null, 200);
    expect(candidates).toEqual([{ id: roleRight, employeeId: approver.employeeId }]);
    await sweep();

    const roleRightTasks = await tasksOf(roleRight);
    expect(roleRightTasks).toMatchObject([{ source: 'ROLE_ENDED' }]);
    expect(await reasonsOf(roleRightTasks[0].id)).toEqual([roleEndedReason(roleRight)]);
    expect(await tasksOf(approverSeat)).toEqual([]);
    expect(await tasksOf(ordinarySeat)).toEqual([]);
  });

  it('VD-29 opens one new role-end revocation after a second role loss', async () => {
    const { assignmentId, first } = await endSecondTerm(await subscription());
    expect(first).toMatchObject({ status: 'QUEUED', source: 'ROLE_ENDED' });
    const firstReasons = await reasonsOf(first.id);
    const times = await storedTimes(approver, first.id);
    expect(times.revokedAt).toBeGreaterThanOrEqual(times.closedAt);

    await sweep();

    const tasks = await tasksOf(assignmentId);
    const [failed, reopened] = tasks;
    expect(reopened).toBeDefined();
    expect(tasks).toHaveLength(2);
    expect(failed).toMatchObject({ id: first.id, status: 'CLOSED_FAILED' });
    expect(await reasonsOf(first.id)).toEqual(firstReasons);
    const parameters = h.ctx.app.get(OperatingParametersApi);
    const days = Number(await parameters.getValue('REVOCATION_DUE_WORKING_DAYS'));
    const daysOff = await parameters.getNonWorkingDates(TODAY, '2027-01-31');
    expect(reopened).toMatchObject({ source: 'ROLE_ENDED', due_on: nthWorkingDayFrom(TODAY, days, daysOff) });
    const reopenedReasons = await reasonsOf(reopened.id);
    expect(reopenedReasons).toEqual([roleEndedReason(assignmentId)]);

    expect(await storedTimes(approver, first.id)).toEqual(times);
    await sweep();

    expect(await tasksOf(assignmentId)).toEqual(tasks);
    expect(await reasonsOf(first.id)).toEqual(firstReasons);
    expect(await reasonsOf(reopened.id)).toEqual(reopenedReasons);
  });

  it('VD-29b leaves a failed revocation alone without another role loss', async () => {
    const { assignmentId, first } = await endFirstTerm(await subscription());
    await closeFailed(first.id);

    await expectNoChangeOnSweep(assignmentId, first.id);
  });

  it('VD-29c leaves the second failed revocation alone without another role loss', async () => {
    const { assignmentId, first } = await endSecondTerm(await subscription());
    const times = await storedTimes(approver, first.id);
    expect(times.revokedAt).toBeGreaterThanOrEqual(times.closedAt);
    await sweep();
    const [, reopened] = await tasksOf(assignmentId);
    await closeFailed(reopened.id);

    await expectNoChangeOnSweep(assignmentId, reopened.id);
  });

  it('VD-29d leaves a failed revocation alone while the holder has the role again', async () => {
    const { assignmentId, first } = await endFirstTerm(await subscription());
    await roleOf(approver, 'SPENDING_APPROVER');
    try {
      await closeFailed(first.id);
      await expectNoChangeOnSweep(assignmentId, first.id);
    } finally {
      await roleOf(approver, 'EMPLOYEE');
    }
  });

  it('VD-29g opens one revocation with one reason across concurrent sweeps', async () => {
    const { assignmentId, first } = await endSecondTerm(await subscription());
    const times = await storedTimes(approver, first.id);
    expect(times.revokedAt).toBeGreaterThanOrEqual(times.closedAt);

    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    const sweeps: Promise<number>[] = [];
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM license_assignments WHERE id = $1 FOR UPDATE', [assignmentId]);
      sweeps.push(sweep(), sweep());
      await waitForLockWaiters(h.ctx.sql, 2);
      await holder.query('COMMIT');
      expect(await Promise.all(sweeps)).toEqual(expect.arrayContaining([0, 1]));
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
      await Promise.allSettled(sweeps);
    }

    const live = (await tasksOf(assignmentId)).filter((task) => !['CLOSED_FAILED', 'CANCELLED'].includes(task.status));
    expect(live).toMatchObject([{ source: 'ROLE_ENDED' }]);
    expect(await reasonsOf(live[0].id)).toEqual([roleEndedReason(assignmentId)]);
  });

  async function renewableSubscription() {
    return declareSubscription(h.ctx, h.it1.accessToken, {
      planId: await h.plan('K2', 'PER_SEAT'),
      kind: 'TERM',
      billingCycle: 'ANNUAL',
      purchasedQuantity: 1,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      noticeDeadline: '2026-12-25',
      unitPrice: { amount: '1000000', currency: 'VND' },
    });
  }

  it('VD-29h opens a separate revocation for the carried seat in the next period', async () => {
    const subscriptionId = await renewableSubscription();
    const { assignmentId, first } = await endFirstTerm(subscriptionId);
    await closeFailed(first.id);
    const firstTasks = await tasksOf(assignmentId);
    const firstReasons = await reasonsOf(first.id);

    pretendBusinessToday(h.ctx.app, '2026-12-26');
    await request(h.server())
      .post('/api/v1/subscription-renewals')
      .set(h.as(h.it1))
      .send({
        subscriptionId,
        choice: 'RENEW',
        proposedQuantity: 1,
        outcome: 'AS_DECIDED',
        nextPeriod: {
          purchasedQuantity: 1,
          unitPrice: { amount: '1000000', currency: 'VND' },
          billingCycle: 'ANNUAL',
          startDate: '2027-01-01',
          endDate: '2027-12-31',
          autoRenew: false,
          allowsMidTermReduction: false,
        },
      })
      .expect(201);
    const {
      rows: [successor],
    } = await h.ctx.sql.query<{ id: string }>('SELECT id FROM license_assignments WHERE predecessor_id = $1', [
      assignmentId,
    ]);
    const times = await storedTimes(approver, first.id);
    expect(times.revokedAt).toBeLessThan(times.closedAt);

    await sweep('2026-12-26');

    const nextTasks = await tasksOf(successor.id);
    expect(nextTasks).toMatchObject([{ source: 'ROLE_ENDED' }]);
    expect(await reasonsOf(nextTasks[0].id)).toEqual([roleEndedReason(successor.id)]);
    expect(await tasksOf(assignmentId)).toEqual(firstTasks);
    expect(await reasonsOf(first.id)).toEqual(firstReasons);
  });

  async function departWithOpenTask(account: ApiAccount, assignmentId: string) {
    const record = await request(h.server())
      .post('/api/v1/offboarding-cases')
      .set(adminAuth())
      .send({
        employeeId: account.employeeId,
        lastWorkingDay: TODAY,
        accessBlockMode: 'WITH_LAST_DAY',
        groundsNote: 'Approved departure decision',
      })
      .expect(201);
    const id = h.dataOf<{ id: string }>(record).id;
    pretendBusinessToday(h.ctx.app, '2026-12-21');
    const evidenceDocumentId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'ACCOUNT_LOCK_EVIDENCE',
    });
    const opened = await request(h.server())
      .post(`/api/v1/offboarding-cases/${id}/revocations`)
      .set(h.as(h.it1))
      .send({
        assignmentIds: [assignmentId],
        accountLock: { note: 'Company account locked', evidenceDocumentIds: [evidenceDocumentId] },
      })
      .expect(200);
    expect(h.dataOf(opened)).toMatchObject({ revocations: { created: 1, reasonAdded: 0 } });
    const taskId = await h.liveTaskOf(assignmentId);
    if (taskId === null) throw new Error('Expected a live DEPARTURE revocation');
    return taskId;
  }

  async function addRoleEndReason(taskId: string, referenceId: string, withdrawn = false) {
    await h.ctx.sql.query(
      `INSERT INTO provisioning_task_reasons
         (id, task_id, source, decided_role, reference_kind, reference_id, withdrawn_at, withdraw_cause)
       VALUES (gen_random_uuid(), $1, 'ROLE_ENDED', 'SYSTEM', 'ROLE_RIGHT', $2,
               CASE WHEN $3 THEN now() END, CASE WHEN $3 THEN 'NO_LONGER_APPLIES' END)`,
      [taskId, referenceId, withdrawn],
    );
  }

  it('VD-25 returns the candidate after a failed revocation and adds its reason to a live departure task', async () => {
    await roleOf(approver, 'SPENDING_APPROVER');
    const assignmentId = await grantK2(approver, await subscription());
    await roleOf(approver, 'EMPLOYEE');
    const { taskId: failed } = await h.open(assignmentId, 'DEPARTURE');
    await closeFailed(failed);
    await addRoleEndReason(failed, assignmentId);

    const candidate = { id: assignmentId, employeeId: approver.employeeId };
    const candidates = () => h.ctx.app.get(AssignmentRepo).openRoleRights(null, 200);
    expect(await candidates()).toContainEqual(candidate);
    const failedReasons = await reasonsOf(failed);
    const times = await storedTimes(approver, failed);
    expect(times.revokedAt).toBeLessThan(times.closedAt);
    await sweep();
    expect(await tasksOf(assignmentId)).toMatchObject([{ id: failed, source: 'DEPARTURE', status: 'CLOSED_FAILED' }]);
    expect(await reasonsOf(failed)).toEqual(failedReasons);

    const taskId = await departWithOpenTask(approver, assignmentId);
    await addRoleEndReason(taskId, randomUUID());
    expect(await candidates()).toContainEqual(candidate);
    await sweep('2026-12-21');
    expect(await reasonsOf(taskId)).toContainEqual(roleEndedReason(assignmentId));
    expect(
      (await tasksOf(assignmentId)).filter((task) => !['CLOSED_FAILED', 'CANCELLED'].includes(task.status)),
    ).toMatchObject([{ id: taskId, source: 'DEPARTURE' }]);
  });

  it('VD-31 does not reopen after ending a different role', async () => {
    const { assignmentId, first } = await endFirstTerm(await subscription());
    await closeFailed(first.id);
    await roleOf(approver, 'IT_ADMIN');

    const { revokedAt, closedAt } = await storedTimes(approver, first.id);
    const {
      rows: [latest],
    } = await h.ctx.sql.query<{ revoked_at: Date }>(
      'SELECT max(revoked_at) AS revoked_at FROM role_grants WHERE app_user_id = $1',
      [approver.appUserId],
    );
    expect(revokedAt).toBeLessThan(closedAt);
    expect(latest.revoked_at.getTime()).toBeGreaterThanOrEqual(closedAt);

    await expectNoChangeOnSweep(assignmentId, first.id);
  });

  it.each([
    ['VD-32', 'a different reference', false],
    ['VD-33', 'a withdrawn reason', true],
  ] as const)('%s reopens after a failed departure revocation with %s', async (_vd, _description, withdrawn) => {
    await roleOf(approver, 'SPENDING_APPROVER');
    const assignmentId = await grantK2(approver, await subscription());
    await roleOf(approver, 'EMPLOYEE');
    const { taskId: failed } = await h.open(assignmentId, 'DEPARTURE');
    await closeFailed(failed);
    const { revokedAt, closedAt } = await storedTimes(approver, failed);
    expect(revokedAt).toBeLessThan(closedAt);
    const referenceId = withdrawn ? assignmentId : randomUUID();
    await addRoleEndReason(failed, referenceId, withdrawn);

    await sweep();

    const tasks = await tasksOf(assignmentId);
    expect(tasks).toHaveLength(2);
    expect(tasks).toContainEqual(expect.objectContaining({ id: failed, source: 'DEPARTURE', status: 'CLOSED_FAILED' }));
    const reopened = tasks.filter((task) => task.id !== failed);
    expect(reopened).toMatchObject([{ source: 'ROLE_ENDED' }]);
    expect(await reasonsOf(reopened[0].id)).toContainEqual(roleEndedReason(assignmentId));
  });

  it('VD-34 does not reopen after the person regains the role following a second loss', async () => {
    const { assignmentId, first } = await endFirstTerm(await subscription());
    await closeFailed(first.id);
    await roleOf(approver, 'SPENDING_APPROVER');
    await roleOf(approver, 'EMPLOYEE');
    const { revokedAt, closedAt } = await storedTimes(approver, first.id);
    expect(revokedAt).toBeGreaterThanOrEqual(closedAt);
    await roleOf(approver, 'SPENDING_APPROVER');
    const tasks = await tasksOf(assignmentId);

    try {
      await sweep();

      expect(await tasksOf(assignmentId)).toEqual(tasks);
    } finally {
      await roleOf(approver, 'EMPLOYEE');
    }
  });
});
