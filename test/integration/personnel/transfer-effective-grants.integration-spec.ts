import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import { RequestStatusProjection } from '../../../src/modules/requests/status/request-status-projector.service';
import type { ApiAccount } from '../../support/api-accounts';
import { insertPendingEvidence } from '../../support/evidence-file';
import { k1Checklist } from '../../support/k1-checklist';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();
const DAY_T2 = '2026-12-14';
const DAY_T3 = '2026-12-15';
const DAY_T4 = '2026-12-16';
h.year = 2026;
h.next = 2027;
h.today = () => DAY_T2;
const M = 1_000_000;

/**
 * Transfer effective-day queued grant/extend cancellation and in-flight granting rights
 * (SPEC 0.10 §3.4, §13.1, §13.2, §14.1, §14.2; VD A-10, A-11, A-12, A-13, A-13b, A-13c, A-14).
 */
describe('transfer effective grants and granting rights (integration, real PostgreSQL)', () => {
  let figmaSub: string;
  let jiraSub: string;
  let miroSub: string;
  let miroPlan: string;
  let it2: ApiAccount;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    pretendBusinessToday(h.ctx.app, DAY_T2);
    await h.withApprover();
    await h.setParameter('RENEWAL_WINDOW_DAYS', 90).expect(200);
    figmaSub = await h.subscription(40, 'K2');
    jiraSub = await h.subscription(40, 'K1');
    miroSub = await h.subscription(40, 'K2');
    miroPlan = await h.planOf(miroSub);
    it2 = await handOthersToSecondItAdmin(h);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  const setDay = (day: string) => {
    h.today = () => day;
    pretendBusinessToday(h.ctx.app, day);
  };
  const at = (day: string) => new Date(`${day}T12:00:00Z`);
  const revocation = () => h.ctx.app.get(TransferRevocationService, { strict: false });

  const setupUnits = async (): Promise<{ eng: Unit; des: Unit; code: string }> => {
    counter += 1;
    const eng = await h.departmentWithHead(`P-TG-ENG${counter}`);
    const des = await h.departmentWithHead(`P-TG-DES${counter}`);
    await h.setItAdminInCharge(eng.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(des.department, { employeeId: it2.employeeId, account: it2 });
    await h.budgetFor(eng, { total: 500 * M, year: 2026 });
    await h.budgetFor(eng, { total: 500 * M, year: 2027 });
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2026-01-05' WHERE employee_id = $1`, [
      eng.member.employeeId,
    ]);
    const code = (
      await h.ctx.sql.query<{ employee_code: string }>(`SELECT employee_code FROM employees WHERE id = $1`, [
        eng.member.employeeId,
      ])
    ).rows[0].employee_code;

    return { eng, des, code };
  };

  const approvedGrant = async (eng: Unit, planId = miroPlan): Promise<string> => {
    const id = await h.waitingForApprover(eng, planId, { amount: 6 * M });
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return id;
  };

  const openGrantTask = async (requestId: string, subId = miroSub, beneficiaryEmployeeId?: string) => {
    const res = await h
      .grant({ requestId, subscriptionId: subId, ...(beneficiaryEmployeeId ? { beneficiaryEmployeeId } : {}) })
      .expect(201);

    return h.dataOf<{ task: { id: string; assignmentId: string } }>(res).task;
  };

  const approvedGroup = async (eng: Unit, people: Person[], planId = miroPlan): Promise<string> => {
    const sent = h.dataOf<{ request: { id: string } }>(
      await request(h.server())
        .post('/api/v1/group-requests')
        .set(h.as(eng.head.account))
        .send({
          planId,
          lines: people.map((p) => ({ employeeId: p.employeeId })),
          businessReason: 'Team collaboration tool',
          ...h.endDated({}),
        })
        .expect(201),
    ).request;
    await h.sendOn([sent.id], eng.head.account).expect(201);
    await h
      .decisionPost(`/api/v1/access-requests/${sent.id}/line-spend-decisions`, h.boss.account, '1.7', {
        lines: people.map((p) => ({ employeeId: p.employeeId, decision: 'APPROVE' })),
      })
      .expect(200);

    return sent.id;
  };

  const approvedRenewal = async (eng: Unit, assignmentId: string): Promise<{ requestId: string; taskId: string }> => {
    await h.ctx.sql.query(`UPDATE license_assignments SET expected_end_date = $2 WHERE id = $1`, [
      assignmentId,
      addDays(DAY_T2, 30),
    ]);
    const created = h.dataOf<{ request: { id: string } }>(
      await request(h.server())
        .post('/api/v1/access-requests/renewals')
        .set(h.as(eng.member.account))
        .send({ assignmentId, extensionMonths: 3, businessReason: 'Continue project' })
        .expect(201),
    ).request;
    await request(h.server())
      .post(`/api/v1/access-requests/${created.id}/need-decision`)
      .set(h.as(eng.head.account))
      .send(h.checklists.withYes('1.2', { decision: 'APPROVE' }))
      .expect(200);
    await h.setPayments(created.id, { amount: 5 * M });
    await h.sendOn([created.id], eng.head.account).expect(201);
    await h.decideSpend(created.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE request_id = $1 AND kind = 'EXTEND'`,
      [created.id],
    );

    return { requestId: created.id, taskId: rows[0].id };
  };

  const it2Evidence = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: it2.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });

  const completeRevocation = async (assignmentId: string, kind: 'K1' | 'K2', day: string) => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE kind = 'REVOKE' AND assignment_id = $1 AND status NOT IN ('CLOSED_FAILED', 'CANCELLED')`,
      [assignmentId],
    );
    const taskId = rows[0].id;
    await h.claim(taskId, it2).expect(200);
    const evidenceDocumentIds = [await it2Evidence()];
    const body =
      kind === 'K1'
        ? {
            evidenceDocumentIds,
            completion: 'RENEWAL_CANCELLED',
            paidThroughOn: addDays(day, 30),
            accessState: 'UNTIL_PAID_END',
            evidence: 'Cancelled K1 renewal',
            k1Checklist: k1Checklist('STILL_EMPLOYED', 'Checklist completed'),
          }
        : { evidenceDocumentIds, completion: 'ACCOUNT_REMOVED', evidence: 'Removed K2 account' };
    await h.revoked(taskId, body, it2).expect(200);
  };

  const isClosed = async (transferId: string): Promise<boolean> =>
    (
      await h.ctx.sql.query<{ closed: boolean }>(
        `SELECT closed_at IS NOT NULL AS closed FROM department_transfers WHERE id = $1`,
        [transferId],
      )
    ).rows[0].closed;

  const revokeTaskOf = async (assignmentId: string) =>
    (
      await h.ctx.sql.query<{ id: string; due_on: string | null; status: string }>(
        `SELECT id, to_char(due_on, 'YYYY-MM-DD') AS due_on, status::text
           FROM provisioning_tasks WHERE kind = 'REVOKE' AND assignment_id = $1 AND status NOT IN ('CLOSED_FAILED', 'CANCELLED')`,
        [assignmentId],
      )
    ).rows[0] ?? null;

  // VD A-10: QUEUED GRANT + QUEUED EXTEND are cancelled by SYSTEM, commitments never over-released, Jira still revoked on sweep.
  it('VD A-10: cancels QUEUED GRANT and QUEUED EXTEND on effective day, notifies IT/requester, and still revokes Jira', async () => {
    setDay(DAY_T2);
    const { eng, des, code } = await setupUnits();
    const figma = await h.seatOf(eng.member, { subscriptionId: figmaSub }, code);
    const jira = await h.seatOf(eng.member, { subscriptionId: jiraSub }, code);

    const grantReq = await approvedGrant(eng);
    const grantTask = await openGrantTask(grantReq);
    await h.unclaimed(grantTask.id);
    const renewal = await approvedRenewal(eng, jira);

    const wire = await h.moveToday(eng.member, des.department);

    const tasks = (
      await h.ctx.sql.query<{
        id: string;
        status: string;
        closed_by_app_user_id: string | null;
        close_reason: string | null;
      }>(
        `SELECT id, status::text, closed_by_app_user_id, close_reason FROM provisioning_tasks WHERE id = ANY($1::uuid[])`,
        [[grantTask.id, renewal.taskId]],
      )
    ).rows;
    expect(tasks).toHaveLength(2);
    for (const row of tasks) {
      expect(row).toMatchObject({
        status: 'CANCELLED',
        closed_by_app_user_id: null,
        close_reason: 'TRANSFER_EFFECTIVE',
      });
    }

    const reqs = (
      await h.ctx.sql.query<{ id: string; state: string; cancel_cause: string | null }>(
        `SELECT id, state::text, cancel_cause::text FROM access_requests WHERE id = ANY($1::uuid[])`,
        [[grantReq, renewal.requestId]],
      )
    ).rows;
    for (const row of reqs) {
      expect(row).toMatchObject({ state: 'CANCELLED', cancel_cause: 'SYSTEM_BENEFICIARY_TRANSFERRED' });
    }

    // Commitment ledger never negative and never double-released.
    const sums = (
      await h.ctx.sql.query<{ committed: string; released: string }>(
        `SELECT c.amount_minor::text AS committed, COALESCE(SUM(r.amount_minor), 0)::text AS released
           FROM budget_commitments c
           LEFT JOIN budget_commitment_releases r ON r.commitment_id = c.id
          WHERE c.request_id = ANY($1::uuid[])
          GROUP BY c.id, c.amount_minor`,
        [[grantReq, renewal.requestId]],
      )
    ).rows;
    expect(sums.length).toBeGreaterThanOrEqual(2);
    for (const row of sums) {
      expect(BigInt(row.released)).toBe(BigInt(row.committed));
      expect(BigInt(row.committed) - BigInt(row.released)).toBe(0n);
    }

    // Run status projector to materialize GRANT_TASK_CANCELLED (from PROVISIONING_TASK.CANCELLED)
    // and REQUEST_CANCELLED_BENEFICIARY_GONE (from ACCESS_REQUEST.CANCELLED).
    const projection = h.ctx.app.get(RequestStatusProjection, { strict: false });
    await projection.project(new Date(Date.now() + projection.delayMs() + 1_000));

    // Notifications: IT ENG gets 2 GRANT_TASK_CANCELLED (subject_id = requestId, params.taskId = taskId);
    // requester gets REQUEST_CANCELLED_BENEFICIARY_GONE.
    const itNotices = (
      await h.ctx.sql.query<{ subject_id: string; task_id: string | null }>(
        `SELECT subject_id, params->>'taskId' AS task_id
           FROM in_app_notifications
          WHERE code = 'GRANT_TASK_CANCELLED' AND recipient_employee_id = $1 AND subject_id = ANY($2::uuid[])`,
        [h.it1.employeeId, [grantReq, renewal.requestId]],
      )
    ).rows;
    expect(itNotices).toHaveLength(2);
    expect(itNotices.map((row) => row.task_id).sort()).toEqual([grantTask.id, renewal.taskId].sort());
    const reqNotices = (
      await h.ctx.sql.query<{ subject_id: string }>(
        `SELECT subject_id FROM in_app_notifications WHERE code = 'REQUEST_CANCELLED_BENEFICIARY_GONE' AND recipient_employee_id = $1 AND subject_id = ANY($2::uuid[])`,
        [eng.member.employeeId, [grantReq, renewal.requestId]],
      )
    ).rows;
    expect(reqNotices.length).toBeGreaterThanOrEqual(2);

    const [audit] = await h.auditEventsOf('DEPARTMENT_TRANSFER.TOOK_EFFECT', wire.id);
    expect(audit.after).toMatchObject({
      rights: 2,
      requestsCancelled: 2,
      grantsCancelled: 2,
      requestsToCheck: 0,
    });

    await revocation().sweep(at(DAY_T2));
    expect(await revokeTaskOf(figma)).toMatchObject({ status: 'QUEUED', due_on: DAY_T2 });
    expect(await revokeTaskOf(jira)).toMatchObject({ status: 'QUEUED', due_on: DAY_T2 });
    expect(await revokeTaskOf(grantTask.assignmentId)).toBeNull();
  });

  // VD A-11: Group request of 3 people — only mover's QUEUED line and its task are cancelled; other 2 lines stay APPROVED.
  it('VD A-11: cancels only the transferred member line and its QUEUED grant task in a 3-person group request', async () => {
    setDay(DAY_T2);
    const { eng, des } = await setupUnits();
    const peer1 = await h.staff(eng.department, `TG-P1-${counter}`);
    const peer2 = await h.staff(eng.department, `TG-P2-${counter}`);
    const groupId = await approvedGroup(eng, [eng.member, peer1, peer2]);
    const moverTask = await openGrantTask(groupId, miroSub, eng.member.employeeId);
    await h.unclaimed(moverTask.id);

    await h.moveToday(eng.member, des.department);

    const lines = (
      await h.ctx.sql.query<{ employee_id: string; state: string; cancel_cause: string | null }>(
        `SELECT employee_id, state, cancel_cause::text FROM access_request_lines WHERE request_id = $1`,
        [groupId],
      )
    ).rows;
    expect(lines.find((l) => l.employee_id === eng.member.employeeId)).toMatchObject({
      state: 'CANCELLED',
      cancel_cause: 'SYSTEM_BENEFICIARY_TRANSFERRED',
    });
    expect(lines.find((l) => l.employee_id === peer1.employeeId)?.state).toBe('APPROVED');
    expect(lines.find((l) => l.employee_id === peer2.employeeId)?.state).toBe('APPROVED');

    const [taskRow] = (
      await h.ctx.sql.query<{ status: string; closed_by_app_user_id: string | null; close_reason: string | null }>(
        `SELECT status::text, closed_by_app_user_id, close_reason FROM provisioning_tasks WHERE id = $1`,
        [moverTask.id],
      )
    ).rows;
    expect(taskRow).toMatchObject({
      status: 'CANCELLED',
      closed_by_app_user_id: null,
      close_reason: 'TRANSFER_EFFECTIVE',
    });
  });

  // VD A-12: IN_PROGRESS GRANT stays open on 14/12, blocks closure on 15/12, opens TRANSFER due_on = 16/12 after completion on 16/12.
  it('VD A-12: holds transfer open while GRANT is IN_PROGRESS, then opens revocation due_on = granted_on once completed', async () => {
    setDay(DAY_T2);
    const { eng, des, code } = await setupUnits();
    const figma = await h.seatOf(eng.member, { subscriptionId: figmaSub }, code);
    const jira = await h.seatOf(eng.member, { subscriptionId: jiraSub }, code);
    const miroReq = await approvedGrant(eng);
    const miroTask = await openGrantTask(miroReq);

    const wire = await h.moveToday(eng.member, des.department);
    const [audit] = await h.auditEventsOf('DEPARTMENT_TRANSFER.TOOK_EFFECT', wire.id);
    expect(audit.after).toMatchObject({ requestsToCheck: 1, grantsCancelled: 0 });

    await revocation().sweep(at(DAY_T2));
    expect(await revokeTaskOf(figma)).toMatchObject({ due_on: DAY_T2 });
    expect(await revokeTaskOf(jira)).toMatchObject({ due_on: DAY_T2 });
    expect(await revokeTaskOf(miroTask.assignmentId)).toBeNull();

    setDay(DAY_T3);
    await completeRevocation(figma, 'K2', DAY_T3);
    await completeRevocation(jira, 'K1', DAY_T3);
    await revocation().sweep(at(DAY_T3));
    expect(await isClosed(wire.id)).toBe(false);

    setDay(DAY_T4);
    await h
      .complete(miroTask.id, { evidence: 'Provisioned Miro', evidenceDocumentIds: [await it2Evidence()] }, it2)
      .expect(200);
    await revocation().sweep(at(DAY_T4));
    expect(await revokeTaskOf(miroTask.assignmentId)).toMatchObject({ status: 'QUEUED', due_on: DAY_T4 });
    expect(await isClosed(wire.id)).toBe(false);
  });

  // VD A-13 & A-13b: FAILED grant keeps transfer open (A-13b); CLOSED_FAILED closes transfer with no revocation (A-13).
  it('VD A-13 & A-13b: keeps transfer open when GRANT is FAILED and closes without revoking once CLOSED_FAILED', async () => {
    setDay(DAY_T2);
    const { eng, des, code } = await setupUnits();
    const figma = await h.seatOf(eng.member, { subscriptionId: figmaSub }, code);
    const jira = await h.seatOf(eng.member, { subscriptionId: jiraSub }, code);
    const miroReq = await approvedGrant(eng);
    const miroTask = await openGrantTask(miroReq);

    const wire = await h.moveToday(eng.member, des.department);
    await revocation().sweep(at(DAY_T2));

    setDay(DAY_T3);
    await completeRevocation(figma, 'K2', DAY_T3);
    await completeRevocation(jira, 'K1', DAY_T3);

    // A-13b: GRANT is FAILED (not yet closed) → no revocation opened, transfer stays open.
    setDay(DAY_T4);
    await h.fail(miroTask.id, { reason: 'Vendor invite failed' }, it2).expect(200);
    await revocation().sweep(at(DAY_T4));
    expect(await revokeTaskOf(miroTask.assignmentId)).toBeNull();
    expect(await isClosed(wire.id)).toBe(false);

    // A-13: IT closes failed GRANT → assignment voided → sweep closes transfer with no revocation.
    await h.closeFailed(miroTask.id, { reason: 'Abandon after transfer' }, it2).expect(200);
    await revocation().sweep(at(DAY_T4));
    expect(await revokeTaskOf(miroTask.assignmentId)).toBeNull();
    expect(await isClosed(wire.id)).toBe(true);
  });

  // VD A-13c: Group request — only mover's line counts as granting; CLOSED_FAILED closes transfer even though group stays open.
  it('VD A-13c: tracks only the mover line in a 3-person group request and closes transfer when mover grant is CLOSED_FAILED', async () => {
    setDay(DAY_T2);
    const { eng, des } = await setupUnits();
    const peer1 = await h.staff(eng.department, `TG-C1-${counter}`);
    const peer2 = await h.staff(eng.department, `TG-C2-${counter}`);
    const groupId = await approvedGroup(eng, [eng.member, peer1, peer2]);

    const p1Task = await openGrantTask(groupId, miroSub, peer1.employeeId);
    await h.complete(p1Task.id, { evidence: 'Peer 1 granted' }).expect(200);
    const p2Task = await openGrantTask(groupId, miroSub, peer2.employeeId);
    await h.complete(p2Task.id, { evidence: 'Peer 2 granted' }).expect(200);
    const moverTask = await openGrantTask(groupId, miroSub, eng.member.employeeId);

    const wire = await h.moveToday(eng.member, des.department);
    await revocation().sweep(at(DAY_T2));
    expect(await isClosed(wire.id)).toBe(false);

    await h.fail(moverTask.id, { reason: 'Stop grant for mover' }, it2).expect(200);
    await h.closeFailed(moverTask.id, { reason: 'Closed after transfer' }, it2).expect(200);
    await revocation().sweep(at(DAY_T2));
    expect(await isClosed(wire.id)).toBe(true);
  });

  // VD A-14: BLOCK_NOW departure (ALL_OPEN) leaves QUEUED GRANT untouched and NEVER uses TRANSFER_EFFECTIVE.
  it('VD A-14: keeps QUEUED GRANT intact on BLOCK_NOW departure (ALL_OPEN) and never uses TRANSFER_EFFECTIVE', async () => {
    setDay(DAY_T2);
    const { eng } = await setupUnits();
    const grantReq = await approvedGrant(eng);
    const grantTask = await openGrantTask(grantReq);
    await h.unclaimed(grantTask.id);

    await h
      .recordCase({
        employeeId: eng.member.employeeId,
        accessBlockMode: 'BLOCK_NOW',
        groundsNote: h.groundsNote,
      })
      .expect(201);
    await h.blockPass();

    const [taskRow] = (
      await h.ctx.sql.query<{ status: string; close_reason: string | null }>(
        `SELECT status::text, close_reason FROM provisioning_tasks WHERE id = $1`,
        [grantTask.id],
      )
    ).rows;
    expect(taskRow).toEqual({ status: 'QUEUED', close_reason: null });

    const [reqRow] = (
      await h.ctx.sql.query<{ state: string }>(`SELECT state::text FROM access_requests WHERE id = $1`, [grantReq])
    ).rows;
    expect(reqRow.state).toBe('EXECUTING');

    const cancelledEvents = (
      await h.ctx.sql.query<{ after: Record<string, unknown> }>(
        `SELECT after FROM audit_events WHERE action = 'PROVISIONING_TASK.CANCELLED' AND resource_id = $1`,
        [grantTask.id],
      )
    ).rows;
    expect(cancelledEvents).toHaveLength(0);
  });
});
