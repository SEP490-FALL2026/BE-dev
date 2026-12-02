import request from 'supertest';
import type { App } from 'supertest/types';
import { PayloadCipher } from '../../src/modules/notifications/email/payload-cipher.service';
import type { ApiAccount } from './api-accounts';

export interface SigningHarnessLike {
  server(): App;
  as(account: ApiAccount): Record<string, string>;
  ctx: {
    app: { get<T>(token: new (...args: never[]) => T, options?: { strict?: boolean }): T };
    prisma: {
      purchaseInvoiceSigningChallenge: {
        findUniqueOrThrow(args: { where: { id: string } }): Promise<{ emailOutboxId: string }>;
      };
      emailOutbox: {
        findUniqueOrThrow(args: {
          where: { id: string };
        }): Promise<{ payloadCiphertext: Buffer; payloadKeyId: string }>;
      };
    };
  };
}

export async function issueSigningChallenge(h: SigningHarnessLike, invoiceId: string, account: ApiAccount) {
  const res = await request(h.server())
    .post(`/api/v1/purchase-invoices/${invoiceId}/confirmation-challenges`)
    .set(h.as(account))
    .expect(201);
  const body = res.body as {
    data: {
      challengeId: string;
      expiresAt: string;
      resendAvailableAt: string;
      sentTo: string;
      statement: { version: string; text: string };
    };
  };
  const challenge = await h.ctx.prisma.purchaseInvoiceSigningChallenge.findUniqueOrThrow({
    where: { id: body.data.challengeId },
  });
  const outbox = await h.ctx.prisma.emailOutbox.findUniqueOrThrow({
    where: { id: challenge.emailOutboxId },
  });
  const cipher = h.ctx.app.get(PayloadCipher, { strict: false });
  const payload = cipher.decrypt(challenge.emailOutboxId, outbox.payloadKeyId, outbox.payloadCiphertext);
  return {
    ...body.data,
    code: String(payload.code),
    emailOutboxId: challenge.emailOutboxId,
  };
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
