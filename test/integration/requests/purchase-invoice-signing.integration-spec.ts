import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addMonths } from '../../../src/core/fiscal-year';
import { InvoiceHarness } from '../../support/invoice-harness';
import { issueSigningChallenge, signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { redisTestSettings, withRedisPrefix } from '../../support/redis-harness';

const h = new InvoiceHarness();

describe('Purchase invoice OTP signing with Redis store, concurrency, and append-only guards (integration)', () => {
  let subscriptionId: string;
  let seq = 0;
  let redisCleanup: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    const redis = await withRedisPrefix();
    redisCleanup = () => redis.cleanup();
    const settings = redisTestSettings(redis.prefix);
    await h.start({
      env: {
        CONFIRMATION_CODE_STORE: 'redis',
        REDIS_HOST: settings.host,
        REDIS_PORT: String(settings.port),
        REDIS_USERNAME: settings.username,
        REDIS_PASSWORD: settings.password,
        REDIS_TLS: String(settings.tls),
        REDIS_KEY_PREFIX: settings.keyPrefix,
      },
    });
    subscriptionId = await h.subscription(10, 'K2');
  });

  afterAll(async () => {
    await h.stop();
    await redisCleanup?.();
  });

  async function submitInvoice() {
    const docId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, uploaded_by_app_user_id, purpose, file_name, content_type, size_bytes, status, object_key, final_object_key)
       VALUES ($1, $2, $3, 'PURCHASE_DOCUMENT', 'inv.pdf', 'application/pdf', 1024, 'PENDING_ATTACH', $4, $5)`,
      [docId, h.seed.organizationId, h.it1.appUserId, `documents/pd/${docId}.pdf`, `documents/pd/${docId}.pdf`],
    );
    const next = ++seq;
    const servicePeriodMonth = addMonths(`${h.today().slice(0, 7)}-01`, -(next - 1)).slice(0, 7);
    const res = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        subscriptionId,
        vendorInvoiceNumber: `SIGN-INT-${next}`,
        issuedOn: h.today(),
        servicePeriodMonth,
        quantity: 10,
        unitPriceOriginal: { amount: '100000', currency: 'VND' },
        netAmount: { amount: '1000000' },
        paymentSource: 'COMPANY_CARD',
        documentIds: [docId],
      })
      .expect(201);
    return h.dataOf<{ id: string }>(res).id;
  }

  it('allows at most one open challenge on two concurrent challenge requests (201 + 429)', async () => {
    const invoiceId = await submitInvoice();
    const [a, b] = await Promise.all([
      request(h.server()).post(`/api/v1/purchase-invoices/${invoiceId}/confirmation-challenges`).set(h.as(h.finance)),
      request(h.server()).post(`/api/v1/purchase-invoices/${invoiceId}/confirmation-challenges`).set(h.as(h.finance)),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 429]);
    const limited = a.status === 429 ? a : b;
    expect((limited.body as { error: { code: string } }).error.code).toBe('PURCHASE_INVOICE.SIGNING_CODE_RATE_LIMITED');
    expect(limited.headers['retry-after']).toBeDefined();

    const sentAudits = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM audit_events WHERE action = 'CONFIRMATION.CODE_SENT' AND resource_type = 'PURCHASE_INVOICE' AND resource_id = $1`,
      [invoiceId],
    );
    expect(sentAudits.rows).toHaveLength(1);
  });

  it('VD-8: caps 10 concurrent wrong OTP submissions at 5 attempts with no 500s and locks the challenge', async () => {
    const invoiceId = await submitInvoice();
    const issued = await issueSigningChallenge(h, invoiceId, h.finance);
    const wrongCode = issued.code === '000000' ? '999999' : '000000';
    const replies = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(h.server()).post(`/api/v1/purchase-invoices/${invoiceId}/confirmation`).set(h.as(h.finance)).send({
          challengeId: issued.challengeId,
          code: wrongCode,
          statementVersion: issued.statement.version,
          statementAccepted: true,
        }),
      ),
    );
    expect(replies.every((r) => r.status === 422)).toBe(true);
    const codes = replies.map((r) => (r.body as { error: { code: string } }).error.code);
    expect(codes.filter((c) => c === 'PURCHASE_INVOICE.SIGNING_CODE_INVALID')).toHaveLength(4);
    expect(codes.filter((c) => c === 'PURCHASE_INVOICE.SIGNING_CODE_LOCKED')).toHaveLength(6);

    const rejected = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM audit_events WHERE action = 'CONFIRMATION.CODE_REJECTED' AND resource_type = 'PURCHASE_INVOICE' AND resource_id = $1`,
      [invoiceId],
    );
    expect(rejected.rows).toHaveLength(5);
  });

  it('VD-11: concurrent confirm requests with the same valid code confirm once and reject the second', async () => {
    const invoiceId = await submitInvoice();
    const issued = await issueSigningChallenge(h, invoiceId, h.finance);
    const body = {
      challengeId: issued.challengeId,
      code: issued.code,
      statementVersion: issued.statement.version,
      statementAccepted: true,
    };
    const [a, b] = await Promise.all([
      request(h.server()).post(`/api/v1/purchase-invoices/${invoiceId}/confirmation`).set(h.as(h.finance)).send(body),
      request(h.server()).post(`/api/v1/purchase-invoices/${invoiceId}/confirmation`).set(h.as(h.finance)).send(body),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses[0]).toBe(201);
    expect([409, 422]).toContain(statuses[1]);
    const loser = a.status === 201 ? b : a;
    expect(['PURCHASE_INVOICE.SIGNING_CODE_EXPIRED', 'PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS']).toContain(
      (loser.body as { error: { code: string } }).error.code,
    );

    const uses = await h.ctx.sql.query<{ challenge_id: string }>(
      `SELECT challenge_id FROM confirmation_uses WHERE challenge_id = $1`,
      [issued.challengeId],
    );
    expect(uses.rows).toHaveLength(1);
  });

  it('VD-19c: writes immutable decision record with full email, confirmation_uses with masked email, and enforces append-only guards', async () => {
    const invoiceId = await submitInvoice();
    const signed = await signPurchaseInvoice(h, invoiceId, h.finance);
    expect(signed.status).toBe(201);

    const dec = (
      await h.ctx.sql.query<{ signing_challenge_id: string; verified_email: string }>(
        `SELECT signing_challenge_id, verified_email FROM purchase_invoice_decision_records WHERE purchase_invoice_id = $1`,
        [invoiceId],
      )
    ).rows[0];
    expect(dec.verified_email).toBe(h.finance.email);

    const useRow = (
      await h.ctx.sql.query<{ sent_to_masked: string }>(
        `SELECT sent_to_masked FROM confirmation_uses WHERE challenge_id = $1`,
        [dec.signing_challenge_id],
      )
    ).rows[0];
    expect(useRow.sent_to_masked).toContain('***@');

    await expect(
      h.ctx.sql.query(
        `UPDATE purchase_invoice_decision_records SET statement = 'tampered' WHERE purchase_invoice_id = $1`,
        [invoiceId],
      ),
    ).rejects.toThrow();

    await expect(
      h.ctx.sql.query(
        `INSERT INTO purchase_invoice_exchange_records
           (id, organization_id, purchase_invoice_id, currency, rate, rate_date, source, exchange_rate_id, net_original_minor, card_fee_bp)
         VALUES ($1, $2, $3, 'VND', 1, CURRENT_DATE, 'MANUAL', NULL, 100, 0)`,
        [randomUUID(), h.seed.organizationId, invoiceId],
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      h.ctx.sql.query(
        `INSERT INTO purchase_invoice_exchange_records
           (id, organization_id, purchase_invoice_id, currency, rate, rate_date, source, exchange_rate_id, net_original_minor, card_fee_bp)
         VALUES ($1, $2, $3, 'USD', 25000, CURRENT_DATE, 'RATE_TABLE', NULL, 100, 0)`,
        [randomUUID(), h.seed.organizationId, invoiceId],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
