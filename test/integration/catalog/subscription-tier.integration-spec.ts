import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { PlanRepo } from '../../../src/modules/catalog/plan/plan.repo';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { principalOf } from '../../support/builders/account.builder';
import { SubscriptionHttpHarness } from '../../support/subscription-http-harness';

const h = new SubscriptionHttpHarness();
const price = { amount: '500000', currency: 'VND' };
const lineOf = (planId: string) => ({ planId, monthlyUnitPrice: price });
type Period = { id: string; updatedAt: string; lines: Array<{ id: string }> };
const codeOf = (response: request.Response) => (response.body as { error: { code: string } }).error.code;
const plansAtOneVendor = async (tiers: readonly string[]) => {
  const vendorName = h.unique('Tier vendor');
  const ids: string[] = [];
  for (const tier of tiers) ids.push((await h.plan({ vendorName, tier })).planId);
  return ids;
};
const create = (planIds: string[], dates = {}) =>
  h.create({
    kind: 'TERM',
    billingCycle: 'MONTHLY',
    commitmentTermMonths: 1,
    startDate: '2026-01-05',
    lines: planIds.map((planId) => ({ ...lineOf(planId), quantity: 3 })),
    ...dates,
  });
const periodOf = (response: request.Response) => h.dataOf<Period>(response);
const patchTier = (planId: string, tier: string) =>
  request(h.server()).patch(`/api/v1/plans/${planId}`).set(h.as(h.it1)).send({ tier });
const addLine = (period: Period, planId: string) =>
  request(h.server())
    .post(`/api/v1/subscriptions/${period.id}/lines`)
    .set(h.as(h.it1))
    .send({ ...lineOf(planId), expectedUpdatedAt: period.updatedAt });

beforeAll(async () => h.start(), 240_000);
afterEach(() => h.afterEach());
afterAll(async () => h.stop());

it('VD-21 refuses to create a period whose lines have different tiers', async () => {
  const plans = await plansAtOneVendor(['Team', 'Enterprise']);
  expect(codeOf(await create(plans).expect(409))).toBe('SUBSCRIPTION.TIER_MISMATCH');
});

it('VD-22 creates a period with equivalent display tiers', async () => {
  const plans = await plansAtOneVendor(['Team', ' team ']);
  expect(periodOf(await create(plans).expect(201)).lines).toHaveLength(2);
});

it('VD-23 refuses adding a line of a different tier', async () => {
  const [team, enterprise] = await plansAtOneVendor(['Team', 'Enterprise']);
  const period = periodOf(await create([team]).expect(201));
  expect(codeOf(await addLine(period, enterprise).expect(409))).toBe('SUBSCRIPTION.TIER_MISMATCH');
});

it('VD-24 refuses to change a tier if a live period would be mixed', async () => {
  const plans = await plansAtOneVendor(['Team', 'Team']);
  await create(plans).expect(201);
  expect(codeOf(await patchTier(plans[0], 'Pro').expect(409))).toBe('PLAN.TIER_IN_USE');
});

it('VD-25 allows aligning a historical mixed period and renewing one, but refuses another mismatched line', async () => {
  const [standard, premium, plus] = await plansAtOneVendor(['Team Standard', 'Team Standard', 'Team']);
  const period = periodOf(
    await create([standard, premium], {
      startDate: '2025-01-01',
      endDate: '2025-12-31',
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
    }).expect(201),
  );
  // Stored legacy lines predate the application-level tier check.
  await h.ctx.sql.query("UPDATE plans SET tier = 'Team Premium' WHERE id = $1", [premium]);
  expect(codeOf(await addLine(period, plus).expect(409))).toBe('SUBSCRIPTION.TIER_MISMATCH');
  await patchTier(premium, 'team standard').expect(200);
  await h.ctx.sql.query("UPDATE plans SET tier = 'Team Premium' WHERE id = $1", [premium]);

  const actor = await principalOf(h.ctx, h.it1.accessToken);
  const renewed = await h.ctx.app.get(TransactionRunner).run((tx) =>
    h.ctx.app.get(SubscriptionPeriodApi).recordNextPeriod(tx, actor, {
      carrySeats: [],
      previousSubscriptionId: period.id,
      lines: period.lines.map((line) => ({ previousLineId: line.id, quantity: 3 })),
      billingCycle: 'ANNUAL',
      startDate: '2026-01-01',
      autoRenew: true,
      allowsMidTermReduction: false,
    }),
  );
  expect(periodOf(await h.get(renewed.subscriptionId).expect(200)).lines).toHaveLength(2);
});

