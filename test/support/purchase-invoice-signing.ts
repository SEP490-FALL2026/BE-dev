import request from 'supertest';
import type { App } from 'supertest/types';
import { PayloadCipher } from '../../src/modules/notifications/email/payload-cipher.service';
import type { ApiAccount } from './api-accounts';

interface SqlQuery {
  query<T>(text: string, values?: unknown[]): Promise<{ rows: T[] }>;
}

interface OutboxContext {
  app: { get<T>(token: new (...args: never[]) => T, options?: { strict?: boolean }): T };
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
  const { rows } = await ctx.sql.query<{ email_outbox_id: string; payload_key_id: string; payload_ciphertext: Buffer }>(
    `SELECT c.email_outbox_id, o.payload_key_id, o.payload_ciphertext
       FROM purchase_invoice_signing_challenges c
       JOIN email_outbox o ON o.id = c.email_outbox_id
      WHERE c.id = $1`,
    [challengeId],
  );
  const row = rows[0];
  if (!row) throw new Error(`Missing signing challenge outbox row for ${challengeId}`);
  const cipher = ctx.app.get(PayloadCipher, { strict: false });
  const payload = cipher.decrypt(row.email_outbox_id, row.payload_key_id, row.payload_ciphertext);
  return { code: String(payload.code), emailOutboxId: row.email_outbox_id };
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
