import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { GhostSeatRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat.repo';
import { BlockAnnouncementService } from '../../../src/modules/personnel/departure-deadline/block-announcement.service';
import { insertPendingEvidence, type EvidenceFixturePurpose } from '../../support/evidence-file';
import { GhostSeatWorld } from '../../support/ghost-seat-world';

const w = new GhostSeatWorld();
const post = (path: string, token = w.worldItAdmin.account.accessToken) =>
  request(w.server())
    .post(path)
    .set({ Authorization: `Bearer ${token}` });

const evidenceFor = (purpose: EvidenceFixturePurpose) =>
  insertPendingEvidence(w.ctx.sql, {
    organizationId: w.seed.organizationId,
    appUserId: w.worldItAdmin.account.appUserId,
    purpose,
  });

const openRevocations = (caseId: string, accountLockEvidenceId: string) =>
  post(`/api/v1/offboarding-cases/${caseId}/revocations`)
    .send({
      accountLock: {
        note: 'Đã khóa tài khoản công ty',
        evidenceDocumentIds: [accountLockEvidenceId],
      },
    })
    .expect(200);

const openG2 = async (code: string) => {
  const employeeId = await w.personIn(code, w.worldDepartment);
  const assignmentId = await w.seatOf(employeeId, await w.worldSubscription(10));
  const id = await w.seedRecommendation({ group: 'G2', state: 'OPEN', tier: 'ACTION', assignmentId });

  return { employeeId, assignmentId, id };
};

const recordDeparture = async (employeeId: string) =>
  w.dataOf<{ id: string }>(
    await post('/api/v1/offboarding-cases', w.admin)
      .send({
        employeeId,
        accessBlockMode: 'BLOCK_NOW',
        groundsNote: 'Quyết định nghỉ việc; kiểm tra liên kết tác vụ với G2 có sẵn',
      })
      .expect(201),
  ).id;

const candidatesOf = (chainId: string) =>
  w.ctx.app.get(TransactionRunner).run((tx) => w.ctx.app.get(GhostSeatRepo).lockUnclosedG2OfChain(tx, chainId));

describe('G2 follows tasks opened by an offboarding case (integration, real PostgreSQL)', () => {
  beforeAll(async () => {
    await w.startWorld();
  }, 240000);
  afterAll(async () => {
    await w.stop();
  });

  it('attaches an existing OPEN G2 as soon as IT opens the case revocation and closes it when that task completes', async () => {
    const seat = await openG2('E-PD1-03-DEPARTURE');
    const caseId = await recordDeparture(seat.employeeId);
    expect((await w.ghostRows('id = $1', [seat.id]))[0]).toMatchObject({ state: 'OPEN', revocation_task_id: null });

    const accountLockEvidenceId = await evidenceFor('ACCOUNT_LOCK_EVIDENCE');
    await openRevocations(caseId, accountLockEvidenceId);
    const [task] = await w.revocationTasksOf(seat.assignmentId);

    expect(task).toMatchObject({ status: 'QUEUED' });
    expect((await w.ghostRows('id = $1', [seat.id]))[0]).toMatchObject({
      state: 'RECLAIM_DECIDED',
      revocation_task_id: task.id,
    });
    const opened = (await w.auditOf('GHOST_SEAT_RECOMMENDATION', seat.id)).filter(
      (event) => event.action === 'GHOST_SEAT.RECLAIM_OPENED',
    );
    expect(opened).toHaveLength(1);
    const { rows: auditActors } = await w.ctx.sql.query<{ actor_app_user_id: string }>(
      `SELECT actor_app_user_id FROM audit_events WHERE resource_id = $1 AND action = 'GHOST_SEAT.RECLAIM_OPENED'`,
      [seat.id],
    );
    expect(auditActors).toEqual([{ actor_app_user_id: w.worldItAdmin.account.appUserId }]);
    expect(opened[0].after).not.toHaveProperty('byInCharge');

    await w.claim(task.id, w.worldItAdmin.account).expect(200);
    await w
      .revoked(
        task.id,
        {
          completion: 'ACCOUNT_REMOVED',
          evidence: 'Đã gỡ tài khoản SaaS',
          evidenceDocumentIds: [await evidenceFor('PROVISIONING_EVIDENCE')],
        },
        w.worldItAdmin.account,
      )
      .expect(200);

    expect((await w.ghostRows('id = $1', [seat.id]))[0]).toMatchObject({
      state: 'CLOSED',
      close_reason: 'SEAT_ENDED',
      revocation_task_id: task.id,
    });
    expect(await candidatesOf(seat.assignmentId)).toEqual([]);
    // Closure waits for the block announcement, whose effects must run before the case can be closed (audit A-1).
    expect(await w.ctx.app.get(BlockAnnouncementService).announce()).toEqual({ announced: 1, failed: 0 });
    const mailboxLockEvidenceId = await evidenceFor('MAILBOX_LOCK_EVIDENCE');
    const closed = await post(`/api/v1/offboarding-cases/${caseId}/mailbox-lock`)
      .send({ evidenceDocumentIds: [mailboxLockEvidenceId] })
      .expect(200);
    expect(w.dataOf<{ closed: boolean }>(closed).closed).toBe(true);
    const lockEvents = await w.auditOf('OffboardingCase', caseId);
    expect(lockEvents.find((event) => event.action === 'OFFBOARDING_CASE.ACCOUNT_LOCK_RECORDED')?.after).toMatchObject({
      evidenceDocumentIds: [accountLockEvidenceId],
    });
    expect(lockEvents.find((event) => event.action === 'OFFBOARDING_CASE.MAILBOX_LOCK_RECORDED')?.after).toMatchObject({
      evidenceDocumentIds: [mailboxLockEvidenceId],
    });
  });

  it('board reclaim still records exactly one RECLAIM_OPENED audit with byInCharge, then CLOSED_FAILED reopens the G2', async () => {
    const seat = await openG2('E-PD1-03-BOARD');
    await w.leave(seat.employeeId);

    const result = w.dataOf<{ taskId: string }>(
      await post(`/api/v1/ghost-seat-recommendations/${seat.id}/reclaim`).expect(200),
    );
    const opened = (await w.auditOf('GHOST_SEAT_RECOMMENDATION', seat.id)).filter(
      (event) => event.action === 'GHOST_SEAT.RECLAIM_OPENED',
    );
    expect(opened).toHaveLength(1);
    expect(opened[0].after).toMatchObject({ byInCharge: true, revocationTaskId: result.taskId });
    expect(await candidatesOf(seat.assignmentId)).toEqual([]);

    await w.claim(result.taskId, w.worldItAdmin.account).expect(200);
    await w.fail(result.taskId, { reason: 'Không gỡ được ở nhà cung cấp' }, w.worldItAdmin.account).expect(200);
    await w.closeFailed(result.taskId, { reason: 'Cần xử lý sau' }, w.worldItAdmin.account).expect(200);

    expect((await w.ghostRows('id = $1', [seat.id]))[0]).toMatchObject({ state: 'OPEN', revocation_task_id: null });
    expect((await candidatesOf(seat.assignmentId)).map((row) => row.id)).toEqual([seat.id]);
  });

  it.each(['G3', 'G4'] as const)('does not attach an OPEN %s when an offboarding task opens', async (group) => {
    const employeeId = await w.personIn(`E-PD1-03-${group}`, w.worldDepartment);
    const assignmentId = await w.seatOf(employeeId, await w.worldSubscription(10));
    const id = await w.seedRecommendation({ group, state: 'OPEN', tier: 'ACTION', assignmentId });
    const caseId = await recordDeparture(employeeId);

    const accountLockEvidenceId = await evidenceFor('ACCOUNT_LOCK_EVIDENCE');
    await openRevocations(caseId, accountLockEvidenceId);

    expect((await w.ghostRows('id = $1', [id]))[0]).toMatchObject({ group, state: 'OPEN', revocation_task_id: null });
    expect(
      (await w.auditOf('GHOST_SEAT_RECOMMENDATION', id)).filter(
        (event) => event.action === 'GHOST_SEAT.RECLAIM_OPENED',
      ),
    ).toEqual([]);
    expect(await candidatesOf(assignmentId)).toEqual([]);
  });

  it('requires both OPEN state and a null task link when locking a G2 chain', async () => {
    for (const [index, input] of (
      [{ state: 'OPEN', revocationTaskId: randomUUID() }, { state: 'RECLAIM_DECIDED' }] as const
    ).entries()) {
      const employeeId = await w.personIn(`E-PD1-03-INELIGIBLE-${index}`, w.worldDepartment);
      const assignmentId = await w.seatOf(employeeId, await w.worldSubscription(10));
      await w.seedRecommendation({
        group: 'G2',
        state: input.state,
        tier: 'ACTION',
        assignmentId,
        ...('revocationTaskId' in input ? { revocationTaskId: input.revocationTaskId } : {}),
      });

      expect(await candidatesOf(assignmentId)).toEqual([]);
    }
  });

  it('skips a G2 locked by another transaction and reads only the requested chain after that lock is released', async () => {
    const held = await openG2('E-PD1-03-LOCKED');
    const other = await openG2('E-PD1-03-OTHER');
    await w.ctx.sql.query('BEGIN');
    try {
      await w.ctx.sql.query('SELECT id FROM ghost_seat_recommendations WHERE id = $1 FOR UPDATE', [held.id]);

      expect(await candidatesOf(held.assignmentId)).toEqual([]);
      expect((await candidatesOf(other.assignmentId)).map((row) => row.id)).toEqual([other.id]);
    } finally {
      await w.ctx.sql.query('ROLLBACK');
    }

    expect((await candidatesOf(held.assignmentId)).map((row) => row.id)).toEqual([held.id]);
  });
});
