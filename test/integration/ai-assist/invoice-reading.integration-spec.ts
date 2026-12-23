import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.job';
import { invoiceExtractionResponseV2Schema } from '../../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { SimulatedAiServiceClient } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import {
  AiServiceContextRejectedError,
  AiServiceDocumentUnreadableError,
} from '../../../src/modules/ai-assist/ai-service/ai-service.errors';
import { createActivatedAccount } from '../../support/api-accounts';
import { bodyOf } from '../../support/api-body';
import { DocumentHarness } from '../../support/document-harness';
import { putOperatingParameter } from '../../support/operating-parameter-http';

const h = new DocumentHarness();
const endpoint = '/api/v1/purchase-invoice-readings';

const setting = (key: string, value: string) =>
  putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, key, value);

async function document(sizeBytes: number, owner = h.it1.appUserId, contentType = 'application/pdf') {
  const id = randomUUID();
  const key = 'documents/kept-' + id;
  const body = Buffer.alloc(sizeBytes);
  if (contentType === 'application/pdf') body.write('%PDF-');
  h.storage.put(key, { contentLength: sizeBytes, contentType, content: body });
  await h.ctx.sql.query(
    "INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id) VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', $3, $4, $5, $6, $7, $8)",
    [
      id,
      h.seed.organizationId,
      contentType.replace('application/', 'invoice.').replace('image/', 'invoice.'),
      contentType,
      sizeBytes,
      'documents/new-' + id,
      key,
      owner,
    ],
  );
  return id;
}

