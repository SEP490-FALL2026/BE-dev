import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addMonths } from '../../../src/core/fiscal-year';
import { InvoiceHarness } from '../../support/invoice-harness';
import { issueSigningChallenge, signPurchaseInvoice } from '../../support/purchase-invoice-signing';

const h = new InvoiceHarness();

describe('Purchase invoice OTP signing concurrency and append-only guards (integration; B7/B8/B9)', () => {
  let subscriptionId: string;
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    subscriptionId = await h.subscription(10, 'K2');
  });

  afterAll(async () => {
    await h.stop();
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
      .post('/api/v1/purchase-invoices')
      .set(h.as(h.it1))
      .send({
        link: { subscriptionId },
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
    const open = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM purchase_invoice_signing_challenges
        WHERE purchase_invoice_id = $1 AND consumed_at IS NULL AND superseded_at IS NULL AND locked_at IS NULL`,
      [invoiceId],
    );
    expect(open.rows).toHaveLength(1);
  });

  it('caps 10 concurrent wrong OTP submissions at 5 attempts with no 500s and locks the challenge (C1)', async () => {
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

    const row = (
      await h.ctx.sql.query<{ attempts: number; locked_at: Date | null }>(
        `SELECT attempts, locked_at FROM purchase_invoice_signing_challenges WHERE id = $1`,
        [issued.challengeId],
      )
    ).rows[0];
    expect(row.attempts).toBe(5);
    expect(row.locked_at).not.toBeNull();
  });

  it('writes immutable decision record, enforces append-only triggers and exchange CHECK constraints', async () => {
    const invoiceId = await submitInvoice();
    const signed = await signPurchaseInvoice(h, invoiceId, h.finance);
    expect(signed.status).toBe(201);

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
