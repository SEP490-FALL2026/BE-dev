import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { invoiceExtractionResponseV2Schema } from '../../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { SimulatedAiServiceClient } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.job';
import { emptyInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { sellerNameField } from '../../../src/modules/ai-assist/invoice-reading/seller-name/invoice-seller-name.policy';
import type {
  PurchaseInvoiceDetailWire,
  PurchaseInvoicePreviewWire,
} from '../../../src/modules/requests/purchase-invoice/purchase-invoice.dto';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence, type EvidenceFixturePurpose } from '../../support/evidence-file';
import { InvoiceHarness } from '../../support/invoice-harness';
import { putOperatingParameter } from '../../support/operating-parameter-http';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';

interface ApiErrorBody {
  error: { code: string; details?: { reason?: string } };
}

interface ReconResponseWire {
  reconciliation: { flags: string[] };
}

interface ListResponseWire {
  items: Array<{ id: string; flags: string[] }>;
}

const h = new InvoiceHarness();

describe('purchase invoice seller name warning R2 (integration; SPEC H2)', () => {
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    pretendBusinessToday(h.ctx.app, dayOfTestYear('12-15'));
    await putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, 'AI_ENABLED', 'ON').expect(200);
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_FINANCE_RECONCILIATION_ENABLED',
      'ON',
    ).expect(200);
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_PROVIDER_MODE',
      'SIMULATED',
    ).expect(200);
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  const nextNum = (prefix: string) => `${prefix}-${(seq += 1)}-${randomUUID().slice(0, 6)}`;
  const month = dayOfTestYear('06-01').slice(0, 7);
  const issuedOn = dayOfTestYear('06-05');

  const docId = (appUserId = h.it1.appUserId, purpose: EvidenceFixturePurpose = 'PURCHASE_DOCUMENT') =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId,
      purpose,
    });

  const seller = (text: string) => sellerNameField({ text }, `Seller: ${text}`, 'PDF_TEXT');

  async function seedReading(documentId: string, sellerText: string) {
    const stored = { ...emptyInvoice(), textSource: 'PDF_TEXT' as const };
    stored.fields.sellerName = seller(sellerText);
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id, kind, provider_mode, status, fields, finished_at)
       VALUES ($1, $2, $3, $4, 'SUBSCRIPTION', 'MODEL', 'COMPLETED', $5::jsonb, now())`,
      [randomUUID(), h.seed.organizationId, documentId, h.it1.appUserId, JSON.stringify(stored)],
    );
  }

  async function createVendorSub(vendorName: string) {
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: nextNum('H2R2App'),
      kind: 'SAAS',
      vendorName,
      dataSensitivity: 'LOW',
      communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
    });
    const planId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: 'Standard',
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 1,
      startDate: dayOfTestYear('01-01'),
      endDate: dayOfTestYear('12-31'),
      lines: [{ planId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 2 }],
    });
    return { subscriptionId };
  }

  const formBody = (subscriptionId: string, over: Record<string, unknown> = {}) => ({
    subscriptionId,
    vendorInvoiceNumber: nextNum('INV-H2R2'),
    issuedOn,
    servicePeriodMonth: month,
    quantity: 2,
    unitPriceOriginal: { amount: '500000', currency: 'VND' },
    netAmount: { amount: '1000000' },
    paymentSource: 'COMPANY_CARD',
    ...over,
  });

  const casesOf = async (id: string) =>
    (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM invoice_discrepancy_cases WHERE purchase_invoice_id = $1::uuid`,
        [id],
      )
    ).rows.length;

  it('VD-H2i: preserves OVER_APPROVED alongside SELLER_NAME_DIFFERS on preview and submit', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const file = await docId();
    await seedReading(file, 'Figma, Inc.');

    const body = formBody(subscriptionId, { netAmount: { amount: '1500000' }, documentIds: [file] });
    const previewRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(body)
      .expect(200);
    const preview = h.dataOf<PurchaseInvoicePreviewWire>(previewRes);
    expect(preview.flags).toContain('OVER_APPROVED');
    expect(preview.flags).toContain('SELLER_NAME_DIFFERS');
    expect(preview.sellerName).toBe('Figma, Inc.');

    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(body)
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).toContain('OVER_APPROVED');
    expect(submitted.flags).toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBe('Figma, Inc.');
  });

  it('VD-H2j: resubmission recomputes sellerName and flag both ways while returned invoice keeps its own', async () => {
    const vendor = nextNum('Canva');
    const { subscriptionId } = await createVendorSub(vendor);

    const f1 = await docId();
    await seedReading(f1, 'Figma, Inc.');
    const first = h.dataOf<PurchaseInvoiceDetailWire>(
      await request(h.server())
        .post('/api/v1/purchase-invoices/subscription')
        .set(h.as(h.it1))
        .send(formBody(subscriptionId, { documentIds: [f1] }))
        .expect(201),
    );
    expect(first.flags).toEqual(['SELLER_NAME_DIFFERS']);
    expect(first.matchResult).toBe('MATCHED');

    await request(h.server())
      .post(`/api/v1/purchase-invoices/${first.id}/return`)
      .set(h.as(h.finance))
      .send({ reason: 'Sai ten nguoi ban tren hoa don' })
      .expect(201);

    const f2 = await docId();
    await seedReading(f2, `${vendor} Pty Ltd`);
    const baseResubmit = {
      vendorInvoiceNumber: nextNum('INV-R'),
      issuedOn,
      servicePeriodMonth: month,
      quantity: 2,
      unitPriceOriginal: { amount: '500000', currency: 'VND' },
      netAmount: { amount: '1000000' },
      paymentSource: 'COMPANY_CARD',
    };
    const second = h.dataOf<PurchaseInvoiceDetailWire>(
      await request(h.server())
        .post(`/api/v1/purchase-invoices/${first.id}/resubmission`)
        .set(h.as(h.it1))
        .send({ ...baseResubmit, documentIds: [f2] })
        .expect(201),
    );
    expect(second.flags).toEqual([]);
    expect(second.sellerName).toBe(`${vendor} Pty Ltd`);

    await request(h.server())
      .post(`/api/v1/purchase-invoices/${second.id}/return`)
      .set(h.as(h.finance))
      .send({ reason: 'Doi chung tu hoa don lan hai' })
      .expect(201);

    const f3 = await docId();
    await seedReading(f3, 'FPT Software');
    const third = h.dataOf<PurchaseInvoiceDetailWire>(
      await request(h.server())
        .post(`/api/v1/purchase-invoices/${second.id}/resubmission`)
        .set(h.as(h.it1))
        .send({ ...baseResubmit, vendorInvoiceNumber: nextNum('INV-R2'), documentIds: [f3] })
        .expect(201),
    );
    expect(third.flags).toEqual(['SELLER_NAME_DIFFERS']);
    expect(third.sellerName).toBe('FPT Software');

    const old = h.dataOf<PurchaseInvoiceDetailWire>(
      await request(h.server()).get(`/api/v1/purchase-invoices/${first.id}`).set(h.as(h.finance)).expect(200),
    );
    expect(old.sellerName).toBe('Figma, Inc.');
    expect(old.flags).toEqual(['SELLER_NAME_DIFFERS']);

    const signed = await signPurchaseInvoice(h, third.id, h.finance);
    expect(signed.status).toBe(201);
    expect(await casesOf(third.id)).toBe(0);

    const list = h.dataOf<ListResponseWire>(
      await request(h.server())
        .get('/api/v1/purchase-invoices')
        .set(h.as(h.finance))
        .query({ pageSize: 100 })
        .expect(200),
    );
    expect(list.items.find((item) => item.id === third.id)?.flags).toEqual(['SELLER_NAME_DIFFERS']);
  });

  it('VD-H2k: preview rejects duplicate, wrong purpose, and already attached files like submit without attaching', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const validFile = await docId();
    const wrongPurposeFile = await docId(h.it1.appUserId, 'PROVISIONING_EVIDENCE');
    await seedReading(validFile, 'Figma, Inc.');

    const dupPreview = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [validFile, validFile] }))
      .expect(422);
    const dupSubmit = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [validFile, validFile] }))
      .expect(422);
    expect((dupPreview.body as ApiErrorBody).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect((dupPreview.body as ApiErrorBody).error.details?.reason).toBe('DUPLICATE');
    expect((dupSubmit.body as ApiErrorBody).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect((dupSubmit.body as ApiErrorBody).error.details?.reason).toBe('DUPLICATE');

    const purposePreview = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [wrongPurposeFile] }))
      .expect(422);
    const purposeSubmit = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [wrongPurposeFile] }))
      .expect(422);
    expect((purposePreview.body as ApiErrorBody).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect((purposePreview.body as ApiErrorBody).error.details?.reason).toBe('PURPOSE_MISMATCH');
    expect((purposeSubmit.body as ApiErrorBody).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect((purposeSubmit.body as ApiErrorBody).error.details?.reason).toBe('PURPOSE_MISMATCH');

    await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [validFile] }))
      .expect(201);

    const nextMonthBody = formBody(subscriptionId, {
      servicePeriodMonth: dayOfTestYear('07-01').slice(0, 7),
      issuedOn: dayOfTestYear('07-05'),
      documentIds: [validFile],
    });
    const attachedPreview = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(nextMonthBody)
      .expect(422);
    const attachedSubmit = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(nextMonthBody)
      .expect(422);
    expect((attachedPreview.body as ApiErrorBody).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect((attachedPreview.body as ApiErrorBody).error.details?.reason).toBe('ALREADY_ATTACHED');
    expect((attachedSubmit.body as ApiErrorBody).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect((attachedSubmit.body as ApiErrorBody).error.details?.reason).toBe('ALREADY_ATTACHED');

    const { rows: attachedRows } = await h.ctx.sql.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM document_attachments WHERE id = $1::uuid AND status = 'READY'`,
      [validFile],
    );
    const { rows: wrongRows } = await h.ctx.sql.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM document_attachments WHERE id = $1::uuid AND status = 'PENDING_ATTACH'`,
      [wrongPurposeFile],
    );
    expect(attachedRows[0].n).toBe(1);
    expect(wrongRows[0].n).toBe(1);
  });

  it('VD-H2l: keeps verbatim sellerName on preview and submit when it matches the vendor', async () => {
    const vendor = nextNum('Atlassian');
    const { subscriptionId } = await createVendorSub(vendor);
    const invoiceSeller = `${vendor} Pty Ltd`;
    const file = await docId();
    await seedReading(file, invoiceSeller);

    const body = formBody(subscriptionId, { documentIds: [file] });
    const previewRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(body)
      .expect(200);
    const preview = h.dataOf<PurchaseInvoicePreviewWire>(previewRes);
    expect(preview.flags).not.toContain('SELLER_NAME_DIFFERS');
    expect(preview.sellerName).toBe(invoiceSeller);

    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(body)
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).not.toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBe(invoiceSeller);
  });

  it('VD-H2d: signs an invoice with all four flags on real PostgreSQL and stores all four in reconciliation_snapshot', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const file = await docId();
    await seedReading(file, 'Figma, Inc.');

    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(
      await request(h.server())
        .post('/api/v1/purchase-invoices/subscription')
        .set(h.as(h.it1))
        .send(formBody(subscriptionId, { documentIds: [file] }))
        .expect(201),
    );
    const fourFlags = ['OVER_APPROVED', 'OUTSIDE_TERM', 'NO_EXPECTED_AMOUNT', 'SELLER_NAME_DIFFERS'];
    await h.ctx.sql.query('ALTER TABLE purchase_invoices DISABLE TRIGGER USER');
    await h.ctx.sql.query(`UPDATE purchase_invoices SET flags = $2::text[] WHERE id = $1::uuid`, [
      submitted.id,
      fourFlags,
    ]);
    await h.ctx.sql.query('ALTER TABLE purchase_invoices ENABLE TRIGGER USER');

    const detail = h.dataOf<PurchaseInvoiceDetailWire>(
      await request(h.server()).get(`/api/v1/purchase-invoices/${submitted.id}`).set(h.as(h.finance)).expect(200),
    );
    expect(detail.flags).toEqual(fourFlags);

    const recon = h.dataOf<ReconResponseWire>(
      await request(h.server())
        .get(`/api/v1/purchase-invoices/${submitted.id}/reconciliation`)
        .set(h.as(h.finance))
        .expect(200),
    );
    expect(recon.reconciliation.flags).toEqual(fourFlags);

    const signed = await signPurchaseInvoice(h, submitted.id, h.finance);
    expect(signed.status).toBe(201);

    const { rows } = await h.ctx.sql.query<{ s: { flags: string[] } }>(
      `SELECT reconciliation_snapshot AS s FROM purchase_invoices WHERE id = $1::uuid`,
      [submitted.id],
    );
    expect(rows[0].s.flags).toEqual(fourFlags);
    expect(await casesOf(submitted.id)).toBe(0);
  });

  it('VD-A2e: keeps SELLER_NAME_DIFFERS and sellerName "Figma, Inc." on preview and submit after two-pass AI reading', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const fileId = randomUUID();
    const key = `documents/kept-${fileId}`;
    const bytes = Buffer.alloc(1024);
    bytes.write('%PDF-');
    h.storage.put(key, { contentLength: bytes.length, contentType: 'application/pdf', content: bytes });
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'invoice.pdf', 'application/pdf', $3, $4, $5, $6)`,
      [fileId, h.seed.organizationId, bytes.length, `documents/new-${fileId}`, key, h.it1.appUserId],
    );

    const base = invoiceExtractionResponseV2Schema.parse(
      JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.json', 'utf8')),
    );
    const makePass = (sellerName: { text: string } | null, vendorInvoiceNumber: { text: string } | null) => ({
      ...base,
      schemaVersion: 'inv-schema-v2' as const,
      textSource: 'PDF_TEXT' as const,
      parsed: {
        sourceText:
          'Seller: Figma, Inc.\nInvoice: INV-A2E\nCurrency: USD\nFigma Seat 1 1,200.00 1,200.00\nTotal 1,200.00',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber,
          issuedOn: null,
          sellerName,
          currency: { text: 'USD' },
          subtotal: { text: '1,200.00' },
          taxTotal: null,
          total: { text: '1,200.00' },
          taxLines: [],
        },
        lines: [
          {
            description: { text: 'Figma Seat' },
            quantity: { text: '1' },
            unitPrice: { text: '1,200.00' },
            amount: { text: '1,200.00' },
            period: null,
          },
        ],
      },
    });
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const spy = jest
      .spyOn(client, 'readInvoice')
      .mockResolvedValueOnce(makePass({ text: 'Figma, Inc.' }, null))
      .mockResolvedValueOnce(makePass(null, { text: 'INV-A2E' }));
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_INVOICE_READING_ENABLED',
      'ON',
    ).expect(200);
    try {
      await request(h.server())
        .post('/api/v1/purchase-invoice-readings')
        .set(h.as(h.it1))
        .send({ documentId: fileId, kind: 'SUBSCRIPTION', subscriptionId })
        .expect(202);
      await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
      await putOperatingParameter(
        h.server(),
        { Authorization: 'Bearer ' + h.admin },
        'AI_INVOICE_READING_ENABLED',
        'OFF',
      ).expect(200);
    }

    const body = formBody(subscriptionId, { documentIds: [fileId] });
    const previewRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(body)
      .expect(200);
    const preview = h.dataOf<PurchaseInvoicePreviewWire>(previewRes);
    expect(preview.flags).toContain('SELLER_NAME_DIFFERS');
    expect(preview.sellerName).toBe('Figma, Inc.');

    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(body)
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBe('Figma, Inc.');
  });
});
