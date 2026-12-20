import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { RoleRightEndService } from '../../../src/modules/licensing/role-right/role-right-end.service';
import type { ApiAccount } from '../../support/api-accounts';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { waitForLockShape } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { ProvisioningHarness } from '../../support/provisioning-harness';

describe('role-right transaction ordering (integration, PostgreSQL)', () => {
  const h = new ProvisioningHarness();
  const testKey = 601981;
  let approver: ApiAccount;

  const newPeriod = () => h.subscription(1, 'K2', { startDate: '2026-12-01', endDate: '2027-01-01' });
  const lineIdOf = async (period: string): Promise<string> =>
    (
      await h.ctx.sql.query<{ id: string }>(
        'SELECT id FROM subscription_lines WHERE subscription_id = $1 AND closed_on IS NULL',
        [period],
      )
    ).rows[0].id;
  const grantBody = async (subscriptionLineId: string, accountIdentifier = `${randomUUID()}@acme.vn`) => ({
    beneficiaryEmployeeId: approver.employeeId,
    source: { kind: 'SUBSCRIPTION_LINE', subscriptionLineId },
    accountIdentifier,
    evidenceDocumentIds: [
      await insertPendingEvidence(h.ctx.sql, {
        organizationId: h.seed.organizationId,
        appUserId: h.it1.appUserId,
        purpose: 'ROLE_RIGHT_EVIDENCE',
      }),
    ],
  });
  const send = (body: Awaited<ReturnType<typeof grantBody>>) =>
    request(h.server()).post('/api/v1/role-rights').set(h.as(h.it1)).send(body);

  type PairInput = {
    lock: (holder: Client) => Promise<unknown>;
    first: () => request.Test;
    second: () => request.Test;
    chain?: boolean;
    advisory?: number;
  };

  async function queuePair(input: PairInput): Promise<request.Response[]> {
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    const responses: Promise<request.Response>[] = [];
    let settled: PromiseSettledResult<request.Response>[] = [];
    try {
      const holderPid = (await holder.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const observerPid = (await h.ctx.sql.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const excluded = [holderPid, observerPid];
      const key = input.advisory ?? null;
      await holder.query('BEGIN');
      await input.lock(holder);
      const deadline = Date.now() + 2500;
      responses.push(input.first().then((answer) => answer));
      const first = await waitForLockShape(
        h.ctx.sql,
        excluded,
        key,
        (wait) => wait.blockedBy.includes(holderPid) && (key === null || wait.waitsTestAdvisory),
        deadline,
        'first request',
      );
      responses.push(input.second().then((answer) => answer));
      await waitForLockShape(
        h.ctx.sql,
        [...excluded, first.pid],
        key,
        (wait) => wait.blockedBy.includes(first.pid) || (!input.chain && wait.blockedBy.includes(holderPid)),
        deadline,
        'second request',
      );
    } finally {
      try {
        await holder.query('ROLLBACK');
      } finally {
        await holder.end();
        settled = await Promise.allSettled(responses);
      }
    }
    return settled.map((result) => {
      if (result.status === 'rejected') throw result.reason;

      return result.value;
    });
  }

  beforeAll(async () => {
    await h.start({ env: { DB_LOCK_TIMEOUT_MS: '3000' } });
    pretendBusinessToday(h.ctx.app, '2026-12-20');
    approver = await h.account('RACE-APPROVER', await h.person('RACE-APPROVER'), 'SPENDING_APPROVER');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-13 serializes two rights of the same plan across subscriptions', async () => {
    const first = await newPeriod();
    const planId = await h.planOf(first);
    const second = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId,
      workspaceId: await h.secondWorkspaceFor(planId),
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      purchasedQuantity: 1,
      startDate: '2026-12-01',
      endDate: '2027-01-01',
      unitPrice: { amount: '1000000', currency: 'VND' },
    });
    const firstGrant = await grantBody(await lineIdOf(first));
    const secondGrant = await grantBody(await lineIdOf(second));
    await h.ctx.sql.query(`
      CREATE FUNCTION test_role_right_insert_lock() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.role_right THEN PERFORM pg_advisory_xact_lock(${testKey}::bigint); END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER test_role_right_insert_lock BEFORE INSERT ON license_assignments
        FOR EACH ROW EXECUTE FUNCTION test_role_right_insert_lock();`);
    try {
      const [one, two] = await queuePair({
        lock: (holder) => holder.query('SELECT pg_advisory_xact_lock($1::bigint)', [testKey]),
        first: () => send(firstGrant),
        second: () => send(secondGrant),
        advisory: testKey,
      });
      const { rowCount } = await h.ctx.sql.query(
        'SELECT id FROM license_assignments WHERE plan_id = $1 AND employee_id = $2',
        [planId, approver.employeeId],
      );
      expect(rowCount).toBe(1);
      expect([one.status, two.status]).toEqual([201, 409]);
      expect(h.codeOf(two)).toBe('ROLE_RIGHT.ALREADY_HELD');
    } finally {
      await h.ctx.sql.query('DROP TRIGGER test_role_right_insert_lock ON license_assignments');
      await h.ctx.sql.query('DROP FUNCTION test_role_right_insert_lock()');
    }
  });

  it.each([true, false])(
    'VD-14 serializes role-right and request grants (role-right first: %s)',
    async (rightFirst) => {
      const subscriptionId = await newPeriod();
      const lineId = await lineIdOf(subscriptionId);
      const right = await grantBody(lineId);
      const requestId = h.gate.grantable(h.employee.employeeId, await h.planOf(subscriptionId));
      const giveRight = () => send(right);
      const giveRequest = () => h.grant({ requestId, subscriptionId });
      const [one, two] = await queuePair({
        lock: (holder) => holder.query('SELECT id FROM subscription_lines WHERE id = $1 FOR UPDATE', [lineId]),
        first: rightFirst ? giveRight : giveRequest,
        second: rightFirst ? giveRequest : giveRight,
        chain: true,
      });
      expect([one.status, two.status]).toEqual([201, 409]);
      expect(h.codeOf(two)).toBe(rightFirst ? 'LICENSE_ASSIGNMENT.SEAT_CAPACITY' : 'ROLE_RIGHT.NO_FREE_SEAT');
      const {
        rows: [capacity],
      } = await h.ctx.sql.query<{ free: number }>(
        `SELECT s.purchased_quantity - count(a.id)::int AS free
         FROM subscriptions s LEFT JOIN license_assignments a ON a.subscription_id = s.id
        WHERE s.id = $1 GROUP BY s.id`,
        [subscriptionId],
      );
      expect(capacity.free).toBe(0);
    },
  );

  it.each([true, false])(
    'VD-15 serializes a grant and a work email change (role-right first: %s)',
    async (rightFirst) => {
      const body = await grantBody(await lineIdOf(await newPeriod()));
      const grant = () => send(body);
      const email = () =>
        request(h.server())
          .patch(`/api/v1/employees/${approver.employeeId}`)
          .set('Authorization', `Bearer ${h.admin}`)
          .send({ workEmail: `approver-${randomUUID()}@acme.vn` });
      const [one, two] = await queuePair({
        lock: (holder) => holder.query('SELECT id FROM employees WHERE id = $1 FOR UPDATE', [approver.employeeId]),
        first: rightFirst ? grant : email,
        second: rightFirst ? email : grant,
      });
      expect([one.status, two.status]).toEqual(rightFirst ? [201, 200] : [200, 201]);
    },
  );

  it.each([false, true])(
    'VD-16 serializes a grant and spending-approver role removal (grant first: %s)',
    async (grantFirst) => {
      const subscriptionId = await newPeriod();
      const body = await grantBody(await lineIdOf(subscriptionId));
      const grant = () => send(body);
      const changeRole = (role: 'EMPLOYEE' | 'SPENDING_APPROVER') =>
        request(h.server())
          .put(`/api/v1/app-users/${approver.appUserId}/role`)
          .set('Authorization', `Bearer ${h.admin}`)
          .send({ role });
      const remove = () => changeRole('EMPLOYEE');

      await changeRole('SPENDING_APPROVER').expect(200);
      try {
        const [first, second] = await queuePair({
          lock: (holder) => holder.query('SELECT id FROM employees WHERE id = $1 FOR UPDATE', [approver.employeeId]),
          first: grantFirst ? grant : remove,
          second: grantFirst ? remove : grant,
        });
        const [grantAnswer, roleAnswer] = grantFirst ? [first, second] : [second, first];
        expect(roleAnswer.status).toBe(200);
        const { rows } = await h.ctx.sql.query<{ id: string }>(
          'SELECT id FROM license_assignments WHERE subscription_id = $1 AND role_right',
          [subscriptionId],
        );
        if (!grantFirst) {
          expect(grantAnswer.status).toBe(422);
          expect(h.codeOf(grantAnswer)).toBe('ROLE_RIGHT.NOT_SPENDING_APPROVER');
          expect(rows).toEqual([]);
          return;
        }

        expect(grantAnswer.status).toBe(201);
        expect(rows).toHaveLength(1);
        await h.ctx.app.get(RoleRightEndService).sweep(new Date('2026-12-20T05:00:00Z'));
        const { rowCount } = await h.ctx.sql.query(
          `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' AND revocation_source = 'ROLE_ENDED'`,
          [rows[0].id],
        );
        expect(rowCount).toBe(1);
      } finally {
        await changeRole('SPENDING_APPROVER').expect(200);
      }
    },
  );
});
