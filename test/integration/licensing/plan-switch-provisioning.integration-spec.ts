import { randomUUID } from 'node:crypto';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { ProvisioningHarness, type TaskWire } from '../../support/provisioning-harness';

const h = new ProvisioningHarness();
const SYSTEM = { kind: 'SYSTEM' as const, correlationId: randomUUID() };

describe('plan-switch provisioning & lock order (integration, PostgreSQL)', () => {
  let subOld: string;
  let planOld: string;
  let subNew: string;
  let planNew: string;

  beforeAll(async () => {
    await h.start();
    subOld = await h.subscription(20, 'K2');
    planOld = await h.planOf(subOld);
    subNew = await h.subscription(20, 'K2');
    planNew = await h.planOf(subNew);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const switchRequest = (employeeId: string, planId: string, switchFromAssignmentId: string): string =>
    h.gate.answer({
      status: 'GRANTABLE',
      seat: 'PERSONAL',
      employeeId,
      planId,
      departmentId: h.seed.departmentId,
      expectedEndDate: null,
      termMonths: 6,
      termBound: true,
      switchFromAssignmentId,
    });

  const grantSwitch = async (requestId: string, subscriptionId: string): Promise<TaskWire> =>
    h.dataOf<{ task: TaskWire }>(await h.grant({ requestId, subscriptionId }).expect(201)).task;

  const revocationsOf = (assignmentId: string) =>
    h.ctx.sql.query<{ id: string; status: string; due_on: string | null; sources: string[] }>(
      `SELECT pt.id, pt.status, pt.due_on::text,
              array_agg(pr.source::text ORDER BY pr.source) AS sources
         FROM provisioning_tasks pt
         JOIN provisioning_task_reasons pr ON pr.task_id = pt.id
        WHERE pt.assignment_id = $1 AND pt.kind = 'REVOKE'
        GROUP BY pt.id`,
      [assignmentId],
    );

  it('AC-6 & AC-14: opens one PLAN_SWITCH revocation task with due_on and writes audit after grant completes', async () => {
    const emp = await h.person('PS-AC6');
    const oldGrant = await h.granted(emp, planOld, { subscriptionId: subOld });
    await h.claim(oldGrant.id).expect(200);
    await h.complete(oldGrant.id, { evidence: 'old granted' }).expect(200);

    const switchReqId = switchRequest(emp, planNew, oldGrant.assignmentId);
    const newGrant = await grantSwitch(switchReqId, subNew);
    await h.claim(newGrant.id).expect(200);
    await h.complete(newGrant.id, { evidence: 'new granted' }).expect(200);

    const revTasks = await revocationsOf(oldGrant.assignmentId);
    expect(revTasks.rows).toHaveLength(1);
    expect(revTasks.rows[0]?.status).toBe('QUEUED');
    expect(revTasks.rows[0]?.due_on).not.toBeNull();
    expect(revTasks.rows[0]?.sources).toContain('PLAN_SWITCH');

    const audits = await h.ctx.sql.query<{ after: { mode?: string; revocationTaskId?: string } }>(
      `SELECT "after" FROM audit_events WHERE resource_id = $1 AND action = 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED'`,
      [switchReqId],
    );
    expect(audits.rows).toHaveLength(1);
    expect(audits.rows[0]?.after.mode).toBe('REVOKE_AFTER_GRANT');
    expect(audits.rows[0]?.after.revocationTaskId).toBe(revTasks.rows[0]?.id);
  });

  it('AC-7: appends PLAN_SWITCH source to an existing open revocation task without opening a second task', async () => {
    const emp = await h.person('PS-AC7');
    const oldGrant = await h.granted(emp, planOld, { subscriptionId: subOld });
    await h.claim(oldGrant.id).expect(200);
    await h.complete(oldGrant.id, { evidence: 'old granted' }).expect(200);

    const licensing = h.ctx.app.get(LicensingApi);
    const runner = h.ctx.app.get(TransactionRunner);
    await runner.run((tx) =>
      licensing.openRevocation(tx, SYSTEM, {
        assignmentId: oldGrant.assignmentId,
        source: 'VOLUNTARY_RETURN',
        decision: { decidedRole: 'SYSTEM', referenceKind: 'RETURN_REQUEST', referenceId: randomUUID() },
        timing: { dueOn: h.today() },
      }),
    );

    const switchReqId = switchRequest(emp, planNew, oldGrant.assignmentId);
    const newGrant = await grantSwitch(switchReqId, subNew);
    await h.claim(newGrant.id).expect(200);
    await h.complete(newGrant.id, { evidence: 'new granted' }).expect(200);

    const revTasks = await revocationsOf(oldGrant.assignmentId);
    expect(revTasks.rows).toHaveLength(1);
    expect(revTasks.rows[0]?.sources).toEqual(expect.arrayContaining(['VOLUNTARY_RETURN', 'PLAN_SWITCH']));
  });

  it('AC-11: refuses granting a plan switch onto the same subscription as the source right (409)', async () => {
    const emp = await h.person('PS-AC11');
    const oldGrant = await h.granted(emp, planOld, { subscriptionId: subOld });
    await h.claim(oldGrant.id).expect(200);
    await h.complete(oldGrant.id, { evidence: 'old granted' }).expect(200);

    const switchReqId = switchRequest(emp, planOld, oldGrant.assignmentId);
    const response = await h.grant({ requestId: switchReqId, subscriptionId: subOld });
    expect(response.status).toBe(409);
    expect(h.codeOf(response)).toBe('PROVISIONING.SWITCH_SAME_SUBSCRIPTION');
  });

  it('AC-17: 10x concurrent switch grant completion and departure revocation never deadlock (0 40P01)', async () => {
    const licensing = h.ctx.app.get(LicensingApi);
    const runner = h.ctx.app.get(TransactionRunner);

    for (let i = 0; i < 10; i += 1) {
      const emp = await h.person(`PS-LO-${i}`);
      const oldGrant = await h.granted(emp, planOld, { subscriptionId: subOld });
      await h.claim(oldGrant.id).expect(200);
      await h.complete(oldGrant.id, { evidence: `old-${i}` }).expect(200);

      const switchReqId = switchRequest(emp, planNew, oldGrant.assignmentId);
      const newGrant = await grantSwitch(switchReqId, subNew);
      await h.claim(newGrant.id).expect(200);

      const [grantResult, departureResult] = await Promise.all([
        h.complete(newGrant.id, { evidence: `new-${i}` }),
        runner.run((tx) =>
          licensing.openRevocation(tx, SYSTEM, {
            assignmentId: oldGrant.assignmentId,
            source: 'DEPARTURE',
            decision: { decidedRole: 'SYSTEM', referenceKind: 'DEPARTURE', referenceId: randomUUID() },
            timing: { dueOn: h.today() },
          }),
        ),
      ]);

      expect(grantResult.status).toBe(200);
      expect(departureResult.taskId).toBeTruthy();

      const revTasks = await revocationsOf(oldGrant.assignmentId);
      expect(revTasks.rows).toHaveLength(1);
      expect(revTasks.rows[0]?.sources).toEqual(expect.arrayContaining(['DEPARTURE', 'PLAN_SWITCH']));
    }
  }, 120000);
});
