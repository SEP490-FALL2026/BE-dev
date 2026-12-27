import { declareSubscription } from '../../support/builders/catalog.builder';
import { k1Checklist } from '../../support/k1-checklist';
import { ProvisioningHarness } from '../../support/provisioning-harness';

const h = new ProvisioningHarness();

/**
 * `BR-MF1-09c` / R-E06 / `QĐ-106e` / `QĐ-108d`, real PostgreSQL, on the fake gate of the harness: that a K1 grant is not from the pool, so it records no cost
 * avoided, that a K1 grant buys no seat, and that a K2 grant asks for a workspace when several can serve it (`VD-I1`, `S1-04`).
 * The cost a grant from the pool avoided (K2, K4) is recorded only when the real gate reports the outcome: it is covered in
 * `pool-grant-avoided-cost-real.integration-spec.ts` (D-38).
 */
describe('the cost avoided by a grant from the pool, and the grant that names no subscription (integration, real PostgreSQL)', () => {
  let counter = 0;
  const person = () => h.person(`E-AV-${(counter += 1)}`);
  const avoided = async (taskId: string) =>
    (
      await h.ctx.sql.query<{
        provisioning_type: string;
        months: number | null;
        unit_minor: string;
        amount_minor: string;
        currency: string;
      }>(
        `SELECT provisioning_type, months, unit_minor::text, amount_minor::text, currency
           FROM pool_grant_avoided_costs WHERE provisioning_task_id = $1`,
        [taskId],
      )
    ).rows;
  /** Takes and completes a task; the grant of a K1 seat is completed with its checklist (QĐ-111az). */
  const worked = async (taskId: string, options: { k1?: boolean } = {}) => {
    await h.claim(taskId).expect(200);
    await h
      .complete(taskId, { evidence: 'done', ...(options.k1 ? { k1Checklist: k1Checklist('GRANT') } : {}) })
      .expect(200);
  };
  const quantityOf = async (id: string) =>
    (await h.ctx.sql.query<{ q: number }>(`SELECT purchased_quantity AS q FROM subscriptions WHERE id = $1`, [id]))
      .rows[0].q;

  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  it('R-E06: a K1 grant is not from the pool, so nothing is recorded', async () => {
    const subscriptionId = await h.subscription(5, 'K1');
    const task = await h.granted(await person(), await h.planOf(subscriptionId), { subscriptionId });

    await worked(task.id, { k1: true });

    expect(await avoided(task.id)).toEqual([]);
  });

  it('S1-04, QĐ-115m: a K1 grant buys no seat of a subscription (a K1 right has none), with no department asked', async () => {
    const subscriptionId = await h.subscription(5, 'K1');
    const planId = await h.planOf(subscriptionId);
    const before = await quantityOf(subscriptionId);

    await h.granted(await person(), planId, { subscriptionId });
    await h.granted(await person(), planId);

    expect(await quantityOf(subscriptionId)).toBe(before);
  });

  it('VD-I1: a K2 grant asks for a workspace and accepts an explicit subscription', async () => {
    const planId = await h.plan('K2');
    // A workspace holds one live subscription of a plan: each subscription of the plan is in a workspace of its own.
    const declare = async (quantity: number, price: string) =>
      declareSubscription(h.ctx, h.it1.accessToken, {
        planId,
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        unitPrice: { amount: price, currency: 'VND' },
        startDate: '2026-01-05',
        purchasedQuantity: quantity,
        workspaceId: await h.secondWorkspaceFor(planId),
      });
    const older = await declare(1, '100');
    const newer = await declare(1, '900');

    const requestId = h.gate.grantable(await person(), planId);
    const refused = await h.grant({ requestId }).expect(422);
    expect(refused.body).toMatchObject({
      error: {
        code: 'PROVISIONING.WORKSPACE_CHOICE_REQUIRED',
        details: {
          workspaces: [
            { subscriptionId: older, freeSeats: 1 },
            { subscriptionId: newer, freeSeats: 1 },
          ],
        },
      },
    });
    const task = h.dataOf<{ task: { id: string; subscriptionId: string } }>(
      await h.grant({ requestId, subscriptionId: newer }).expect(201),
    ).task;
    expect(task.subscriptionId).toBe(newer);
    await worked(task.id);
  });
});