it('VD-25b serializes a tier change against adding another line at the old tier', async () => {
  const [original, extra] = await plansAtOneVendor(['Team', 'Team']);
  const period = periodOf(await create([original]).expect(201));
  const results = await Promise.all([patchTier(original, 'Pro'), addLine(period, extra)]);
  expect(results.filter((response) => response.status === 409)).toHaveLength(1);
  expect(results.filter((response) => [200, 201].includes(response.status))).toHaveLength(1);
  expect(['PLAN.TIER_IN_USE', 'SUBSCRIPTION.TIER_MISMATCH']).toContain(
    codeOf(results.find((response) => response.status === 409)!),
  );
  const result = await h.ctx.sql.query(
    'SELECT DISTINCT lower(btrim(p.tier)) FROM subscription_lines l JOIN plans p ON p.id = l.plan_id WHERE l.subscription_id = $1 AND l.closed_reason IS NULL',
    [period.id],
  );
  expect(result.rowCount).toBe(1);
});

it('VD-25c retries in a new transaction when a lower-ID plan joins the period during tier update', async () => {
  const ids = (await plansAtOneVendor(['Team', 'Team'])).sort();
  const [lower, original] = ids;
  const period = periodOf(await create([original]).expect(201));
  const repo = h.ctx.app.get(PlanRepo);
  const read = repo.tierLinesOf.bind(repo);
  let first = true;
  const spy = jest.spyOn(repo, 'tierLinesOf').mockImplementation(async (tx, id) => {
    const rows = await read(tx, id);
    if (first && id === original) {
      first = false;
      await addLine(period, lower).expect(201);
    }
    return rows;
  });
  try {
    expect(codeOf(await patchTier(original, 'Pro').expect(409))).toBe('PLAN.TIER_IN_USE');
    expect(spy.mock.calls[0][0]).not.toBe(spy.mock.calls[2][0]);
  } finally {
    spy.mockRestore();
  }
});

it('Y2-a lets the type-change trigger report PLAN.IN_USE_BLOCKS_CHANGE when a K2 plan changes kind to K4', async () => {
  const [p, q] = await plansAtOneVendor(['Team', 'Team']);
  await create([p, q]).expect(201);
  // Historical mixed period: Q has another tier while P also has a TERM subscription blocking kind change.
  await h.ctx.sql.query("UPDATE plans SET tier = 'Enterprise' WHERE id = $1", [q]);
  const response = await request(h.server())
    .patch(`/api/v1/plans/${p}`)
    .set(h.as(h.it1))
    .send({ provisioningType: 'K4', tier: null })
    .expect(409);
  expect(codeOf(response)).toBe('PLAN.IN_USE_BLOCKS_CHANGE');
});

it('Y2-b keeps PLAN.TIER_IN_USE when changing the tier of a K2 plan that shares a period with another plan', async () => {
  const [p, q] = await plansAtOneVendor(['Team', 'Team']);
  await create([p, q]).expect(201);
  expect(codeOf(await patchTier(p, 'Enterprise').expect(409))).toBe('PLAN.TIER_IN_USE');
});

it('Y2-c keeps PLAN.TIER_IN_USE when PATCH explicitly passes provisioningType K2 alongside a new tier', async () => {
  const [p, q] = await plansAtOneVendor(['Team', 'Team']);
  await create([p, q]).expect(201);
  const response = await request(h.server())
    .patch(`/api/v1/plans/${p}`)
    .set(h.as(h.it1))
    .send({ provisioningType: 'K2', tier: 'Enterprise' })
    .expect(409);
  expect(codeOf(response)).toBe('PLAN.TIER_IN_USE');
});