describe('invoice reading with an uploaded PDF and a simulated client', () => {
  beforeAll(async () => {
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0' } });
    await setting('AI_ENABLED', 'ON').expect(200);
    await setting('AI_INVOICE_READING_ENABLED', 'ON').expect(200);
    await setting('AI_PROVIDER_MODE', 'SIMULATED').expect(200);
  }, 240000);
  afterAll(async () => h.stop());

  const post = (documentId: string, account = h.it1) =>
    request(h.server()).post(endpoint).set(h.as(account)).send({ documentId, kind: 'REQUEST' });

  it('rejects a foreign file and an oversized file before starting a reading', async () => {
    await post(await document(1000, h.finance.appUserId)).expect(404);
    await post(await document(5 * 1024 * 1024 + 1)).expect(422);
  });

  it('returns the same reading, and keeps one owner-scoped result', async () => {
    const file = await document(2048);
    const responses = await Promise.all([post(file).expect(202), post(file).expect(202)]);
    const [first, second] = responses.map((response) => h.dataOf<{ readingId: string }>(response));
    expect(second.readingId).toBe(first.readingId);
    await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
    const result = await request(h.server())
      .get(endpoint + '/' + first.readingId)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf<{ reading: object }>(result).reading).toMatchObject({ status: 'COMPLETED', simulated: true });

    const stored = await h.ctx.sql.query<{
      invocation_id: string;
      context: Record<string, unknown>;
      prompt_text: string | null;
      raw_response: string | null;
      parsed: unknown;
    }>(
      `SELECT content.invocation_id, content.context, content.prompt_text, content.raw_response, content.parsed
         FROM purchase_invoice_readings AS reading
         JOIN ai_invocation_contents AS content ON content.invocation_id = reading.invocation_id
        WHERE reading.id = $1`,
      [first.readingId],
    );
    const bytes = Buffer.alloc(2048);
    bytes.write('%PDF-');
    const invocationId = stored.rows[0]?.invocation_id;
    expect(invocationId).toEqual(expect.any(String));
    expect(stored.rows).toEqual([
      {
        invocation_id: invocationId,
        context: {
          documentId: file,
          sha256: createHash('sha256').update(bytes).digest('hex'),
          sizeBytes: bytes.length,
        },
        prompt_text: null,
        raw_response: null,
        parsed: null,
      },
    ]);
    const admin = await request(h.server())
      .get(`/api/v1/ai/invocations/${invocationId}/content`)
      .set('Authorization', 'Bearer ' + h.admin)
      .expect(200);
    expect(h.dataOf(admin)).toMatchObject({
      context: stored.rows[0].context,
      promptText: null,
      rawResponse: null,
      parsed: null,
    });
  });

  it('accepts PNG and shows OCR provenance in the reading, while rejecting GIF', async () => {
    const unsupported = await post(await document(1024, h.it1.appUserId, 'image/gif')).expect(404);
    expect(bodyOf(unsupported).error.code).toBe('INVOICE_READING.DOCUMENT_NOT_FOUND');

    const parsedInvoice = invoiceExtractionResponseV2Schema.parse(
      JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
    );
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const ocr = jest.spyOn(client, 'readInvoice').mockResolvedValue({ ...parsedInvoice, textSource: 'OCR' });
    try {
      const created = h.dataOf<{ readingId: string }>(
        await post(await document(1024, h.it1.appUserId, 'image/png')).expect(202),
      );
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
      const result = await request(h.server())
        .get(endpoint + '/' + created.readingId)
        .set(h.as(h.it1))
        .expect(200);
      const reading = h.dataOf<{ reading: object }>(result).reading;
      expect(reading).toMatchObject({
        status: 'COMPLETED',
        textSource: 'OCR',
        simulated: true,
        result: { fields: { unitPriceOriginal: { status: 'NEEDS_CHECK', value: '12' } } },
      });
      expect(JSON.stringify(reading)).not.toContain('VERIFIED');
    } finally {
      ocr.mockRestore();
    }
  });

  it('turns DOCUMENT_UNREADABLE into a terminal NOT_READABLE result', async () => {
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const unreadable = jest.spyOn(client, 'readInvoice').mockRejectedValueOnce(new AiServiceDocumentUnreadableError());
    try {
      const created = h.dataOf<{ readingId: string }>(await post(await document(1000)).expect(202));
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
      const result = await request(h.server())
        .get(endpoint + '/' + created.readingId)
        .set(h.as(h.it1))
        .expect(200);
      expect(h.dataOf<{ reading: object }>(result).reading).toMatchObject({ status: 'NOT_READABLE', result: null });
    } finally {
      unreadable.mockRestore();
    }
  });

  it('accepts a new POST after a permanent failure and preserves the original failed reading', async () => {
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const reject = jest
      .spyOn(client, 'readInvoice')
      .mockRejectedValueOnce(new AiServiceContextRejectedError(400, 'CONTEXT_INVALID'));
    try {
      const file = await document(2048);
      const original = h.dataOf<{ readingId: string }>(await post(file).expect(202));
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
      const next = h.dataOf<{ readingId: string }>(await post(file).expect(202));
      expect(next.readingId).not.toBe(original.readingId);
      const failed = await request(h.server())
        .get(endpoint + '/' + original.readingId)
        .set(h.as(h.it1))
        .expect(200);
      expect(h.dataOf<{ reading: object }>(failed).reading).toMatchObject({
        id: original.readingId,
        status: 'FAILED',
        errorCode: 'AI.INTERNAL_ERROR',
      });
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
    } finally {
      reject.mockRestore();
    }
  });

  it.each([1, 2])('accepts a new POST after an unpaired transient failure at attempt %s', async (attempt) => {
    const file = await document(2048);
    const original = h.dataOf<{ readingId: string }>(await post(file).expect(202));
    await h.ctx.sql.query(
      `UPDATE purchase_invoice_readings
       SET attempt=$2, status='FAILED', error_code='AI.PROVIDER_TIMEOUT', started_at=now(), finished_at=now()
       WHERE id=$1`,
      [original.readingId, attempt],
    );
    const next = h.dataOf<{ readingId: string }>(await post(file).expect(202));
    expect(next.readingId).not.toBe(original.readingId);
    const { rows } = await h.ctx.sql.query('SELECT status, attempt FROM purchase_invoice_readings WHERE id=$1', [
      next.readingId,
    ]);
    expect(rows).toEqual([{ status: 'PENDING', attempt: 1 }]);
    await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
  });

  it('returns 403 on POST when the invoice reading switch is off', async () => {
    await setting('AI_INVOICE_READING_ENABLED', 'OFF').expect(200);
    try {
      expect(bodyOf(await post(await document(1000)).expect(403)).error.code).toBe('AI.DISABLED');
    } finally {
      await setting('AI_INVOICE_READING_ENABLED', 'ON').expect(200);
    }
  });

  it('accepts twenty distinct documents per account and returns 429 for the next POST', async () => {
    const account = await createActivatedAccount(h.ctx, h.seed, {
      code: 'W5A-RATE-IT',
      email: 'w5a-rate-it@acme.vn',
      role: 'IT_ADMIN',
      admin: h.admin,
    });
    for (let submitted = 0; submitted < 20; submitted += 1) {
      await post(await document(1000, account.appUserId), account).expect(202);
    }
    const limited = await post(await document(1000, account.appUserId), account).expect(429);
    expect(bodyOf(limited).error.code).toBe('AI.RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('VD-F19 stores repairs in DB, omits repairs from GET response, and keeps ai_invocation_contents.parsed null', async () => {
    const base = invoiceExtractionResponseV2Schema.parse(
      JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.v2.json', 'utf8')),
    );
    const f3bResponse = {
      ...base,
      textSource: 'PDF_TEXT' as const,
      parsed: {
        sourceText:
          'STT Tên hàng ĐVT Số lượng Đơn giá Thành tiền\n2 Khóa 40 cổng truy cập Bộ 1 2.500.000 2.500.000\nĐơn vị tiền: VND',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'VND' },
          subtotal: null,
          taxTotal: null,
          total: null,
          taxLines: [],
        },
        lines: [
          {
            description: { text: 'Khóa 40 cổng truy cập Bộ 1' },
            quantity: { text: '40' },
            unitPrice: { text: '2.500.000' },
            amount: { text: '2.500.000' },
            period: null,
          },
        ],
      },
    };
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const spy = jest.spyOn(client, 'readInvoice').mockResolvedValue(f3bResponse);
    try {
      await h.ctx.sql.query("DELETE FROM purchase_invoice_readings WHERE status = 'PENDING'");
      const created = h.dataOf<{ readingId: string }>(await post(await document(1024)).expect(202));
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
      const res = await request(h.server())
        .get(endpoint + '/' + created.readingId)
        .set(h.as(h.it1))
        .expect(200);
      const reading = h.dataOf<{ reading: { result: Record<string, unknown> } }>(res).reading;
      expect(reading.result).toMatchObject({
        fields: { quantity: { status: 'NEEDS_CHECK', value: '1', reason: 'AMBIGUOUS' } },
        lines: [
          {
            description: { status: 'NEEDS_CHECK', value: 'Khóa 40 cổng truy cập', reason: 'AMBIGUOUS' },
            quantity: { status: 'NEEDS_CHECK', value: '1', reason: 'AMBIGUOUS' },
          },
        ],
      });
      expect(reading.result).not.toHaveProperty('repairs');

      const dbRows = await h.ctx.sql.query<{ fields: Record<string, unknown>; parsed: unknown }>(
        `SELECT reading.fields, content.parsed
           FROM purchase_invoice_readings AS reading
           JOIN ai_invocation_contents AS content ON content.invocation_id = reading.invocation_id
          WHERE reading.id = $1`,
        [created.readingId],
      );
      expect(dbRows.rows).toHaveLength(1);
      expect(dbRows.rows[0].fields.repairs).toEqual([
        { path: 'lines.0.description', text: 'Khóa 40 cổng truy cập Bộ 1' },
        { path: 'lines.0.quantity', text: '40' },
      ]);
      expect(dbRows.rows[0].parsed).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it('VD-R24 preserves every repairs entry in DB when a COMPLETED reading is retargeted to another target', async () => {
    const base = invoiceExtractionResponseV2Schema.parse(
      JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.v2.json', 'utf8')),
    );
    const f3bResponse = {
      ...base,
      textSource: 'PDF_TEXT' as const,
      parsed: {
        sourceText:
          'STT Tên hàng ĐVT Số lượng Đơn giá Thành tiền\n2 Khóa 40 cổng truy cập Bộ 1 2.500.000 2.500.000\nĐơn vị tiền: VND',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'VND' },
          subtotal: null,
          taxTotal: null,
          total: null,
          taxLines: [],
        },
        lines: [
          {
            description: { text: 'Khóa 40 cổng truy cập Bộ 1' },
            quantity: { text: '40' },
            unitPrice: { text: '2.500.000' },
            amount: { text: '2.500.000' },
            period: null,
          },
        ],
      },
    };
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const spy = jest.spyOn(client, 'readInvoice').mockResolvedValue(f3bResponse);
    try {
      await h.ctx.sql.query("DELETE FROM purchase_invoice_readings WHERE status = 'PENDING'");
      const docId = await document(1024);
      const created = h.dataOf<{ readingId: string }>(await post(docId).expect(202));
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
      const before = await h.ctx.sql.query<{ fields: Record<string, unknown> }>(
        'SELECT fields FROM purchase_invoice_readings WHERE id = $1',
        [created.readingId],
      );
      expect(before.rows[0].fields.repairs).toEqual([
        { path: 'lines.0.description', text: 'Khóa 40 cổng truy cập Bộ 1' },
        { path: 'lines.0.quantity', text: '40' },
      ]);

      const retargeted = h.dataOf<{ readingId: string }>(
        await request(h.server())
          .post(endpoint)
          .set(h.as(h.it1))
          .send({ documentId: docId, kind: 'SUBSCRIPTION' })
          .expect(202),
      );
      expect(retargeted.readingId).toBe(created.readingId);

      const after = await h.ctx.sql.query<{ fields: Record<string, unknown> }>(
        'SELECT fields FROM purchase_invoice_readings WHERE id = $1',
        [created.readingId],
      );
      expect(after.rows[0].fields.repairs).toEqual(before.rows[0].fields.repairs);

      const res = await request(h.server())
        .get(endpoint + '/' + created.readingId)
        .set(h.as(h.it1))
        .expect(200);
      const reading = h.dataOf<{ reading: { result: Record<string, unknown> } }>(res).reading;
      expect(reading.result).not.toHaveProperty('repairs');
    } finally {
      spy.mockRestore();
    }
  });
});
