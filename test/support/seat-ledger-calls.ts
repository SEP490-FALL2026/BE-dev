import request from 'supertest';
import { SeatLedgerApi } from '../../src/modules/catalog/public/seat-ledger.api';
import { OrganizationReadApi } from '../../src/modules/organization/public/organization-read.api';
import type { ApiAccount } from './api-accounts';
import { insertPendingEvidence } from './evidence-file';
import type { SeatHarness } from './seat-baseline-harness';

export async function changeSeatsFixture(
  h: SeatHarness,
  subscriptionId: string,
  body: object,
  expected: number | null,
  account: ApiAccount,
): Promise<request.Response> {
  const response = await request(h.server())
    .patch(`/api/v1/subscriptions/${subscriptionId}`)
    .set(h.as(account))
    .send({
      expectedUpdatedAt: await h.subscriptionVersionOf(subscriptionId, account),
      quantityChangeReason: 'More seats needed',
      ...body,
    });
  if (expected !== null && response.status !== expected) {
    throw new Error(`changeSeats: expected ${expected}, got ${response.status} ${JSON.stringify(response.body)}`);
  }
  return response;
}

/** Only successful quantity fixtures use this path; PATCH rejection tests keep the original request. */
export async function changeSeatsViaLedger(
  h: SeatHarness,
  subscriptionId: string,
  quantity: number,
  account: ApiAccount,
): Promise<request.Response> {
  const today = await h.ctx.app.get(OrganizationReadApi).businessToday();
  const ledger = h.ctx.app.get(SeatLedgerApi);
  const lines = (await ledger.linesOfSubscription(subscriptionId)).filter(
    (line) => line.closedReason === null && line.ledgerOpenedOn !== null && line.ledgerOpenedOn <= today,
  );
  if (lines.length !== 1) throw new Error('seat fixture requires one active ledger line');
  const line = lines[0];
  const current = (await ledger.seatsOnDays([line.id], today, today)).get(line.id)?.get(today);
  if (current === null || current === undefined) throw new Error('seat fixture requires a known ledger quantity');
  const delta = quantity - current;
  if (delta !== 0) {
    const correction = await request(h.server())
      .post(`/api/v1/subscription-lines/${line.id}/seat-corrections`)
      .set(h.as(account))
      .send({
        delta,
        effectiveOn: today,
        note: 'Fixture seat adjustment',
        evidenceDocumentIds: [
          await insertPendingEvidence(h.ctx.sql, {
            organizationId: h.seed.organizationId,
            appUserId: account.appUserId,
            purpose: 'SEAT_CHANGE_EVIDENCE',
          }),
        ],
        expectedUpdatedAt: line.updatedAt.toISOString(),
      });
    if (correction.status !== 201) return correction;
  }
  return request(h.server()).get(`/api/v1/subscriptions/${subscriptionId}`).set(h.as(account));
}
