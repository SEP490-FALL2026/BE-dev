import { insertProvisioningEvidenceFor } from '../../support/evidence-file';
import request from 'supertest';
import { ProvisioningDecisionService } from '../../../src/modules/licensing/provisioning/tasks/provisioning-decision.service';
import { ProvisioningGrantService } from '../../../src/modules/licensing/provisioning/tasks/provisioning-grant.service';
import { ProvisioningItAdminRequiredError } from '../../../src/modules/licensing/provisioning/provisioning.errors';
import { ProvisioningService } from '../../../src/modules/licensing/provisioning/tasks/provisioning-tasks.service';
import type { AuthenticatedPrincipal } from '../../../src/infrastructure/security/tokens/access-token-verifier.port';
import type { ApiAccount } from '../../support/api-accounts';
import { putInCharge } from '../../support/department-in-charge';
import { k1Checklist } from '../../support/k1-checklist';
import { ProvisioningHarness } from '../../support/provisioning-harness';

const h = new ProvisioningHarness();

/**
 * F20 as `BR-MF1-09` / `QĐ-103d` changed it (the seats of a plan are one pool for every department: a request is granted on any subscription of
 * its plan whoever owns it, and the seat carries the department of the person it is for; rewritten from the old rule that refused another
 * department's subscription with 422, the cases are kept), F13 (the IT Admin role is judged
 * by the policy of the work and not only by the guard of its route) and F24 (`SoD-5`: the IT Admin who serves themselves is counted in
 * the transaction of the act, marked in the audit event and told to the Super Admin), on real PostgreSQL.
 */
