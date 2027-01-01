import { grantCompletionPath } from './provisioning-completion';
import request from 'supertest';
import { ProvisioningFailureService } from '../../src/modules/licensing/provisioning/provisioning-failure.service';
import { GrantRequestGateHook } from '../../src/modules/licensing/public/licensing.extension-points';
import type { ProvisioningFailureKind } from '../../src/modules/licensing/public/licensing.types';
import type { ApiAccount } from './api-accounts';
import { buildActivatedAccount } from './builders/account.builder';
import { createDepartment, enterEmployee } from './builders/organization.builder';
import { activeEvidencePools, EvidencePool, type EvidenceFixturePurpose } from './evidence-file';
import { FakeGrantGate, StandInGrantRequestGateHook } from './grant-gate-stand-in';
import { realRequestId, seatsBought, secondWorkspaceFor, type RealRequestState } from './provisioning-real-requests';
import { SeatHarness } from './seat-baseline-harness';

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
  protected readonly evidencePurposes: readonly EvidenceFixturePurpose[] = ['PROVISIONING_EVIDENCE'];
  protected evidencePool!: EvidencePool;

  constructor(private readonly evidenceCapacity = 8) {
    super();
  }

  protected async startEvidencePool(): Promise<void> {
    this.evidencePool = new EvidencePool(
      this.ctx.sql,
      this.seed.organizationId,
      this.evidencePurposes,
      this.evidenceCapacity,
    );
    await this.evidencePool.add(this.it1);
    activeEvidencePools.add(this.evidencePool);
  }

  override async stop(): Promise<void> {
    activeEvidencePools.delete(this.evidencePool);
    await super.stop();
  }

  override async start(options: Parameters<SeatHarness['start']>[0] = {}): Promise<void> {
    await super.start({
      ...options,
      providerOverrides: [
        { token: GrantRequestGateHook, useValue: new StandInGrantRequestGateHook(this.gate) },
        ...(options.providerOverrides ?? []),
      ],
    });
    await this.startEvidencePool();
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
  async account(code: string, employeeId: string, role = 'EMPLOYEE'): Promise<ApiAccount> {
    const account = await buildActivatedAccount(this.ctx, this.seed, {
      code,
      email: `${code.toLowerCase()}@acme.vn`,
      role,
      employeeId,
    });
    if (role === 'IT_ADMIN') await this.evidencePool.add(account);
    return account;
  }

  grant = (body: object, account: ApiAccount = this.it1) =>
    request(this.server()).post('/api/v1/provisioning-tasks').set(this.as(account)).send(body);
  claim = (id: string, account: ApiAccount = this.it1) =>
    request(this.server()).post(`/api/v1/provisioning-tasks/${id}/claim`).set(this.as(account));
  complete = (
    id: string,
    body: object,
    account: ApiAccount = this.it1,
    route?: Parameters<typeof grantCompletionPath>[2],
  ) =>
    request(this.server())
      .post(grantCompletionPath(id, body, route))
      .set(this.as(account))
      .send(this.evidencePool.withFiles(body, account, 'PROVISIONING_EVIDENCE'));
  completeInternal = (id: string, body: object, account: ApiAccount = this.it1) =>
    this.complete(id, body, account, 'internal-completion');

  completeExtension = (id: string, body: object, account: ApiAccount = this.it1) =>
    this.complete(id, body, account, 'extension-completion');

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

  private readonly realRequests: RealRequestState = { requesters: 0, freeSoftwarePlan: null };

  /** The id of a request of the module of requests that exists (see `provisioning-real-requests.ts`). */
  realRequestId = (): Promise<string> => realRequestId(this, this.realRequests);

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

  /** The seats bought of a subscription, as the ledger keeps them (`QĐ-115f`). */
  seatsBought = (subscriptionId: string): Promise<number | null> => seatsBought(this, subscriptionId);

  /** A second workspace of the vendor of the plan, for a second live subscription of the same plan (`QĐ-116ag`). */
  secondWorkspaceFor = (planId: string): Promise<string> => secondWorkspaceFor(this, planId);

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

  /** Record the failed attempt through the service that owns the failure queue. */
  recordFailure = (taskId: string, kind: ProvisioningFailureKind, detail = `error of ${kind}`, now?: Date) =>
    this.ctx.app.get(ProvisioningFailureService, { strict: false }).recordFailure({
      taskId,
      kind,
      detail,
      ...(now ? { now } : {}),
    });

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
