import request from 'supertest';
import { buildActivatedAccount } from './builders/account.builder';
import type { ProvisioningHarness } from './provisioning-harness';

/** What the ledger-backed specs of the grant need that an answer of `FakeGrantGate` alone cannot give (`QĐ-115f`, `QĐ-116ag`). No assertion lives here. */
export interface RealRequestState {
  requesters: number;
  freeSoftwarePlan: string | null;
}

/**
 * The id of a request of the module of requests that exists: made through its route by a new person of the seed department, for free internal
 * software. A seat bought for a request keeps the id of the request in the ledger (`seat_changes.request_id` is a key to `access_requests`),
 * which an answer of `gate` alone never makes. The answers of `gate` are what the grant reads of the request.
 *
 * Limit (R3-M-1): the request is real but is not the request the grant is about. It is a free K5 request of another person, department and plan; the
 * answer of `gate` made under its id says it is a K2 request of the person who is granted. So the ledger row that names it is keyed right, and what
 * it says of the request (department, price, plan) is wrong: a case that joins `seat_changes` to `access_requests` must make a real request of the
 * right person and plan, as `pool-grant-avoided-cost-real.integration-spec.ts` does.
 */
export async function realRequestId(h: ProvisioningHarness, state: RealRequestState): Promise<string> {
  state.requesters += 1;
  const code = `E-RQ-${state.requesters}`;
  const requester = await h.account(code, await h.person(code));
  state.freeSoftwarePlan ??= await h.plan('K5');
  const response = await request(h.server())
    .post('/api/v1/access-requests')
    .set(h.as(requester))
    .send({ planId: state.freeSoftwarePlan, businessReason: 'Gives the ledger of seats a request to name' });
  if (response.status !== 201) throw new Error(`request: ${response.status} ${JSON.stringify(response.body)}`);

  return h.dataOf<{ request: { id: string } }>(response).request.id;
}

/** The seats bought of a subscription as the IT Admin reads them today: the ledger (`seat_changes`), not `subscriptions.purchased_quantity`. */
export async function seatsBought(h: ProvisioningHarness, subscriptionId: string): Promise<number | null> {
  return h.dataOf<{ purchased: number | null }>(
    await request(h.server()).get(`/api/v1/subscriptions/${subscriptionId}/seat-usage`).set(h.as(h.it1)).expect(200),
  ).purchased;
}

/**
 * A second workspace of the vendor of the plan, with two admins, so a second live subscription of the same plan can be held there (`QĐ-116ag`:
 * one live subscription of a plan per workspace). The id is named as `workspaceId` in the body of `declareSubscription`.
 */
export async function secondWorkspaceFor(h: ProvisioningHarness, planId: string): Promise<string> {
  const { rows } = await h.ctx.sql.query<{ vendor_id: string }>(
    `SELECT a.vendor_id FROM plans p JOIN applications a ON a.id = p.application_id WHERE p.id = $1`,
    [planId],
  );
  const created = await request(h.server())
    .post('/api/v1/workspaces')
    .set(h.as(h.it1))
    .send({ vendorId: rows[0].vendor_id, name: h.unique('AltWorkspace') })
    .expect(201);
  const workspace = h.dataOf<{ id: string; updatedAt: string }>(created);
  const tag = h.unique('wsadm').replace(/\s+/g, '').toLowerCase();
  const second = await buildActivatedAccount(h.ctx, h.seed, {
    code: tag.toUpperCase(),
    email: `${tag}@acme.vn`,
    role: 'IT_ADMIN',
  });
  await request(h.server())
    .put(`/api/v1/workspaces/${workspace.id}/admins`)
    .set(h.as(h.it1))
    .send({
      admins: [
        { employeeId: h.it1.employeeId, role: 'OWNER' },
        { employeeId: second.employeeId, role: 'ADMIN' },
      ],
      primaryOwnerEmployeeId: h.it1.employeeId,
      expectedUpdatedAt: workspace.updatedAt,
    })
    .expect(200);

  return workspace.id;
}
