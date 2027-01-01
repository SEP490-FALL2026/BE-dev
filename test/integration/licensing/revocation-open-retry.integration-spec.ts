import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { TransactionRunner, TransientDatabaseError } from '../../../src/infrastructure/database/transaction-runner';
import { ProvisioningTaskFrame } from '../../../src/modules/licensing/provisioning/provisioning-task-frame.service';
import { ProvisioningTaskRepo } from '../../../src/modules/licensing/provisioning/provisioning-task.repo';
import { DecisionFollowUpService } from '../../../src/modules/optimization/decision/decision-follow-up.service';
import { GhostSeatRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat.repo';
import { ReturnSeatGate } from '../../../src/modules/requests/return-request/return-seat-gate.service';
import { DecisionChecklists } from '../../support/decision-checklist';
import { seedUsageColumns, seedUsageEvidence } from '../../support/ghost-seat-usage-evidence';
import { waitForLockWaiters } from '../../support/lock-wait';
import { OffboardingHarness } from '../../support/offboarding-harness';
import type { Department, Person } from '../../support/request-harness';

const h = new OffboardingHarness();
const checklists = new DecisionChecklists();
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

async function seedClaimedTask(assignmentId: string): Promise<string> {
  const id = randomUUID();
  await h.ctx.sql.query(
    `WITH task AS (
      INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, status, max_attempts,
        created_by_app_user_id, claimed_by_app_user_id, claimed_at, default_responsible_employee_id, revocation_source)
      VALUES ($1, $2, $3, 'REVOKE', 'MANUAL', 'IN_PROGRESS', 4, $4, $4, now(), $5, 'RETURN')
      RETURNING id
    )
    INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role)
    SELECT gen_random_uuid(), id, 'RETURN', 'SYSTEM' FROM task`,
    [id, h.seed.organizationId, assignmentId, h.it1.appUserId, h.it1.employeeId],
  );
  return id;
}

async function seedGhostRec(assignmentId: string, deciderDepartmentId: string): Promise<string> {
  const { rows: runRows } = await h.ctx.sql.query<{ id: string }>(
    `INSERT INTO ghost_seat_rule_runs (organization_id, rule_set, period_key, status, finished_at)
     VALUES ($1, 'G3_G4', 'seeded-s15', 'COMPLETED', now())
     ON CONFLICT (organization_id, rule_set, period_key) DO UPDATE SET status = 'COMPLETED' RETURNING id`,
    [h.seed.organizationId],
  );
  const { rows: seatRows } = await h.ctx.sql.query<{
    employee_id: string;
    plan_id: string;
    application_id: string;
    subscription_id: string;
  }>(
    `SELECT a.employee_id, a.plan_id, p.application_id, a.subscription_id
       FROM license_assignments a JOIN plans p ON p.id = a.plan_id WHERE a.id = $1`,
    [assignmentId],
  );
  const seat = seatRows[0];
  const id = randomUUID();
  const [confidence, activityStatus] = seedUsageColumns('G3');
  const evidence = JSON.stringify(seedUsageEvidence('G3', seat.employee_id, seat.plan_id));
  await h.ctx.sql.query(
    `INSERT INTO ghost_seat_recommendations (id, organization_id, "group", state, tier, application_id, plan_id,
       subscription_id, assignment_id, seat_chain_id, employee_id, evidence, created_run_id, created_at,
       decider_department_id, routed_at, decision_due_on, return_count, confidence, activity_status)
     VALUES ($1, $2, 'G3', 'AWAITING_DECISION', 'ACTION', $3, $4, $5, $6, $6, $7, $10::jsonb,
       $8, now(), $9, now(), $13::date, 0, $11::"GhostSeatConfidence", $12::"GhostSeatActivityStatus")`,
    [
      id,
      h.seed.organizationId,
      seat.application_id,
      seat.plan_id,
      seat.subscription_id,
      assignmentId,
      seat.employee_id,
      runRows[0].id,
      deciderDepartmentId,
      evidence,
      confidence,
      activityStatus,
      addDays(h.today(), 5),
    ],
  );
  return id;
}

function spyDeadlockSqlStates(): string[] {
  const runner = h.ctx.app.get(TransactionRunner);
  const run = runner.run.bind(runner);
  const states: string[] = [];
  jest.spyOn(runner, 'run').mockImplementation(async (...args) => {
    try {
      return await run(...args);
    } catch (error) {
      if (error instanceof TransientDatabaseError && error.sqlState) states.push(error.sqlState);
      throw error;
    }
  });
  return states;
}

function spyTwoProbeDeadlock(assignmentId: string) {
  const firstProbe = gate();
  const inserted = gate();
  const secondProbe = gate();
  const proceed = gate();
  const repo = h.ctx.app.get(ProvisioningTaskRepo);
  const realFind = repo.lockLiveRevocation.bind(repo);
  let probes = 0;
  jest.spyOn(repo, 'lockLiveRevocation').mockImplementation(async (tx, id) => {
    if (id !== assignmentId) return realFind(tx, id);
    probes += 1;
    if (probes === 1) {
      const actual = await realFind(tx, id);
      expect(actual).toBeNull();
      firstProbe.open();
      await inserted.wait;
      return actual;
    }
    if (probes === 2) {
      secondProbe.open();
      await proceed.wait;
    }
    return realFind(tx, id);
  });
  return { firstProbe, inserted, secondProbe, proceed };
}

async function runOpenerVictimRace(assignmentId: string, begin: () => PromiseLike<request.Response>) {
  const { firstProbe, inserted, secondProbe, proceed } = spyTwoProbeDeadlock(assignmentId);
  const states = spyDeadlockSqlStates();
  const open = Promise.resolve(begin());
  void open.catch(() => undefined);
  let complete: Promise<request.Response> | undefined;
  try {
    const abortOnEarlyExit = (step: string) =>
      open.then((response) => {
        throw new Error(`Opening ended before ${step}: ${response.status}`);
      });
    await Promise.race([firstProbe.wait, abortOnEarlyExit('first probe')]);
    const taskId = await seedClaimedTask(assignmentId);
    inserted.open();
    await Promise.race([secondProbe.wait, abortOnEarlyExit('second probe')]);

    const attempts = jest.spyOn(h.ctx.app.get(ProvisioningTaskFrame), 'work');
    complete = Promise.resolve(h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã thu hồi quyền' }));
    void complete.catch(() => undefined);
    await waitForLockWaiters(h.ctx.sql, 1);
    // Hold 1.5s (> 1s deadlock_timeout, < 3s DB_LOCK_TIMEOUT_MS) so PostgreSQL aborts the opener, never completion.
    await sleep(1_500);
    proceed.open();

    const [opened, completed] = await Promise.all([open, complete]);
    const completions = attempts.mock.calls.filter(([, id]) => id === taskId).length;
    return { taskId, opened, completed, states, completions };
  } finally {
    inserted.open();
    proceed.open();
    await Promise.allSettled(complete ? [open, complete] : [open]);
  }
}

describe('opening vs completing a revocation when a task appears between the two probes', () => {
  let department: Department;
  let destination: Department;
  let deptHead: Person;
  let subscriptionId: string;
  beforeAll(async () => {
    await h.start();
    await checklists.load(h.ctx.sql, h.seed.organizationId);
    department = await h.departmentWithUnit('P-D6-LOCK-1');
    destination = await h.departmentWithUnit('P-D6-LOCK-2');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(destination, { employeeId: h.it1.employeeId, account: h.it1 });
    deptHead = await h.worker(department, 'E-S15-HEAD', ['MANAGER']);
    await h.ctx.sql.query(
      `INSERT INTO department_head_periods (id, organization_id, department_id, employee_id, valid_from)
       VALUES (gen_random_uuid(), $1, $2, $3, '2026-01-05'::date)`,
      [h.seed.organizationId, department.id, deptHead.employeeId],
    );
    subscriptionId = await h.subscription(8, 'K2');
  }, 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it.each(['departure', 'transfer'] as const)(
    'VD-G9 retries the deadlock victim once for %s (#101/#135)',
    async (kind) => {
      const person = await h.worker(department, `E-G9-${kind.toUpperCase()}`);
      const assignmentId = await h.seatOf(person, { subscriptionId }, `E-G9-${kind.toUpperCase()}`);
      const reopen =
        kind === 'transfer'
          ? await h.moveToday(person, destination)
          : await h.recordedCase(person, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: undefined });
      const accountLockBody =
        kind === 'departure'
          ? {
              accountLock: {
                note: 'Đã khóa tài khoản công ty',
                evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')],
              },
            }
          : {};
      const begin = () =>
        kind === 'departure'
          ? h.revokeRights(reopen.id, accountLockBody)
          : request(h.server()).post(`/api/v1/department-transfers/${reopen.id}/revocations`).set(h.as(h.it1));

      const firstProbe = gate();
      const inserted = gate();
      const secondProbe = gate();
      const proceed = gate();
      const repo = h.ctx.app.get(ProvisioningTaskRepo);
      const realFind = repo.lockLiveRevocation.bind(repo);
      let probes = 0;
      jest.spyOn(repo, 'lockLiveRevocation').mockImplementation(async (tx, id) => {
        if (id !== assignmentId) return realFind(tx, id);
        probes += 1;
        if (probes === 1) {
          const actual = await realFind(tx, id);
          expect(actual).toBeNull();
          firstProbe.open();
          await inserted.wait;
          return actual;
        }
        if (probes === 2) {
          secondProbe.open();
          await proceed.wait;
        }
        return realFind(tx, id);
      });

      const runner = h.ctx.app.get(TransactionRunner);
      const run = runner.run.bind(runner);
      const states: string[] = [];
      jest.spyOn(runner, 'run').mockImplementation(async (...args) => {
        try {
          return await run(...args);
        } catch (error) {
          if (error instanceof TransientDatabaseError && error.sqlState) states.push(error.sqlState);
          throw error;
        }
      });
      const open = Promise.resolve(begin());
      void open.catch(() => undefined);
      let complete: Promise<request.Response> | undefined;
      try {
        await Promise.race([
          firstProbe.wait,
          open.then((response) => {
            throw new Error(`Opening ended before first probe: ${response.status}`);
          }),
        ]);
        const taskId = await seedClaimedTask(assignmentId);
        inserted.open();
        await Promise.race([
          secondProbe.wait,
          open.then((response) => {
            throw new Error(`Opening ended before second probe: ${response.status}`);
          }),
        ]);
        const attempts = jest.spyOn(h.ctx.app.get(ProvisioningTaskFrame), 'work');
        complete = Promise.resolve(h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã thu hồi quyền' }));
        void complete.catch(() => undefined);
        await waitForLockWaiters(h.ctx.sql, 1);
        proceed.open();

        const [opened, completed] = await Promise.all([open, complete]);
        expect(states).toEqual(['40P01']);
        expect(completed.status).toBe(200);
        expect([200, 409, 422]).toContain(opened.status);
        if (opened.status !== 200)
          expect(h.codeOf(opened)).toMatch(/NOTHING_TO_REVOKE|ASSIGNMENT_NOT_OPEN|NOT_OPEN|ASSIGNMENT_NOT_AVAILABLE/);
        const completions = attempts.mock.calls.filter(([, id]) => id === taskId).length;
        expect([completions, probes]).toEqual(completions === 2 ? [2, 2] : [1, 3]);

        const jobs = await h.ctx.sql.query(
          'SELECT id, status FROM provisioning_tasks WHERE assignment_id = $1 AND kind = $2',
          [assignmentId, 'REVOKE'],
        );
        expect(jobs.rows).toEqual([{ id: taskId, status: 'COMPLETED' }]);
        expect((await h.assignmentRow(assignmentId)).valid_until).toBe(h.today());
        const audit = await h.ctx.sql.query<{ total: number }>(
          `SELECT count(*)::int AS total FROM audit_events WHERE resource_id = $1 AND action = 'PROVISIONING_TASK.REVOCATION_COMPLETED'`,
          [taskId],
        );
        expect(audit.rows).toEqual([{ total: 1 }]);
      } finally {
        inserted.open();
        proceed.open();
        await Promise.allSettled(complete ? [open, complete] : [open]);
      }
    },
    35000,
  );

  it('VD-S15a retries DecisionService.decide as the 40P01 victim and refuses the whole batch with SEAT_NOT_REVOCABLE without stray tasks', async () => {
    const personA = await h.worker(department, 'E-S15A-1');
    const personB = await h.worker(department, 'E-S15A-2');
    const seatA = await h.seatOf(personA, { subscriptionId }, 'E-S15A-1');
    const seatB = await h.seatOf(personB, { subscriptionId }, 'E-S15A-2');
    // Sort ascending: DecisionService processes otherSeat first and targetSeat second, so a rollback must undo otherSeat too.
    const [otherSeat, targetSeat] = seatA < seatB ? [seatA, seatB] : [seatB, seatA];
    const otherRec = await seedGhostRec(otherSeat, department.id);
    const targetRec = await seedGhostRec(targetSeat, department.id);
    const pauseSpy = jest.spyOn(h.ctx.app.get(DecisionFollowUpService), 'pauseBeforeDecision');
    const lockManySpy = jest.spyOn(h.ctx.app.get(GhostSeatRepo), 'lockMany');

    const { taskId, opened, completed, states, completions } = await runOpenerVictimRace(targetSeat, () =>
      request(h.server())
        .post('/api/v1/ghost-seat-decisions')
        .set(h.as(deptHead.account))
        .send(
          checklists.withYes('5.4', {
            items: [{ recommendationId: otherRec }, { recommendationId: targetRec }],
            choice: 'RECLAIM',
            reason: 'Thu hồi ghế không sử dụng',
          }),
        ),
    );

    expect(states).toEqual(['40P01']);
    expect(completed.status).toBe(200);
    expect(completions).toBe(1);
    expect(pauseSpy).toHaveBeenCalledTimes(2);
    expect(lockManySpy).toHaveBeenCalledTimes(2);
    expect(opened.status).toBe(409);
    expect(h.codeOf(opened)).toBe('GHOST_SEAT.SEAT_NOT_REVOCABLE');
    const details = (opened.body as { error?: { details?: { items?: { recommendationId: string; code: string }[] } } })
      .error?.details?.items;
    expect(details).toEqual([{ recommendationId: targetRec, code: 'SEAT_NOT_REVOCABLE' }]);

    const otherJobs = await h.ctx.sql.query(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [otherSeat],
    );
    expect(otherJobs.rows).toEqual([]);
    const targetJobs = await h.ctx.sql.query(
      `SELECT id, status FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [targetSeat],
    );
    expect(targetJobs.rows).toEqual([{ id: taskId, status: 'COMPLETED' }]);
    const decisions = await h.ctx.sql.query(
      `SELECT id FROM ghost_seat_decisions WHERE recommendation_id = ANY($1::uuid[])`,
      [[otherRec, targetRec]],
    );
    expect(decisions.rows).toEqual([]);
    expect((await h.assignmentRow(targetSeat)).valid_until).toBe(h.today());
    const audit = await h.ctx.sql.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM audit_events WHERE resource_id = $1 AND action = 'PROVISIONING_TASK.REVOCATION_COMPLETED'`,
      [taskId],
    );
    expect(audit.rows).toEqual([{ total: 1 }]);
  }, 35000);

  it('VD-S15b retries ReturnRequestService.submit as the 40P01 victim and refuses with ASSIGNMENT_NOT_RETURNABLE (NOT_OPEN) without stray records', async () => {
    const person = await h.worker(department, 'E-S15B', ['EMPLOYEE']);
    const assignmentId = await h.seatOf(person, { subscriptionId }, 'E-S15B');
    const factsSpy = jest.spyOn(h.ctx.app.get(ReturnSeatGate), 'factsOf');

    const { taskId, opened, completed, states, completions } = await runOpenerVictimRace(assignmentId, () =>
      request(h.server())
        .post('/api/v1/return-requests')
        .set(h.as(person.account))
        .send({ assignmentId, reason: 'Không còn nhu cầu sử dụng' }),
    );

    expect(states).toEqual(['40P01']);
    expect(completed.status).toBe(200);
    expect(completions).toBe(1);
    expect(factsSpy).toHaveBeenCalledTimes(2);
    expect(opened.status).toBe(409);
    expect(h.codeOf(opened)).toBe('RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE');
    expect((opened.body as { error?: { details?: { reason?: string } } }).error?.details?.reason).toBe('NOT_OPEN');

    const returns = await h.ctx.sql.query(`SELECT id FROM return_requests WHERE assignment_id = $1`, [assignmentId]);
    expect(returns.rows).toEqual([]);
    const jobs = await h.ctx.sql.query(
      `SELECT id, status FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE'`,
      [assignmentId],
    );
    expect(jobs.rows).toEqual([{ id: taskId, status: 'COMPLETED' }]);
    expect((await h.assignmentRow(assignmentId)).valid_until).toBe(h.today());
    const audit = await h.ctx.sql.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM audit_events WHERE resource_id = $1 AND action = 'PROVISIONING_TASK.REVOCATION_COMPLETED'`,
      [taskId],
    );
    expect(audit.rows).toEqual([{ total: 1 }]);
  }, 35000);
});
