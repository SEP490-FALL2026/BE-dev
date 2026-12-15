import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { ApiAccount } from '../../support/api-accounts';
import { Barrier } from '../../support/concurrency-harness';
import { insertPendingEvidence } from '../../support/evidence-file';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();
const DAY = '2026-12-14';
h.year = 2026;
h.next = 2027;
h.today = () => DAY;
const M = 1_000_000;

/**
 * Concurrency invariants for T-A3 (SPEC 0.10 §13.2, §14.2; VD A-38, A-39):
 * - A-38: two effective transfers cancelling QUEUED GRANT tasks on the same shared pool subscription(s)
 *   (including reversed pool order per person) never deadlock.
 * - A-39: `TransferRevocationService.sweep()` running concurrently with IT completing a GRANT task
 *   on the same subscription never deadlocks.
 */
describe('transfer effective grants concurrency (VD A-38, A-39)', () => {
  let poolA: string;
  let planA: string;
  let poolB: string;
  let planB: string;
  let it2: ApiAccount;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    pretendBusinessToday(h.ctx.app, DAY);
    await h.withApprover();
    poolA = await h.subscription(40, 'K2');
    planA = await h.planOf(poolA);
    poolB = await h.subscription(40, 'K2');
    planB = await h.planOf(poolB);
    it2 = await handOthersToSecondItAdmin(h);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  const revocation = () => h.ctx.app.get(TransferRevocationService, { strict: false });

  const makeUnit = async (): Promise<{ eng: Unit; des: Unit }> => {
    counter += 1;
    const eng = await h.departmentWithHead(`P-TC-ENG${counter}`);
    const des = await h.departmentWithHead(`P-TC-DES${counter}`);
    await h.setItAdminInCharge(eng.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(des.department, { employeeId: it2.employeeId, account: it2 });
    await h.budgetFor(eng, { total: 500 * M, year: 2026 });
    await h.budgetFor(eng, { total: 500 * M, year: 2027 });
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2026-01-05' WHERE employee_id = $1`, [
      eng.member.employeeId,
    ]);

    return { eng, des };
  };

  const makeQueuedGrant = async (eng: Unit, planId: string, subId: string): Promise<string> => {
    const reqId = await h.waitingForApprover(eng, planId, { amount: 6 * M });
    await h.decideSpend(reqId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grant({ requestId: reqId, subscriptionId: subId }).expect(201),
    ).task;
    await h.unclaimed(task.id);

    return task.id;
  };

  it('VD A-38: two concurrent transfers cancelling QUEUED GRANT tasks on the same pool never deadlock', async () => {
    const u1 = await makeUnit();
    const u2 = await makeUnit();
    const t1 = await makeQueuedGrant(u1.eng, planA, poolA);
    const t2 = await makeQueuedGrant(u2.eng, planA, poolA);

    const barrier = new Barrier(2);
    const [r1, r2] = await Promise.all([
      barrier.wait().then(() => h.moveToday(u1.eng.member, u1.des.department)),
      barrier.wait().then(() => h.moveToday(u2.eng.member, u2.des.department)),
    ]);

    expect(r1.status).toBe('EFFECTIVE');
    expect(r2.status).toBe('EFFECTIVE');
    const statuses = (
      await h.ctx.sql.query<{ status: string }>(
        `SELECT status::text FROM provisioning_tasks WHERE id = ANY($1::uuid[])`,
        [[t1, t2]],
      )
    ).rows.map((r) => r.status);
    expect(statuses).toEqual(['CANCELLED', 'CANCELLED']);
  });

  it('VD A-38 (reversed pool order): two concurrent transfers each cancelling 2 QUEUED GRANT tasks across 2 pools in opposite order never deadlock', async () => {
    const u1 = await makeUnit();
    const u2 = await makeUnit();
    const t1a = await makeQueuedGrant(u1.eng, planA, poolA);
    const t1b = await makeQueuedGrant(u1.eng, planB, poolB);
    const t2b = await makeQueuedGrant(u2.eng, planB, poolB);
    const t2a = await makeQueuedGrant(u2.eng, planA, poolA);

    const barrier = new Barrier(2);
    const [r1, r2] = await Promise.all([
      barrier.wait().then(() => h.moveToday(u1.eng.member, u1.des.department)),
      barrier.wait().then(() => h.moveToday(u2.eng.member, u2.des.department)),
    ]);

    expect(r1.status).toBe('EFFECTIVE');
    expect(r2.status).toBe('EFFECTIVE');
    const statuses = (
      await h.ctx.sql.query<{ status: string }>(
        `SELECT status::text FROM provisioning_tasks WHERE id = ANY($1::uuid[])`,
        [[t1a, t1b, t2a, t2b]],
      )
    ).rows.map((r) => r.status);
    expect(statuses).toEqual(['CANCELLED', 'CANCELLED', 'CANCELLED', 'CANCELLED']);
  });

  it('VD A-39: TransferRevocationService.sweep running concurrently with IT completing a GRANT task on the same pool never deadlock', async () => {
    const { eng, des } = await makeUnit();
    const reqId = await h.waitingForApprover(eng, planA, { amount: 6 * M });
    await h.decideSpend(reqId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const task = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await h.grant({ requestId: reqId, subscriptionId: poolA }).expect(201),
    ).task;

    await h.moveToday(eng.member, des.department);
    const evidenceDoc = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: it2.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });

    const barrier = new Barrier(2);
    const [sweepPass, completeRes] = await Promise.all([
      barrier.wait().then(() => revocation().sweep(new Date(`${DAY}T12:00:00Z`))),
      barrier
        .wait()
        .then(() =>
          h.complete(task.id, { evidence: 'Provisioned concurrently', evidenceDocumentIds: [evidenceDoc] }, it2),
        ),
    ]);

    expect(sweepPass.failed).toBe(0);
    expect(completeRes.status).toBe(200);

    // Next sweep opens the TRANSFER revocation for the completed grant (if not already opened on the first pass).
    await revocation().sweep(new Date(`${DAY}T12:05:00Z`));
    const revokes = (
      await h.ctx.sql.query<{ status: string; due_on: string | null }>(
        `SELECT status::text, to_char(due_on, 'YYYY-MM-DD') AS due_on
           FROM provisioning_tasks WHERE kind = 'REVOKE' AND assignment_id = $1 AND status NOT IN ('CLOSED_FAILED', 'CANCELLED')`,
        [task.assignmentId],
      )
    ).rows;
    expect(revokes).toEqual([{ status: 'QUEUED', due_on: DAY }]);
  });
});
