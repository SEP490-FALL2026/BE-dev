import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { DbTx } from '../../src/infrastructure/database/transaction-runner';
import { LicensingApi } from '../../src/modules/licensing/public/licensing.api';
import {
  GrantRequestGateHook,
  type GrantRequestGate,
} from '../../src/modules/licensing/public/licensing.extension-points';
import type {
  GrantOutcome,
  GrantRequestAnswer,
  ProvisioningFailureKind,
} from '../../src/modules/licensing/public/licensing.types';
import type { ApiAccount } from './api-accounts';
import { buildActivatedAccount } from './builders/account.builder';
import { createDepartment, enterEmployee } from './builders/organization.builder';
import { StandInGrantRequestGateHook } from './grant-gate-stand-in';
import { SeatHarness } from './seat-baseline-harness';

/** What the module of requests will answer, as the test decides: the request by id, and what it may be granted for. */
export class FakeGrantGate implements GrantRequestGate {
  private readonly answers = new Map<string, GrantRequestAnswer>();

  /** The department a request is of unless the test names one: the department of the seeded installation (set when the harness starts). */
  defaultDepartmentId = '';

  /** The requests that share one lock, as the persons of one request for a group do: the lock the real gate takes on the request row. */
  private readonly lockKeys = new Map<string, string>();

  /** Makes these requests one request for the locks: whoever touches one of them waits for whoever holds the lock of any of them. */
  shareLock(key: string, ...requestIds: string[]): void {
    for (const requestId of requestIds) this.lockKeys.set(requestId, key);
  }

  private async lock(tx: DbTx, requestId: string): Promise<void> {
    const key = this.lockKeys.get(requestId);
    if (key !== undefined) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  check(requestId: string): Promise<GrantRequestAnswer> {
    return Promise.resolve(this.answers.get(requestId) ?? { status: 'NOT_FOUND' });
  }

  /** What licensing told this gate about how a request ended, in order. */
  readonly outcomes: { requestId: string; outcome: GrantOutcome }[] = [];

  async claimForGrant(tx: DbTx, requestId: string): Promise<GrantRequestAnswer> {
    await this.lock(tx, requestId);

    return this.check(requestId);
  }

  isWithdrawing(): Promise<boolean> {
    return Promise.resolve(false);
  }

  reportExtended(): Promise<void> {
    return Promise.resolve();
  }

  reportExtensionFailed(): Promise<void> {
    return Promise.resolve();
  }

  reportRightReplaced(): Promise<void> {
    return Promise.resolve();
  }

  reportCancelled(): Promise<boolean> {
    return Promise.resolve(false);
  }

  async reportOutcome(tx: DbTx, requestId: string, outcome: GrantOutcome): Promise<void> {
    await this.lock(tx, requestId);
    this.outcomes.push({ requestId, outcome });
  }

  checkSeatPurchaseItems(
    _tx: DbTx,
    items: readonly { requestId: string; beneficiaryEmployeeId: string }[],
    expectedPlanId: string,
  ): Promise<Set<string>> {
    const valid = new Set<string>();
    for (const item of items) {
      const answer = this.answers.get(item.requestId);
      if (
        answer?.status === 'GRANTABLE' &&
        answer.planId === expectedPlanId &&
        answer.employeeId === item.beneficiaryEmployeeId
      ) {
        valid.add(`${item.requestId}:${item.beneficiaryEmployeeId}`);
      }
    }

    return Promise.resolve(valid);
  }

  reservedForRequestLots(): Promise<Map<string, { beneficiaries: number; chargedExcess: number }>> {
    return Promise.resolve(new Map<string, { beneficiaries: number; chargedExcess: number }>());
  }

  hasLotCharges(): Promise<boolean> {
    return Promise.resolve(false);
  }

  /** A request that is approved enough and not ended, for this person and plan, of this department (the seed one by default). */
  grantable(
    employeeId: string,
    planId: string,
    departmentId: string = this.defaultDepartmentId,
    requestId?: string,
  ): string {
    return this.answer(
      {
        status: 'GRANTABLE',
        seat: 'PERSONAL',
        employeeId,
        planId,
        departmentId,
        expectedEndDate: null,
        termMonths: 6,
        termBound: true,
      },
      requestId,
    );
  }

  answer(answer: GrantRequestAnswer, id: string = randomUUID()): string {
    this.answers.set(id, answer);

    return id;
  }
}

export interface TaskWire {
  id: string;
  kind: string;
  channel: string;
  status: string;
  requestId: string;
  assignmentId: string;
  beneficiary: { employeeId: string; employeeCode: string; fullName: string } | null;
  plan: { planId: string; planName: string; provisioningType: string; preRevocationNote?: string | null } | null;
  subscriptionId: string | null;
  accountIdentifier: string;
  steps: { code: string; accountIdentifier?: string; adminIdentity?: string }[];
  doneWhen: string | null;
  defaultResponsibleEmployeeId: string | null;
  inGeneralQueue?: boolean;
  awaitingItAdmin?: boolean;
  actingItAdmins?: { id: string; fullName: string; bySubstitute: boolean }[];
  createdAt: string;
  claimedBy: string | null;
  claimedAt: string | null;
  completedBy: string | null;
  completedAt: string | null;
  evidence: string | null;
  failedBy: string | null;
  failedAt: string | null;
  failureReason: string | null;
  failureKind: string | null;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string | null;
  lastError: string | null;
  availableDecisions: string[];
  handedOffBy: string | null;
  handedOffAt: string | null;
  handOffEvidence: string | null;
  closedBy: string | null;
  closedAt: string | null;
  closeReason: string | null;
  elapsedSeconds: number;
}

/** The seat harness with a gate for requests that the test controls, and the people and departments a queue needs. */
export class ProvisioningHarness extends SeatHarness {
  readonly gate = new FakeGrantGate();

