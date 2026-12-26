import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner, TransientDatabaseError } from '../../../src/infrastructure/database/transaction-runner';
import { ProvisioningTaskFrame } from '../../../src/modules/licensing/provisioning/provisioning-task-frame.service';
import { ProvisioningTaskRepo } from '../../../src/modules/licensing/provisioning/provisioning-task.repo';
import { waitForLockWaiters } from '../../support/lock-wait';
import { OffboardingHarness } from '../../support/offboarding-harness';
import type { Department } from '../../support/request-harness';

const h = new OffboardingHarness();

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

describe('opening vs completing a revocation when a task appears between the two probes', () => {
  let department: Department;
  let destination: Department;
  let subscriptionId: string;
  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-D6-LOCK-1');
    destination = await h.departmentWithUnit('P-D6-LOCK-2');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(destination, { employeeId: h.it1.employeeId, account: h.it1 });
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
});
