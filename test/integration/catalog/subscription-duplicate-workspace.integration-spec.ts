import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { Barrier } from '../../support/concurrency-harness';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { SeatHarness } from '../../support/seat-baseline-harness';

const h = new SeatHarness();
const NO = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

const isDeadlock = (responseOrError: unknown): boolean => {
  if (typeof responseOrError === 'object' && responseOrError !== null) {
    const maybe = responseOrError as { code?: string; status?: number; body?: { error?: { code?: string } } };
    if (maybe.code === '40P01') return true;
    if (maybe.body?.error?.code === '40P01') return true;
  }

  return false;
};

/**
 * W3-14 (`QĐ-116ag`, `QĐ-104k`(3), N5): duplicate live `(workspaceId, planId)` is refused with 409 `SUBSCRIPTION.DUPLICATE_PLAN`
 * even while the seat baseline phase is open (no `SHOULD_MERGE`); two different workspaces for the same plan are allowed; concurrent
 * declarations or workspace moves take turns on the workspace lock (`FOR UPDATE`, tier 5b) with zero 40P01 deadlocks.
 */
describe('duplicate live subscription by (workspace, plan) and concurrency barrier (integration, real PostgreSQL)', () => {
  let appId: string;
  let vendorId: string;

  const makeWorkspace = async (name: string): Promise<string> => {
    const res = await request(h.server())
      .post('/api/v1/workspaces')
      .set(h.as(h.it1))
      .send({ vendorId, name })
      .expect(201);
    const ws = h.dataOf<{ id: string; updatedAt: string }>(res);
    const it2 = await buildActivatedAccount(h.ctx, h.seed, {
      code: h.unique('E-IT').replace(/\s+/g, ''),
      email: `${h.unique('it').replace(/\s+/g, '').toLowerCase()}@acme.vn`,
      role: 'IT_ADMIN',
    });
    await request(h.server())
      .put(`/api/v1/workspaces/${ws.id}/admins`)
      .set(h.as(h.it1))
      .send({
        admins: [
          { employeeId: h.it1.employeeId, role: 'OWNER' },
          { employeeId: it2.employeeId, role: 'ADMIN' },
        ],
        primaryOwnerEmployeeId: h.it1.employeeId,
        expectedUpdatedAt: ws.updatedAt,
      })
      .expect(200);

    return ws.id;
  };

  const makePlan = () =>
    declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('Standard'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });

  const post = (
    planId: string,
    workspaceId: string,
    extra: Record<string, unknown> = {},
    account: ApiAccount = h.it1,
  ) =>
    request(h.server())
      .post('/api/v1/subscriptions')
      .set(h.as(account))
      .send({
        lines: [{ planId, quantity: 5, monthlyUnitPrice: { amount: '1000000', currency: 'VND' } }],
        workspaceId,
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 1,
        startDate: '2026-01-05',
        ...extra,
      });

  const changeWorkspace = (id: string, workspaceId: string) =>
    request(h.server()).post(`/api/v1/subscriptions/${id}/workspace-change`).set(h.as(h.it1)).send({ workspaceId });

  beforeAll(async () => {
    await h.start();
    appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('Anthropic'),
      kind: 'SAAS',
      vendorName: h.unique('Anthropic'),
      dataSensitivity: 'LOW',
      communication: NO,
    });
    vendorId = (
      await h.ctx.sql.query<{ vendor_id: string }>(`SELECT vendor_id FROM applications WHERE id = $1`, [appId])
    ).rows[0].vendor_id;
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('refuses a second live subscription in the same workspace even while baseline is open, emits no SHOULD_MERGE, and allows a second workspace', async () => {
    const wsA = await makeWorkspace(h.unique('Anthropic'));
    const wsB = await makeWorkspace(h.unique('Anthropic EU'));
    const planId = await makePlan();

    const first = await post(planId, wsA).expect(201);
    const firstView = h.dataOf<{ warnings: string[]; mergeCandidateIds: string[] }>(first);
    expect(firstView.warnings).not.toContain('SHOULD_MERGE');
    expect(firstView.mergeCandidateIds).toEqual([]);

    const duplicateSameWs = await post(planId, wsA).expect(409);
    expect(h.codeOf(duplicateSameWs)).toBe('SUBSCRIPTION.DUPLICATE_PLAN');

    const secondWs = await post(planId, wsB).expect(201);
    const secondView = h.dataOf<{ id: string; warnings: string[]; mergeCandidateIds: string[] }>(secondWs);
    expect(secondView.warnings).not.toContain('SHOULD_MERGE');
    expect(secondView.mergeCandidateIds).toEqual([]);

    const movedToDuplicate = await changeWorkspace(secondView.id, wsA).expect(409);
    expect(h.codeOf(movedToDuplicate)).toBe('SUBSCRIPTION.DUPLICATE_PLAN');
  });

  it('VD-14e refuses a draft for a plan already on the second line of a subscription', async () => {
    const workspaceId = await makeWorkspace(h.unique('Multi-line Workspace'));
    const firstPlanId = await makePlan();
    const secondPlanId = await makePlan();
    const monthlyUnitPrice = { amount: '1000000', currency: 'VND' };
    await post(firstPlanId, workspaceId, {
      lines: [firstPlanId, secondPlanId].map((planId) => ({ planId, quantity: 3, monthlyUnitPrice })),
    }).expect(201);

    const refused = await post(secondPlanId, workspaceId, { lines: [{ planId: secondPlanId, quantity: 3 }] }).expect(
      409,
    );
    expect(h.codeOf(refused)).toBe('SUBSCRIPTION.DUPLICATE_PLAN');
    const { rows } = await h.ctx.sql.query('SELECT id FROM subscriptions WHERE workspace_id = $1 AND plan_id = $2', [
      workspaceId,
      secondPlanId,
    ]);
    expect(rows).toEqual([]);
  });

  it('VD-15 concurrent priced declarations (barrier x20): one 201, one 409 SUBSCRIPTION.DUPLICATE_PLAN, zero 40P01', async () => {
    const ws = await makeWorkspace(h.unique('Concurrent Declare'));

    for (let i = 0; i < 20; i += 1) {
      const planId = await makePlan();
      const barrier = new Barrier(2);
      const a = (async () => {
        await barrier.wait();

        return post(planId, ws);
      })();
      const b = (async () => {
        await barrier.wait();

        return post(planId, ws);
      })();

      const results = await Promise.all([a, b]);
      expect(results.some(isDeadlock)).toBe(false);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      const rejected = results.find((r) => r.status === 409) as request.Response;
      expect(h.codeOf(rejected)).toBe('SUBSCRIPTION.DUPLICATE_PLAN');
      const winner = h.dataOf<{ id: string }>(results.find((response) => response.status === 201)!);
      expect(h.detailsOf(rejected)).toMatchObject({ subscriptionIds: [winner.id] });
      const { rows } = await h.ctx.sql.query('SELECT id FROM subscriptions WHERE workspace_id = $1 AND plan_id = $2', [
        ws,
        planId,
      ]);
      expect(rows).toEqual([{ id: winner.id }]);
    }
  });

  it('VD-15 serializes two draft declarations and names the draft that won', async () => {
    const workspaceId = await makeWorkspace(h.unique('Draft Race'));
    const planId = await makePlan();
    const second = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'E-C-DRAFT',
      email: 'c-draft-it@acme.vn',
      role: 'IT_ADMIN',
    });
    const barrier = new Barrier(2);
    const results = await Promise.all(
      [h.it1, second].map(async (account) => {
        await barrier.wait();
        return post(planId, workspaceId, { lines: [{ planId, quantity: 3 }] }, account);
      }),
    );
    expect(results.map((response) => response.status).sort()).toEqual([201, 409]);
    const winner = h.dataOf<{ id: string; status: string }>(results.find((response) => response.status === 201)!);
    const rejected = results.find((response) => response.status === 409)!;
    expect(winner.status).toBe('DRAFT');
    expect(h.codeOf(rejected)).toBe('SUBSCRIPTION.DUPLICATE_PLAN');
    expect(h.detailsOf(rejected)).toMatchObject({ subscriptionIds: [winner.id] });
    const { rows } = await h.ctx.sql.query('SELECT id FROM subscriptions WHERE workspace_id = $1 AND plan_id = $2', [
      workspaceId,
      planId,
    ]);
    expect(rows).toEqual([{ id: winner.id }]);
  });

  it('VD-17 refuses to move a draft into another draft of the same plan', async () => {
    const from = await makeWorkspace(h.unique('Draft Source'));
    const to = await makeWorkspace(h.unique('Draft Destination'));
    const planId = await makePlan();
    const body = { lines: [{ planId, quantity: 3 }] };
    const source = h.dataOf<{ id: string }>(await post(planId, from, body).expect(201));
    const existing = h.dataOf<{ id: string }>(await post(planId, to, body).expect(201));

    const refused = await changeWorkspace(source.id, to).expect(409);
    expect(h.codeOf(refused)).toBe('SUBSCRIPTION.DUPLICATE_PLAN');
    expect(h.detailsOf(refused)).toMatchObject({ subscriptionIds: [existing.id] });
    const { rows } = await h.ctx.sql.query('SELECT workspace_id FROM subscriptions WHERE id = $1', [source.id]);
    expect(rows).toEqual([{ workspace_id: from }]);
  });

  it('concurrent subscriptionWorkspaceChange(workspaceId -> target) vs declare(target) (barrier x20): serialized, zero 40P01', async () => {
    const wsSrc = await makeWorkspace(h.unique('Move Src'));
    const wsDst = await makeWorkspace(h.unique('Move Dst'));

    for (let i = 0; i < 20; i += 1) {
      const planId = await makePlan();
      const movingId = h.dataOf<{ id: string }>(await post(planId, wsSrc).expect(201)).id;
      const barrier = new Barrier(2);

      const moveTask = (async () => {
        await barrier.wait();

        return changeWorkspace(movingId, wsDst);
      })();
      const declareTask = (async () => {
        await barrier.wait();

        return post(planId, wsDst);
      })();

      const [moveRes, declareRes] = await Promise.all([moveTask, declareTask]);
      expect(isDeadlock(moveRes) || isDeadlock(declareRes)).toBe(false);
      const pair = [moveRes.status, declareRes.status].sort().join(',');
      expect(['200,409', '201,409']).toContain(pair);
    }
  });
});