  override async start(options: Parameters<SeatHarness['start']>[0] = {}): Promise<void> {
    await super.start({
      ...options,
      providerOverrides: [
        { token: GrantRequestGateHook, useValue: new StandInGrantRequestGateHook(this.gate) },
        ...(options.providerOverrides ?? []),
      ],
    });
    this.gate.defaultDepartmentId = this.seed.departmentId;
  }

  /** Today in the calendar of the organization (the seeded one is Asia/Ho_Chi_Minh). */
  today = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

  /** A job title is free text on the person (`QĐ-87e`): there is nothing to create, so the name is the title. */
  jobTitle(name: string): Promise<string> {
    return Promise.resolve(name);
  }

  /**
   * A department the Super Admin creates (with no Cost Center) and the Cost Center Finance creates for it (`QĐ-87d(1)`), both
   * through the services (T2.2: no HTTP).
   */
  async department(code: string, itAdminEmployeeId?: string): Promise<{ id: string; code: string }> {
    const department = await createDepartment(this.ctx, this.admin, {
      code,
      name: `Department ${code}`,
      ...(itAdminEmployeeId ? { itAdminEmployeeId } : {}),
    });
    await this.costCenterFor(department.id);

    return department;
  }

  /** A person of the company in this department, with the work email `code@acme.vn`, entered by the Super Admin (T2.2: no HTTP). */
  async member(departmentCode: string, code: string, jobTitle: string): Promise<string> {
    return (
      await enterEmployee(this.ctx, this.admin, {
        employeeCode: code,
        fullName: `Person ${code}`,
        workEmail: `${code.toLowerCase()}@acme.vn`,
        employmentType: 'STAFF',
        hireDate: this.today() < '2026-10-01' ? this.today() : '2026-10-01',
        departmentCode,
        jobTitle,
      })
    ).id;
  }

  /** An activated account of the employee holding `roles`, signed in (T2.2: built, not invited through HTTP). */
  account(code: string, employeeId: string, role = 'EMPLOYEE'): Promise<ApiAccount> {
    return buildActivatedAccount(this.ctx, this.seed, {
      code,
      email: `${code.toLowerCase()}@acme.vn`,
      role,
      employeeId,
    });
  }

