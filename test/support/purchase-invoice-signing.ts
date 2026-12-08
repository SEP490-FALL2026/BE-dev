import request from 'supertest';
import type { App } from 'supertest/types';
import {
  CONFIRMATION_CODE_STORE,
  type ConfirmationCodeStore,
} from '../../src/infrastructure/confirmation-code/confirmation-code-store.port';
import { PayloadCipher } from '../../src/modules/notifications/email/payload-cipher.service';
import type { ApiAccount } from './api-accounts';

interface SqlQuery {
  query<T>(text: string, values?: unknown[]): Promise<{ rows: T[] }>;
}

interface OutboxContext {
  app: { get<T>(token: (new (...args: never[]) => T) | symbol | string, options?: { strict?: boolean }): T };
  sql: SqlQuery;
}

export interface SigningHarnessLike {
  server(): App;
  as(account: ApiAccount): Record<string, string>;
  ctx: OutboxContext;
}

export interface IssuedChallengeData {
  challengeId: string;
  expiresAt: string;
  resendAvailableAt: string;
  sentTo: string;
  statement: { version: string; text: string };
  code: string;
  emailOutboxId: string;
}

export async function decryptSigningCode(
  ctx: OutboxContext,
  challengeId: string,
): Promise<{ code: string; emailOutboxId: string }> {
  const store = ctx.app.get<ConfirmationCodeStore>(CONFIRMATION_CODE_STORE, { strict: false });
  const outboxId = await store.findOutboxId(challengeId);
  if (!outboxId) throw new Error(`Missing signing challenge outbox id in store for ${challengeId}`);

  const { rows } = await ctx.sql.query<{ id: string; payload_key_id: string; payload_ciphertext: Buffer }>(
    `SELECT id, payload_key_id, payload_ciphertext FROM email_outbox WHERE id = $1`,
    [outboxId],
  );
  const row = rows[0];
  if (!row) throw new Error(`Missing signing challenge outbox row for ${challengeId}`);
  const cipher = ctx.app.get(PayloadCipher, { strict: false });
  const payload = cipher.decrypt(row.id, row.payload_key_id, row.payload_ciphertext);
  return { code: String(payload.code), emailOutboxId: row.id };
}

export async function issueSigningChallenge(
  h: SigningHarnessLike,
  invoiceId: string,
  account: ApiAccount,
): Promise<IssuedChallengeData> {
  const res = await request(h.server())
    .post(`/api/v1/purchase-invoices/${invoiceId}/confirmation-challenges`)
    .set(h.as(account))
    .expect(201);
  const data = (res.body as { data: Omit<IssuedChallengeData, 'code' | 'emailOutboxId'> }).data;
  const { code, emailOutboxId } = await decryptSigningCode(h.ctx, data.challengeId);
  return { ...data, code, emailOutboxId };
}

export async function signPurchaseInvoice(
  h: SigningHarnessLike,
  invoiceId: string,
  account: ApiAccount,
): Promise<request.Response> {
  const issued = await issueSigningChallenge(h, invoiceId, account);
  return request(h.server()).post(`/api/v1/purchase-invoices/${invoiceId}/confirmation`).set(h.as(account)).send({
    challengeId: issued.challengeId,
    code: issued.code,
    statementVersion: issued.statement.version,
    statementAccepted: true,
  });
}
