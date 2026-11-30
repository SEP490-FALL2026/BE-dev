import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.service';
import { SimulatedAiServiceClient } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import { AiServiceDocumentUnreadableError } from '../../../src/modules/ai-assist/ai-service/ai-service.errors';
import { DocumentHarness } from '../../support/document-harness';

const h = new DocumentHarness();
const endpoint = '/api/v1/purchase-invoice-readings';

const setting = (key: string, value: string) =>
  request(h.server())
    .put('/api/v1/operating-parameters/' + key)
    .set('Authorization', 'Bearer ' + h.admin)
    .send({ value });

async function document(sizeBytes: number, owner = h.it1.appUserId) {
  const id = randomUUID();
  const key = 'documents/kept-' + id;
  const body = Buffer.alloc(sizeBytes);
  body.write('%PDF-');
  h.storage.put(key, { contentLength: sizeBytes, contentType: 'application/pdf', content: body });
  await h.ctx.sql.query(
    "INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id) VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'invoice.pdf', 'application/pdf', $3, $4, $5, $6)",
    [id, h.seed.organizationId, sizeBytes, 'documents/new-' + id, key, owner],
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

  const post = (documentId: string) =>
    request(h.server()).post(endpoint).set(h.as(h.it1)).send({ documentId, kind: 'REQUEST' });

  it('rejects a foreign file and an oversized file before starting a reading', async () => {
    await post(await document(1000, h.finance.appUserId)).expect(404);
    await post(await document(5 * 1024 * 1024 + 1)).expect(422);
  });

  it('returns the same reading, and keeps one owner-scoped result', async () => {
    const file = await document(2048);
    const first = h.dataOf<{ readingId: string }>(await post(file).expect(202));
    const second = h.dataOf<{ readingId: string }>(await post(file).expect(202));
    expect(second.readingId).toBe(first.readingId);
    await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
    const result = await request(h.server())
      .get(endpoint + '/' + first.readingId)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf<{ reading: object }>(result).reading).toMatchObject({ status: 'COMPLETED', simulated: true });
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
});