describe('the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL)', () => {
  let own: { subscriptionId: string; planId: string };
  let other: { id: string; code: string };
  let foreignSubscription: { subscriptionId: string; planId: string };

  const subscriptionOf = async () => {
    const subscriptionId = await h.subscription(5, 'K2');

    return { subscriptionId, planId: await h.planOf(subscriptionId) };
  };
  const seatOf = async (assignmentId: string) =>
    (
      await h.ctx.sql.query<{ owning_department_id: string | null; subscription_id: string | null }>(
        `SELECT owning_department_id, subscription_id FROM license_assignments WHERE id = $1`,
        [assignmentId],
      )
    ).rows[0];
  const counts = async () => ({
    assignments: await h.count('license_assignments'),
    tasks: await h.count('provisioning_tasks'),
  });
  const principalOf = (employeeId: string, roles: string[]): AuthenticatedPrincipal => ({
    subject: 'test',
    appUserId: '00000000-0000-4000-8000-000000000001',
    sessionId: 'test',
    employeeId,
    directRoles: roles,
    roles,
  });
  const notices = async (taskId: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; params: Record<string, string> }>(
        `SELECT recipient_employee_id, params FROM in_app_notifications WHERE code = 'IT_ADMIN_SELF_EXECUTED' AND subject_id = $1`,
        [taskId],
      )
    ).rows;

  beforeAll(async () => {
    await h.start();
    other = await h.department('P-OTH');
    own = await subscriptionOf();
    foreignSubscription = await subscriptionOf();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  describe('the grant target of a request (F20, rewritten for the shared pool)', () => {
    it('grants a subscription owned by another department than the one of the request: 201, the seat carries the department of the person', async () => {
      const person = await h.person('E-DR1');
      const requestId = h.gate.grantable(person, foreignSubscription.planId);

      const created = await h.grant({ requestId, subscriptionId: foreignSubscription.subscriptionId }).expect(201);

      const assignmentId = h.dataOf<{ task: { assignmentId: string } }>(created).task.assignmentId;
      // The subscription is `other`'s, the person is of the seeded department: the seat is the person's department's, not the owner's.
      expect(await seatOf(assignmentId)).toEqual({
        owning_department_id: h.seed.departmentId,
        subscription_id: foreignSubscription.subscriptionId,
      });
    });

    it('grants the subscription of the department of the request, and the seat carries the department of the person', async () => {
      const person = await h.person('E-DR2');
      const task = await h.granted(person, own.planId, { subscriptionId: own.subscriptionId });

      expect(await seatOf(task.assignmentId)).toEqual({
        owning_department_id: h.seed.departmentId,
        subscription_id: own.subscriptionId,
      });
    });

    it('grants a request of another department on a subscription of the seeded one: the seat is counted on that subscription (one pool for all departments)', async () => {
      const person = await h.person('E-DR3');
      const ownFree = await h.freeSeats(own.subscriptionId);

      const task = await h.granted(person, own.planId, { subscriptionId: own.subscriptionId, departmentId: other.id });

      expect(await seatOf(task.assignmentId)).toEqual({
        owning_department_id: other.id,
        subscription_id: own.subscriptionId,
      });
      expect(await h.freeSeats(own.subscriptionId)).toBe((ownFree ?? 0) - 1);
    });
  });

  describe('the role of whoever works the queue (F13)', () => {
    it('refuses, in the services and not only at the guard of the routes, a person who is not an IT Admin: nothing changes', async () => {
      const person = await h.person('E-DR4');
      const task = await h.granted(person, own.planId, { subscriptionId: own.subscriptionId });
      const outsider = principalOf(person, ['FINANCE']);
      const decisions = h.ctx.app.get(ProvisioningDecisionService, { strict: false });
      const queue = h.ctx.app.get(ProvisioningService, { strict: false });
      const grants = h.ctx.app.get(ProvisioningGrantService, { strict: false });
      const before = await counts();

      const attempts = [
        () => queue.claim(outsider, task.id),
        () => queue.complete(outsider, task.id, { expected: 'seat-completion', evidence: 'x' }),
        () => queue.reportFailure(outsider, task.id, { reason: 'x' }),
        () => decisions.retry(outsider, task.id),
        () => decisions.handOff(outsider, task.id),
        () => decisions.closeFailed(outsider, task.id, { reason: 'x' }),
        () => decisions.cancel(outsider, task.id),
        () =>
          grants.grant(outsider, {
            requestId: h.gate.grantable(person, own.planId),
            subscriptionId: own.subscriptionId,
          }),
      ];
      for (const attempt of attempts) await expect(attempt()).rejects.toBeInstanceOf(ProvisioningItAdminRequiredError);

      expect(await counts()).toEqual(before);
      expect((await h.getTask(task.id).expect(200)).body).toMatchObject({ data: { task: { status: 'IN_PROGRESS' } } });
    });
  });

  describe('the evidence of the work by hand, for every kind of grant (F08, T-8)', () => {
    const taskStatus = async (id: string): Promise<string> =>
      (await h.ctx.sql.query<{ status: string }>(`SELECT status FROM provisioning_tasks WHERE id = $1`, [id])).rows[0]
        .status;
    /** A grant task of a K4 purchase, which the queue does not grant yet (the key vault and the devices come later): written as the database allows. */
    /** BR-MF1-09: a K4 grant names a free key of the store of its subscription; the key `keyTask` imported for its task. */
    let k4Key = '';
    const keyTask = async (): Promise<string> => {
      const subscriptionId = await h.subscription(5, 'K4');
      await request(h.server())
        .post('/api/v1/license-keys/imports')
        .set(h.as(h.it1))
        .send({ subscriptionId, keys: [`EV-K4-${subscriptionId.slice(0, 8)}-ABCDE-12345`] })
        .expect(201);
      k4Key = (
        await h.ctx.sql.query<{ id: string }>(`SELECT id FROM license_keys WHERE subscription_id = $1`, [
          subscriptionId,
        ])
      ).rows[0].id;
      const employeeId = await h.person(`E-K4-${subscriptionId.slice(0, 6)}`);
      const assignmentId = (
        await h.ctx.sql.query<{ id: string }>(
          `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
             normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id)
           SELECT gen_random_uuid(), s.organization_id, 'PERSONAL', 'REQUEST', s.plan_id, s.id, $2, 'k4@acme.vn', 'k4@acme.vn',
                  '2026-10-01', 'ACTUAL', gen_random_uuid()
             FROM subscriptions s WHERE s.id = $1 RETURNING id`,
          [subscriptionId, employeeId],
        )
      ).rows[0].id;

      return (
        await h.ctx.sql.query<{ id: string }>(
          `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, request_id, max_attempts, created_by_app_user_id)
           SELECT gen_random_uuid(), organization_id, id, 'GRANT', 'MANUAL', gen_random_uuid(), 4, gen_random_uuid()
             FROM license_assignments WHERE id = $1 RETURNING id`,
          [assignmentId],
        )
      ).rows[0].id;
    };
    const grantOfKind = async (kind: 'K1' | 'K2' | 'K5'): Promise<string> => {
      const person = await h.person(`E-EV-${kind}`);
      if (kind === 'K5') return (await h.granted(person, await h.plan('K5'))).id;
      const subscriptionId = await h.subscription(5, kind);

      return (await h.granted(person, await h.planOf(subscriptionId), { subscriptionId })).id;
    };

    it.each([['K1'], ['K2'], ['K5'], ['K4']] as const)(
      '%s: completing with no evidence, or with blank evidence, is refused 422 and the task stays in progress',
      async (kind) => {
        const id = kind === 'K4' ? await keyTask() : await grantOfKind(kind);
        await h.claim(id).expect(200);

        const route = {
          K1: 'personal-completion',
          K2: 'seat-completion',
          K4: 'key-completion',
          K5: 'internal-completion',
        } as const;
        const fields = {
          ...(kind === 'K4' ? { licenseKeyId: k4Key } : {}),
          ...(kind === 'K1' ? { k1Checklist: k1Checklist('GRANT') } : {}),
        };
        for (const body of [{}, { evidence: '   ' }]) {
          const response = await h
            .complete(id, { ...fields, ...body, evidenceDocumentIds: [] }, h.it1, route[kind])
            .expect(422);
          expect(h.codeOf(response)).toBe('EVIDENCE_FILE_REQUIRED');
        }
        expect(await taskStatus(id)).toBe('IN_PROGRESS');

        await h.complete(id, { ...fields, evidence: `completed ${kind}` }, h.it1, route[kind]).expect(200);
        expect(await taskStatus(id)).toBe('COMPLETED');
      },
    );
  });

  describe('SoD-5: the IT Admin who serves themselves (F24)', () => {
    let selfEmployee: string;
    let selfAccount: ApiAccount;

    beforeAll(async () => {
      selfEmployee = await h.person('E-SELF');
      selfAccount = await h.account('E-SELF', selfEmployee, 'IT_ADMIN');
    });

    it('QĐ-118d, QĐ-118h: an IT Admin who is not in charge of the department of the person does not serve themselves: 403 NOT_IN_CHARGE, nothing is marked or told', async () => {
      const task = await h.granted(selfEmployee, own.planId, { subscriptionId: own.subscriptionId });

      const refused = await h.claim(task.id, selfAccount).expect(403);

      expect(h.codeOf(refused)).toBe('PROVISIONING.NOT_IN_CHARGE');
      expect(await notices(task.id)).toEqual([]);
    });

    it('QĐ-118h: the IT Admin in charge of the department of the person serves themselves, the audit event is marked and the Super Admin is told once', async () => {
      const task = await h.granted(selfEmployee, foreignSubscription.planId, {
        subscriptionId: foreignSubscription.subscriptionId,
        departmentId: other.id,
      });
      // The department of the person is now answered for by the IT Admin who is that person.
      await putInCharge(h, h.seed.departmentId, selfEmployee);
      try {
        // The grant of the other IT Admin is the first claim; the one that serves themselves takes it over.
        await h.claim(task.id, selfAccount).expect(200);
        const claimed = (await h.auditEvents('ProvisioningTask', task.id)).find(
          (event) => event.action === 'PROVISIONING_TASK.CLAIMED' && event.actor_app_user_id === selfAccount.appUserId,
        );
        expect(claimed?.after).toMatchObject({ selfExecuted: true });
        await h
          .complete(
            task.id,
            {
              evidence: 'đã làm cho chính mình',
              evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, selfAccount)],
            },
            selfAccount,
          )
          .expect(200);
      } finally {
        await putInCharge(h, h.seed.departmentId);
      }
      const told = await notices(task.id);
      expect(told).toHaveLength(1);
      expect(told[0].params).toEqual({
        taskId: task.id,
        employeeId: selfEmployee,
        taskKind: 'GRANT',
        planId: foreignSubscription.planId,
      });
      expect(told[0].recipient_employee_id).toBe(h.seed.superAdmin.employeeId);
    });
  });
});
