import { randomUUID } from 'node:crypto';
import type { DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionRepo } from '../../../src/modules/catalog/subscription/subscription.repo';
import { AssignmentService } from '../../../src/modules/licensing/assignment/assignment.service';
import { GrantRequestGateHook } from '../../../src/modules/licensing/public/licensing.extension-points';
import { JAN_01, JAN_10 } from '../../support/emergency-seat-db';
import { StandInGrantRequestGateHook } from '../../support/grant-gate-stand-in';
import { waitForLockShape } from '../../support/lock-wait';
import { OffboardingHarness, type CaseWire, type RightWire } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { lineWorld } from '../../support/w3-lines-world';

const h = new OffboardingHarness();
const NEXT = '2027-02-01';

describe('opening offboarding revocations while a grant carries across periods', () => {
  beforeAll(async () => {
    await h.start({
      providerOverrides: [{ token: GrantRequestGateHook, useValue: new StandInGrantRequestGateHook(h.gate) }],
    });
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop(), 120_000);

  async function prepare() {
    pretendBusinessToday(h.ctx.app, JAN_10);
    const code = randomUUID().slice(0, 8);
    const department = await h.departmentWithUnit(`REV-${code}`);
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    const leaving = await h.worker(department, `LEAVING-${code}`);
    const staying = await h.worker(department, `STAYING-${code}`);
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Revocation race');
    const planId = await world.plan(vendorId, 'Carry plan');
    const otherPlan = await world.plan(vendorId, 'Successor-only plan');
    const [nextId, sourceId] = [randomUUID(), randomUUID()].sort();
    const endDate = '2027-01-31';
    await world.period(planId, workspaceId, { id: sourceId, startDate: JAN_01, endDate });
    await world.period(planId, workspaceId, {
      id: nextId,
      startDate: NEXT,
      endDate: '2027-12-31',
      renewedFromId: sourceId,
    });
    const sourceLine = await world.line(sourceId, workspaceId, planId, { ledgerOpenedOn: JAN_01 });
    await world.adjust(sourceLine, JAN_01, 5);
    await world.seat(sourceId, planId, leaving.employeeId, JAN_01);
    await h.ctx.sql.query(`UPDATE subscription_lines SET closed_on = $2, closed_reason = 'RENEWED' WHERE id = $1`, [
      sourceLine,
      endDate,
    ]);
    const nextLine = await world.line(nextId, workspaceId, planId, {
      ledgerOpenedOn: NEXT,
      renewedFromLineId: sourceLine,
    });
    const otherLine = await world.line(nextId, workspaceId, otherPlan, { ledgerOpenedOn: NEXT });
    await world.adjust(nextLine, NEXT, 5, 'RENEWAL');
    await world.adjust(otherLine, NEXT, 5);
    await world.seat(nextId, otherPlan, leaving.employeeId, NEXT);
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      workspaceId,
      h.it1.employeeId,
    ]);
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = ANY($1::uuid[])', [
      [sourceId, nextId],
      h.it1.employeeId,
    ]);

    const departure = await h.recordedCase(leaving, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: undefined });
    expect(departure.accessBlocked).toBe(true);
    await h
      .lockAccount(departure.id, {
        note: 'Company account locked',
        evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')],
      })
      .expect(200);
    const { items: rights } = h.dataOf<{ items: RightWire[] }>(await h.rightsOf(departure.id).expect(200));
    expect(rights).toHaveLength(2);
    expect(rights[0].application.id).not.toBe(rights[1].application.id);
    for (const right of rights) {
      expect(right).toMatchObject({ revocable: true, revocation: null });
      expect((await h.assignmentRow(right.assignmentId)).valid_until).toBeNull();
    }
    const requestId = h.gate.answer({
      status: 'GRANTABLE',
      seat: 'PERSONAL',
      employeeId: staying.employeeId,
      planId,
      departmentId: department.id,
      expectedEndDate: '2027-03-01',
      termMonths: 2,
      termBound: true,
    });
    return { departure, rights, requestId, staying, sourceId, nextId };
  }

  function holdFirst(first: 'revocation' | 'grant', nextId: string) {
    let reached!: (pid: number) => void;
    let release!: () => void;
    const holding = new Promise<number>((resolve) => {
      reached = resolve;
    });
    const resume = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pause = async (tx: DbTx) => {
      const [backend] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      reached(backend.pid);
      await resume;
    };
    if (first === 'revocation') {
      const repo = h.ctx.app.get(SubscriptionRepo);
      const lock = repo.lock.bind(repo);
      jest.spyOn(repo, 'lock').mockImplementationOnce(async (tx, id) => {
        expect(id).toBe(nextId);
        const subscription = await lock(tx, id);
        await pause(tx);
        return subscription;
      });
    } else {
      const assignments = h.ctx.app.get(AssignmentService);
      const lock = assignments.lockForwardPeriods.bind(assignments);
      jest.spyOn(assignments, 'lockForwardPeriods').mockImplementationOnce(async (tx, id) => {
        await lock(tx, id);
        await pause(tx);
      });
    }
    return { holding, release };
  }

  it.each(['revocation', 'grant'] as const)('VD-34e commits both operations with %s first', async (first) => {
    const { departure, rights, requestId, staying, sourceId, nextId } = await prepare();
    const { holding, release } = holdFirst(first, nextId);
    const revoke = async () =>
      h.revokeRights(departure.id, { assignmentIds: rights.map((right) => right.assignmentId) });
    const grant = async () => h.grant({ requestId, subscriptionId: sourceId });
    const firstJob = first === 'revocation' ? revoke() : grant();
    let secondJob: typeof firstJob | undefined;
    try {
      const pid = await Promise.race([
        holding,
        firstJob.then((response) => {
          throw new Error(
            `First ${first} returned ${response.status} before taking its period lock: ${JSON.stringify(response.body)}`,
          );
        }),
      ]);
      secondJob = first === 'revocation' ? grant() : revoke();
      const wait = await waitForLockShape(
        h.ctx.sql,
        [],
        null,
        (row) => row.blockedBy.includes(pid),
        Date.now() + 4000,
        first,
      );
      const {
        rows: [backend],
      } = await h.ctx.sql.query<{ query: string }>('SELECT query FROM pg_stat_activity WHERE pid = $1', [wait.pid]);
      expect(backend.query).toMatch(
        first === 'revocation'
          ? /FROM subscriptions\s+WHERE id = ANY\([\s\S]+FOR UPDATE/i
          : /FROM subscriptions\s+WHERE id = \$1::uuid FOR UPDATE/i,
      );
    } finally {
      release();
      await Promise.allSettled([firstJob, secondJob]);
    }

    const [firstResponse, secondResponse] = await Promise.all([firstJob, secondJob]);
    const [revoked, granted] =
      first === 'revocation' ? [firstResponse, secondResponse] : [secondResponse, firstResponse];
    expect([revoked.status, revoked.status === 200 ? null : h.codeOf(revoked)]).toEqual([200, null]);
    expect([granted.status, granted.status === 201 ? null : h.codeOf(granted)]).toEqual([201, null]);
    expect(h.dataOf<CaseWire>(revoked).revocations).toEqual({ created: 2, reasonAdded: 0 });

    const assignmentIds = rights.map((right) => right.assignmentId).sort();
    const tasks = await h.ctx.sql.query<{ assignment_id: string }>(
      `SELECT assignment_id FROM provisioning_tasks WHERE assignment_id = ANY($1::uuid[]) AND kind = 'REVOKE'
       ORDER BY assignment_id`,
      [assignmentIds],
    );
    expect(tasks.rows).toEqual(assignmentIds.map((assignment_id) => ({ assignment_id })));
    const assignments = await h.ctx.sql.query<{
      id: string;
      subscription_id: string;
      predecessor_id: string | null;
      source: string;
    }>(
      `SELECT id, subscription_id, predecessor_id, source FROM license_assignments WHERE employee_id = $1
       ORDER BY valid_from`,
      [staying.employeeId],
    );
    expect(assignments.rows).toHaveLength(2);
    const [source, carried] = assignments.rows;
    expect(source).toMatchObject({ subscription_id: sourceId, source: 'REQUEST', predecessor_id: null });
    expect(carried).toMatchObject({ subscription_id: nextId, source: 'RENEWAL_CARRY', predecessor_id: source.id });
  });
});
