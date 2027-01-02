import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { emptyInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { INVOICE_READING_HOURLY_LIMIT } from '../../../src/modules/ai-assist/invoice-reading/invoice-reading.types';
import { AccountRateLimiter } from '../../../src/infrastructure/security/account-rate-limit';
import { createActivatedAccount } from '../../support/api-accounts';
import { bodyOf } from '../../support/api-body';
import { DocumentHarness } from '../../support/document-harness';
import { putOperatingParameter } from '../../support/operating-parameter-http';

const h = new DocumentHarness();
const endpoint = '/api/v1/purchase-invoice-readings';

const setting = (key: string, value: string) =>
  putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, key, value);

async function createDoc(owner = h.it1.appUserId) {
  const id = randomUUID();
  const key = 'documents/kept-' + id;
  const body = Buffer.from('%PDF-1.4\n');
  h.storage.put(key, { contentLength: body.length, contentType: 'application/pdf', content: body });
  await h.ctx.sql.query(
    `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id)
     VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'invoice.pdf', 'application/pdf', $3, $4, $5, $6)`,
    [id, h.seed.organizationId, body.length, 'documents/new-' + id, key, owner],
  );
  return id;
}

async function seedCompletedReading(opts: {
  documentId: string;
  owner?: string;
  kind?: 'REQUEST' | 'SUBSCRIPTION' | 'LICENSE_LOT';
  errorCode?: string | null;
  fields: Record<string, unknown> | null;
}) {
  const id = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id, kind, provider_mode, status, error_code, fields, attempt, created_at, finished_at)
     VALUES ($1, $2, $3, $4, $5, 'SIMULATED', 'COMPLETED', $6, $7::jsonb, 1, now(), now())`,
    [
      id,
      h.seed.organizationId,
      opts.documentId,
      opts.owner ?? h.it1.appUserId,
      opts.kind ?? 'REQUEST',
      opts.errorCode ?? null,
      opts.fields === null ? null : JSON.stringify(opts.fields),
    ],
  );
  return id;
}

describe('Task 7 (S8) re-reading empty completed purchase invoice readings over PostgreSQL (VD-S8a..e)', () => {
  beforeAll(async () => {
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0' } });
    await setting('AI_ENABLED', 'ON').expect(200);
    await setting('AI_INVOICE_READING_ENABLED', 'ON').expect(200);
    await setting('AI_PROVIDER_MODE', 'SIMULATED').expect(200);
  }, 240000);

  afterAll(async () => h.stop());

  const post = (body: Record<string, unknown>, account = h.it1) =>
    request(h.server()).post(endpoint).set(h.as(account)).send(body);

  it('VD-S8a retires COMPLETED reading with AI.OUTPUT_INVALID and queues a new PENDING reading for same target', async () => {
    const docId = await createDoc();
    const oldId = await seedCompletedReading({
      documentId: docId,
      errorCode: 'AI.OUTPUT_INVALID',
      fields: { ...emptyInvoice(), requestId: '00000000-0000-4000-8000-000000000011' },
    });

    const res = await post({
      documentId: docId,
      kind: 'REQUEST',
      requestId: '00000000-0000-4000-8000-000000000011',
    }).expect(202);
    const created = h.dataOf<{ readingId: string; status: string }>(res);
    expect(created.status).toBe('PENDING');
    expect(created.readingId).not.toBe(oldId);

    const oldRow = await h.ctx.sql.query<{ status: string; error_code: string | null }>(
      `SELECT status, error_code FROM purchase_invoice_readings WHERE id = $1`,
      [oldId],
    );
    expect(oldRow.rows[0]).toEqual({ status: 'FAILED', error_code: 'AI.OUTPUT_INVALID' });
  });

  it('VD-S8b retires COMPLETED reading with no errorCode and all-empty fields even when switching target', async () => {
    const docId = await createDoc();
    const oldId = await seedCompletedReading({
      documentId: docId,
      errorCode: null,
      fields: { ...emptyInvoice(), textSource: 'PDF_TEXT', signConflict: true, creditPaper: true },
    });

    const res = await post({
      documentId: docId,
      kind: 'SUBSCRIPTION',
      subscriptionId: '00000000-0000-4000-8000-000000000022',
    }).expect(202);
    const created = h.dataOf<{ readingId: string; status: string }>(res);
    expect(created.status).toBe('PENDING');
    expect(created.readingId).not.toBe(oldId);

    const oldRow = await h.ctx.sql.query<{ status: string; error_code: string | null }>(
      `SELECT status, error_code FROM purchase_invoice_readings WHERE id = $1`,
      [oldId],
    );
    expect(oldRow.rows[0]).toEqual({ status: 'FAILED', error_code: 'AI.OUTPUT_INVALID' });
  });

  it('VD-S8c reuses COMPLETED reading when at least vendorInvoiceNumber has a value', async () => {
    const docId = await createDoc();
    const withNumber = emptyInvoice();
    withNumber.fields.vendorInvoiceNumber = { status: 'VERIFIED', value: 'INV-S8C' };
    const oldId = await seedCompletedReading({
      documentId: docId,
      errorCode: null,
      fields: { ...withNumber },
    });

    const res = await post({ documentId: docId, kind: 'REQUEST' }).expect(202);
    expect(h.dataOf<{ readingId: string; status: string }>(res)).toEqual({
      readingId: oldId,
      status: 'COMPLETED',
    });
  });

  it('VD-S8d returns RATE_LIMITED and leaves the empty COMPLETED reading untouched when hourly quota is exhausted', async () => {
    const limitedIt = await createActivatedAccount(h.ctx, h.seed, {
      code: 'E-S8D',
      email: 's8d-limit@acme.vn',
      role: 'IT_ADMIN',
      admin: h.admin,
    });
    const docId = await createDoc(limitedIt.appUserId);
    const oldId = await seedCompletedReading({
      documentId: docId,
      owner: limitedIt.appUserId,
      errorCode: 'AI.OUTPUT_INVALID',
      fields: { ...emptyInvoice() },
    });

    const limiter = h.ctx.app.get(AccountRateLimiter, { strict: false });
    for (let i = 0; i < INVOICE_READING_HOURLY_LIMIT; i += 1) {
      await limiter.consume({
        bucket: 'ai-invoice-reading',
        appUserId: limitedIt.appUserId,
        limit: INVOICE_READING_HOURLY_LIMIT,
        windowMs: 60 * 60 * 1000,
      });
    }

    const res = await post({ documentId: docId, kind: 'REQUEST' }, limitedIt).expect(429);
    expect(bodyOf(res).error.code).toBe('AI.RATE_LIMITED');

    const oldRow = await h.ctx.sql.query<{ status: string }>(
      `SELECT status FROM purchase_invoice_readings WHERE id = $1`,
      [oldId],
    );
    expect(oldRow.rows[0]?.status).toBe('COMPLETED');
  });

  it('VD-S8e creates exactly one new PENDING reading when two concurrent requests hit an empty COMPLETED reading', async () => {
    const docId = await createDoc();
    const oldId = await seedCompletedReading({
      documentId: docId,
      errorCode: 'AI.OUTPUT_INVALID',
      fields: { ...emptyInvoice() },
    });

    const [r1, r2] = await Promise.all([
      post({ documentId: docId, kind: 'REQUEST' }).expect(202),
      post({ documentId: docId, kind: 'REQUEST' }).expect(202),
    ]);
    const d1 = h.dataOf<{ readingId: string; status: string }>(r1);
    const d2 = h.dataOf<{ readingId: string; status: string }>(r2);
    expect(d1.readingId).not.toBe(oldId);
    expect(d2.readingId).toBe(d1.readingId);
    expect(d1.status).toBe('PENDING');

    const rows = await h.ctx.sql.query<{ id: string; status: string }>(
      `SELECT id, status FROM purchase_invoice_readings WHERE document_id = $1 ORDER BY created_at ASC`,
      [docId],
    );
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows.filter((r) => r.status === 'PENDING')).toHaveLength(1);
    expect(rows.rows.filter((r) => r.status === 'FAILED')).toHaveLength(1);
  });
});
