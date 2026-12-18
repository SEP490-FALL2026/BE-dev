import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { AnalysisRunService } from '../../src/modules/ai-assist/decision-analysis-model/analysis-run.job';
import { BudgetAttachmentHarness } from '../support/budget-attachment-harness';
import { putOperatingParameter } from '../support/operating-parameter-http';

const h = new BudgetAttachmentHarness();
const FONT_PATH = resolve(__dirname, '../../src/infrastructure/pdf/fonts/NotoSans-Regular.ttf');
const FONT_BYTES = readFileSync(FONT_PATH);

async function buildTextPdf(lines: string[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(FONT_BYTES);
  const page = doc.addPage([595, 842]);
  let y = 780;
  for (const line of lines) {
    page.drawText(line, { x: 48, y, size: 11, font });
    y -= 20;
  }
  return Buffer.from(await doc.save());
}

describe('AI audit live MODEL integration (section E: ceiling, invoice, decision-analysis)', () => {
  const summary: Array<{
    sampleId: string;
    feature: string;
    invocationId: string;
    providerMode: string;
    status: string;
  }> = [];

  const setParam = (key: string, value: string) =>
    putOperatingParameter(h.server(), { Authorization: `Bearer ${h.admin}` }, key, value).expect(200);

  async function attachCeilingPdf(year: number, bytes: Buffer, fileName: string): Promise<string> {
    const declared = await request(h.server())
      .post(`/api/v1/budget-cycles/${year}/attachments`)
      .set(h.as(h.finance))
      .send({ fileName, contentType: 'application/pdf', sizeBytes: bytes.byteLength, purpose: 'CEILING' })
      .expect(201);
    const id = h.dataOf<{ attachment: { id: string } }>(declared).attachment.id;
    await h.putObject(id, { contentLength: bytes.byteLength, contentType: 'application/pdf', content: bytes });
    await h.completeAttachment(id, h.finance).expect(200);
    return id;
  }

  async function uploadInvoicePdf(bytes: Buffer, fileName: string): Promise<string> {
    const id = randomUUID();
    const key = `documents/kept-${id}`;
    h.storage.put(key, { contentLength: bytes.byteLength, contentType: 'application/pdf', content: bytes });
    await h.ctx.sql.query(
      `INSERT INTO document_attachments
         (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', $3, 'application/pdf', $4, $5, $6, $7)`,
      [id, h.seed.organizationId, fileName, bytes.byteLength, `documents/new-${id}`, key, h.it1.appUserId],
    );
    return id;
  }

  beforeAll(async () => {
    const baseUrl = process.env.AI_SERVICE_BASE_URL?.trim();
    const token = process.env.AI_SERVICE_TOKEN?.trim();
    if (!baseUrl || !token) {
      throw new Error(
        'AI_SERVICE_BASE_URL and AI_SERVICE_TOKEN must be set in process.env before running ai-audit-model.ai-audit.ts',
      );
    }

    await h.start({
      env: {
        AI_SERVICE_BASE_URL: baseUrl,
        AI_SERVICE_TOKEN: token,
        AI_ANALYSIS_LOOP_ENABLED: '0',
      },
    });
    await setParam('AI_ENABLED', 'ON');
    await setParam('AI_APPROVER_ASSIST_ENABLED', 'ON');
    await setParam('AI_INVOICE_READING_ENABLED', 'ON');
    await setParam('AI_PROVIDER_MODE', 'MODEL');
  }, 240_000);

  afterAll(async () => {
    if (summary.length > 0) {
      console.log('AI_AUDIT_MODEL_SUMMARY:', JSON.stringify(summary, null, 2));
    }
    await h.stop();
  });

  it('AU-1-01..03: ceiling document reading calls real MODEL and persists COMPLETED invocations and PDF results', async () => {
    const samples = [
      {
        sampleId: 'AU-1-01',
        yearOffset: 31,
        amountText: '1.200.000.000 đồng',
        signedText: '15/01/2027',
      },
      {
        sampleId: 'AU-1-02',
        yearOffset: 32,
        amountText: '1,5 tỷ',
        signedText: 'ngày 20 tháng 01 năm 2027',
      },
      {
        sampleId: 'AU-1-03',
        yearOffset: 33,
        amountText: '2 tỷ 100 triệu',
        signedText: '05/02/2027',
      },
    ];

    for (const item of samples) {
      const year = h.year + item.yearOffset;
      await h.openedCycle(year);
      const pdf = await buildTextPdf([
        'CONG TY CO PHAN ACME VIET NAM',
        `QUYET DINH PHE DUYET TRAN NGAN SACH NAM ${year}`,
        `Dieu 1. Tran ngan sach phan mem nam ${year}: ${item.amountText}.`,
        `Ngay ky: ${item.signedText}.`,
      ]);
      const attachmentId = await attachCeilingPdf(year, pdf, `${item.sampleId}.pdf`);

      const checkRes = await request(h.server())
        .post(`/api/v1/budget-cycles/${year}/ceiling-document-ai-check`)
        .set(h.as(h.finance))
        .expect(200);
      expect(h.dataOf(checkRes)).toMatchObject({ attachmentId, unreadable: false, providerMode: 'MODEL' });

      const inv = await h.ctx.sql.query<{ id: string; provider_mode: string; status: string }>(
        `SELECT id, provider_mode, status
           FROM ai_invocations
          WHERE feature = 'CEILING_DOCUMENT_READING'
            AND source_revision LIKE $1
          ORDER BY created_at DESC
          LIMIT 1`,
        [`CEILING_PDF:${attachmentId}:%`],
      );
      expect(inv.rows).toHaveLength(1);
      expect(inv.rows[0]).toMatchObject({ provider_mode: 'MODEL', status: 'COMPLETED' });

      const cycle = h.dataOf<{
        ceilingDocument: { pdf: { attachmentId: string; unreadable: boolean; providerMode: string | null } | null };
      }>(await request(h.server()).get(`/api/v1/budget-cycles/${year}`).set(h.as(h.finance)).expect(200));
      expect(cycle.ceilingDocument?.pdf).toMatchObject({ attachmentId, unreadable: false, providerMode: 'MODEL' });

      summary.push({
        sampleId: item.sampleId,
        feature: 'CEILING_DOCUMENT_READING',
        invocationId: inv.rows[0].id,
        providerMode: inv.rows[0].provider_mode,
        status: inv.rows[0].status,
      });
    }
  });

  it('AU-2-01..03: invoice reading calls real MODEL and persists COMPLETED invocations and extracted fields', async () => {
    const samples = [
      {
        sampleId: 'AU-2-01',
        invoiceNumber: 'INV-2026-1001',
        issuedOn: '2026-12-01',
        seller: 'Acme Cloud Inc.',
        description: 'Team Plan Annual License',
        qty: '5',
        unitPrice: '100.00',
        subtotal: '500.00',
        tax: '50.00',
        total: '550.00',
      },
      {
        sampleId: 'AU-2-02',
        invoiceNumber: 'INV-2026-1002',
        issuedOn: '2026-12-05',
        seller: 'Northwind Software LLC',
        description: 'Design Studio Seat',
        qty: '3',
        unitPrice: '80.00',
        subtotal: '240.00',
        tax: '24.00',
        total: '264.00',
      },
      {
        sampleId: 'AU-2-03',
        invoiceNumber: 'INV-2026-1003',
        issuedOn: '2026-12-10',
        seller: 'Contoso DevTools Ltd',
        description: 'CI Runner Subscription',
        qty: '2',
        unitPrice: '150.00',
        subtotal: '300.00',
        tax: '30.00',
        total: '330.00',
      },
    ];

    const runner = h.ctx.app.get(AnalysisRunService);

    for (const item of samples) {
      const pdf = await buildTextPdf([
        'INVOICE',
        `Seller: ${item.seller}`,
        `Invoice Number: ${item.invoiceNumber}`,
        `Issue Date: ${item.issuedOn}`,
        'Currency: USD',
        `Description: ${item.description}  Qty: ${item.qty}  Unit Price: ${item.unitPrice}  Amount: ${item.subtotal}`,
        `Subtotal: ${item.subtotal}`,
        `Tax (10%): ${item.tax}`,
        `Total: ${item.total}`,
      ]);
      const documentId = await uploadInvoicePdf(pdf, `${item.sampleId}.pdf`);
      const started = await request(h.server())
        .post('/api/v1/purchase-invoice-readings')
        .set(h.as(h.it1))
        .send({ documentId, kind: 'REQUEST' })
        .expect(202);
      const { readingId } = h.dataOf<{ readingId: string }>(started);

      for (let tick = 0; tick < 10; tick += 1) {
        const ran = await runner.runOnce();
        const check = await h.ctx.sql.query<{ status: string }>(
          'SELECT status FROM purchase_invoice_readings WHERE id = $1',
          [readingId],
        );
        if (check.rows[0]?.status !== 'PENDING' && check.rows[0]?.status !== 'RUNNING') break;
        if (!ran) break;
      }

      const readingRes = await request(h.server())
        .get(`/api/v1/purchase-invoice-readings/${readingId}`)
        .set(h.as(h.it1))
        .expect(200);
      const { reading } = h.dataOf<{
        reading: {
          status: string;
          simulated: boolean;
          result: { fields: Record<string, { value: string | null }> } | null;
        };
      }>(readingRes);
      expect(reading.status).toBe('COMPLETED');
      expect(reading.simulated).toBe(false);
      expect(reading.result).not.toBeNull();
      expect(reading.result?.fields.vendorInvoiceNumber?.value ?? reading.result?.fields.total?.value).not.toBeNull();

      const inv = await h.ctx.sql.query<{ id: string; provider_mode: string; status: string }>(
        `SELECT i.id, i.provider_mode, i.status
           FROM purchase_invoice_readings r
           JOIN ai_invocations i ON i.id = r.invocation_id
          WHERE r.id = $1`,
        [readingId],
      );
      expect(inv.rows).toHaveLength(1);
      expect(inv.rows[0]).toMatchObject({ provider_mode: 'MODEL', status: 'COMPLETED' });

      summary.push({
        sampleId: item.sampleId,
        feature: 'INVOICE_READING',
        invocationId: inv.rows[0].id,
        providerMode: inv.rows[0].provider_mode,
        status: inv.rows[0].status,
      });
    }
  });

  it('AU-3-01..03: access request decision analysis calls real MODEL and persists COMPLETED invocations and readings', async () => {
    const unit = await h.departmentWithHead('AU-E-Model');
    const plan = await h.plan('K5');
    const samples = [
      {
        sampleId: 'AU-3-01',
        reason: 'Prepare quarterly financial reconciliation sheets for Q1 closing and management review.',
      },
      {
        sampleId: 'AU-3-02',
        reason: 'Collaborate on sprint architecture diagrams and onboarding docs for the new backend service.',
      },
      {
        sampleId: 'AU-3-03',
        reason: 'Audit weekly customer support tickets and export SLA metrics for the operations team.',
      },
    ];

    const runner = h.ctx.app.get(AnalysisRunService);

    for (const item of samples) {
      const created = await h.sent(unit.member, plan, { businessReason: item.reason });
      await request(h.server())
        .get(`/api/v1/access-requests/${created.id}/decision-analysis`)
        .set(h.as(unit.head.account))
        .expect(200);

      for (let tick = 0; tick < 10; tick += 1) {
        const ran = await runner.runOnce();
        const check = await h.ctx.sql.query<{ status: string }>(
          'SELECT status FROM request_analyses WHERE subject_id = $1 ORDER BY attempt DESC LIMIT 1',
          [created.id],
        );
        if (check.rows[0]?.status === 'DONE' || check.rows[0]?.status === 'FAILED') break;
        if (!ran) break;
      }

      const doneRes = await request(h.server())
        .get(`/api/v1/access-requests/${created.id}/decision-analysis`)
        .set(h.as(unit.head.account))
        .expect(200);
      expect(h.dataOf<{ analysis: { modelStatus: string; provisional: boolean } }>(doneRes).analysis).toMatchObject({
        modelStatus: 'DONE',
        provisional: false,
      });

      const inv = await h.ctx.sql.query<{ id: string; provider_mode: string; status: string; readings: unknown }>(
        `SELECT i.id, i.provider_mode, i.status, ra.readings
           FROM request_analyses ra
           JOIN ai_invocations i ON i.id = ra.invocation_id
          WHERE ra.subject_id = $1
          ORDER BY ra.attempt DESC
          LIMIT 1`,
        [created.id],
      );
      expect(inv.rows).toHaveLength(1);
      expect(inv.rows[0]).toMatchObject({ provider_mode: 'MODEL', status: 'COMPLETED' });
      expect(inv.rows[0].readings).not.toBeNull();

      summary.push({
        sampleId: item.sampleId,
        feature: 'ACCESS_REQUEST_ANALYSIS',
        invocationId: inv.rows[0].id,
        providerMode: inv.rows[0].provider_mode,
        status: inv.rows[0].status,
      });
    }
  });
});