  grant = (body: object, account: ApiAccount = this.it1) =>
    request(this.server()).post('/api/v1/provisioning-tasks').set(this.as(account)).send(body);
  claim = (id: string, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/claim`).set(this.as(account));
  complete = (id: string, body: object, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/complete`).set(this.as(account)).send(body);
  fail = (id: string, body: object, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/report-failure`).set(this.as(account)).send(body);
  getTask = (id: string, account: ApiAccount = this.it1) =>
    request(this.server()).get(`/api/v1/provisioning-tasks/${id}`).set(this.as(account));
  list = (query: Record<string, string | number> = {}, account: ApiAccount = this.it1) =>
    request(this.server()).get('/api/v1/provisioning-tasks').query(query).set(this.as(account));

  /**
   * Grants and returns the task; the request is made grantable for `employeeId` and the plan of the subscription, as a request of
   * `departmentId` (the seed department unless named: the seat goes only on a subscription of the department of the request).
   */
  async granted(
    employeeId: string,
    planId: string,
    extra: {
      subscriptionId?: string;
      accountIdentifier?: string;
      account?: ApiAccount;
      departmentId?: string;
      purchase?: object;
      /** The request is one of the module of requests that exists (see `realGrantable`), as a grant with a purchase needs. */
      real?: boolean;
    } = {},
  ): Promise<TaskWire> {
    const { account, departmentId, real, ...body } = extra;
    const requestId = real
      ? await this.realGrantable(employeeId, planId, departmentId)
      : this.gate.grantable(employeeId, planId, departmentId);
    const response = await this.grant({ requestId, ...body }, account);
    if (response.status !== 201) throw new Error(`grant: ${response.status} ${JSON.stringify(response.body)}`);

    return this.dataOf<{ task: TaskWire }>(response).task;
  }

  private requesters = 0;
  private freeSoftwarePlan: string | null = null;

  /**
   * The id of a request of the module of requests that exists: it is made through its route by a new person of the seed department, for free
   * internal software. A seat bought for a request keeps the id of the request in the ledger (`seat_changes.request_id` is a key to
   * `access_requests`), which an answer of `gate` alone never makes. The answers of `gate` are what the grant reads of the request.
   */
  async realRequestId(): Promise<string> {
    this.requesters += 1;
    const code = `E-RQ-${this.requesters}`;
    const requester = await this.account(code, await this.person(code));
    this.freeSoftwarePlan ??= await this.plan('K5');
    const response = await request(this.server())
      .post('/api/v1/access-requests')
      .set(this.as(requester))
      .send({ planId: this.freeSoftwarePlan, businessReason: 'Gives the ledger of seats a request to name' });
    if (response.status !== 201) throw new Error(`request: ${response.status} ${JSON.stringify(response.body)}`);

    return this.dataOf<{ request: { id: string } }>(response).request.id;
  }

  /** As `gate.grantable`, with the id of a request that exists (`realRequestId`): for a grant with a purchase. */
  async realGrantable(
    employeeId: string,
    planId: string,
    departmentId: string = this.gate.defaultDepartmentId,
  ): Promise<string> {
    return this.gate.grantable(employeeId, planId, departmentId, await this.realRequestId());
  }

  /** The plan a subscription belongs to. */
  async planOf(subscriptionId: string): Promise<string> {
    const { rows } = await this.ctx.sql.query<{ plan_id: string }>(`SELECT plan_id FROM subscriptions WHERE id = $1`, [
      subscriptionId,
    ]);

    return rows[0].plan_id;
  }

  /** The seats bought of a subscription as the IT Admin reads them today: the ledger (`seat_changes`), not `subscriptions.purchased_quantity` (`QĐ-115f`). */
  async seatsBought(subscriptionId: string): Promise<number | null> {
    return this.dataOf<{ purchased: number | null }>(
      await request(this.server())
        .get(`/api/v1/subscriptions/${subscriptionId}/seat-usage`)
        .set(this.as(this.it1))
        .expect(200),
    ).purchased;
  }

  /**
   * A second workspace of the vendor of the plan, with two admins, so a second live subscription of the same plan can be held there
   * (`QĐ-116ag`: one live subscription of a plan per workspace). The id is named as `workspaceId` in the body of `declareSubscription`.
   */
  async secondWorkspaceFor(planId: string): Promise<string> {
    const { rows } = await this.ctx.sql.query<{ vendor_id: string }>(
      `SELECT a.vendor_id FROM plans p JOIN applications a ON a.id = p.application_id WHERE p.id = $1`,
      [planId],
    );
    const created = await request(this.server())
      .post('/api/v1/workspaces')
      .set(this.as(this.it1))
      .send({ vendorId: rows[0].vendor_id, name: this.unique('AltWorkspace') })
      .expect(201);
    const workspace = this.dataOf<{ id: string; updatedAt: string }>(created);
    const tag = this.unique('wsadm').replace(/\s+/g, '').toLowerCase();
    const second = await buildActivatedAccount(this.ctx, this.seed, {
      code: tag.toUpperCase(),
      email: `${tag}@acme.vn`,
      role: 'IT_ADMIN',
    });
    await request(this.server())
      .put(`/api/v1/workspaces/${workspace.id}/admins`)
      .set(this.as(this.it1))
      .send({
        admins: [
          { employeeId: this.it1.employeeId, role: 'OWNER' },
          { employeeId: second.employeeId, role: 'ADMIN' },
        ],
        primaryOwnerEmployeeId: this.it1.employeeId,
        expectedUpdatedAt: workspace.updatedAt,
      })
      .expect(200);

    return workspace.id;
  }

  /** Free seats of a subscription today. */
  async freeSeats(subscriptionId: string): Promise<number | null> {
    return this.dataOf<{ free: number | null }>(
      await request(this.server())
        .get(`/api/v1/subscriptions/${subscriptionId}/seat-usage`)
        .set(this.as(this.it1))
        .expect(200),
    ).free;
  }

  auditEvents = async (resourceType: string, resourceId: string) =>
    (
      await this.ctx.sql.query<{
        action: string;
        actor_app_user_id: string | null;
        before: Record<string, unknown> | null;
        after: Record<string, unknown> | null;
      }>(
        `SELECT action, actor_app_user_id, before, after FROM audit_events
          WHERE resource_type = $1 AND resource_id = $2 ORDER BY occurred_at, id`,
        [resourceType, resourceId],
      )
    ).rows;

  retry = (id: string, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/retry`).set(this.as(account));
  handOff = (id: string, body: object, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/hand-off`).set(this.as(account)).send(body);
  cancelTask = (id: string, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/cancel`).set(this.as(account));
  closeFailed = (id: string, body: object, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/close-failed`).set(this.as(account)).send(body);

  /** What the connector will call when a try fails (`US-07-03` does not exist yet): the facade of the module. */
  recordFailure = (taskId: string, kind: ProvisioningFailureKind, detail = `error of ${kind}`, now?: Date) =>
    this.ctx.app.get(LicensingApi).recordProvisioningFailure({ taskId, kind, detail, ...(now ? { now } : {}) });

  /**
   * Gives the task back to the queue with nobody on it, as the product does. The grant takes the work for the IT Admin who presses it, so a task
   * that nobody has worked is one that failed and was tried again: the retry returns it to the queue with the tries counted from zero.
   */
  async unclaimed(taskId: string, account: ApiAccount = this.it1): Promise<TaskWire> {
    await this.fail(taskId, { reason: 'Put back in the queue' }, account).expect(200);

    return this.dataOf<{ task: TaskWire }>(await this.retry(taskId, account).expect(200)).task;
  }

  /** A task of the connector: no connector exists, so a task by hand (back in the queue, as no person works a task of the connector) is moved to that channel the way G7 will make it. */
  async makeConnector(taskId: string, account: ApiAccount = this.it1): Promise<void> {
    await this.unclaimed(taskId, account);
    await this.ctx.sql.query(`UPDATE provisioning_tasks SET channel = 'CONNECTOR' WHERE id = $1`, [taskId]);
  }

  /** The Super Admin sets an operating parameter. */
  setParameter = (key: string, value: number) =>
    request(this.server())
      .put(`/api/v1/operating-parameters/${key}`)
      .set({ Authorization: `Bearer ${this.admin}` })
      .send({ value, reason: 'test change' });
}
