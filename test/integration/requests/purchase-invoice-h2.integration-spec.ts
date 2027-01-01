import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { emptyInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { sellerNameField } from '../../../src/modules/ai-assist/invoice-reading/seller-name/invoice-seller-name.policy';
import type {
  PurchaseInvoiceDetailWire,
  PurchaseInvoicePreviewWire,
} from '../../../src/modules/requests/purchase-invoice/purchase-invoice.dto';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { InvoiceHarness } from '../../support/invoice-harness';
import { putOperatingParameter } from '../../support/operating-parameter-http';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';

const h = new InvoiceHarness();

describe('purchase invoice seller name warning (integration; SPEC H2)', () => {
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

  afterEach(async () => {
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_FINANCE_RECONCILIATION_ENABLED',
      'ON',
    ).expect(200);
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  const nextNum = (prefix: string) => `${prefix}-${(seq += 1)}-${randomUUID().slice(0, 6)}`;
  const month = dayOfTestYear('06-01').slice(0, 7);
  const issuedOn = dayOfTestYear('06-05');

  const docId = (appUserId = h.it1.appUserId) =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId,
      purpose: 'PURCHASE_DOCUMENT',
    });

  async function seedReading(
    documentId: string,
    opts: {
      sellerName?: ReturnType<typeof sellerNameField>;
      omitSellerName?: boolean;
      textSource?: 'PDF_TEXT' | 'OCR';
      quantity?: string;
    },
  ) {
    const base = emptyInvoice();
    if (opts.quantity) base.fields.quantity = { status: 'VERIFIED', value: opts.quantity };
    if (!opts.omitSellerName && opts.sellerName !== undefined) {
      base.fields.sellerName = opts.sellerName;
    }
    const stored = {
      ...base,
      textSource: opts.textSource ?? 'PDF_TEXT',
    };
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id, kind, provider_mode, status, fields, finished_at)
       VALUES ($1, $2, $3, $4, 'SUBSCRIPTION', 'MODEL', 'COMPLETED', $5::jsonb, now())`,
      [randomUUID(), h.seed.organizationId, documentId, h.it1.appUserId, JSON.stringify(stored)],
    );
  }

  async function createVendorSub(vendorName: string) {
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: nextNum('H2App'),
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
    const { rows } = await h.ctx.sql.query<{ vendor_id: string }>(
      `SELECT vendor_id::text FROM applications WHERE id = $1::uuid`,
      [appId],
    );
    return { subscriptionId, vendorId: rows[0].vendor_id };
  }

  const formBody = (subscriptionId: string, over: Record<string, unknown> = {}) => ({
    subscriptionId,
    vendorInvoiceNumber: nextNum('INV-H2'),
    issuedOn,
    servicePeriodMonth: month,
    quantity: 2,
    unitPriceOriginal: { amount: '500000', currency: 'VND' },
    netAmount: { amount: '1000000' },
    paymentSource: 'COMPANY_CARD',
    ...over,
  });

  it('VD-H2: flags SELLER_NAME_DIFFERS on preview, submit, and confirm without blocking', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const file = await docId();
    await seedReading(file, {
      sellerName: sellerNameField({ text: 'Figma, Inc.' }, 'Seller: Figma, Inc.', 'PDF_TEXT'),
    });

    const previewRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [file] }))
      .expect(200);
    const preview = h.dataOf<PurchaseInvoicePreviewWire>(previewRes);
    expect(preview.flags).toContain('SELLER_NAME_DIFFERS');
    expect(preview.sellerName).toBe('Figma, Inc.');

    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [file] }))
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBe('Figma, Inc.');

    const confirmedRes = await signPurchaseInvoice(h, submitted.id, h.finance);
    expect(confirmedRes.status).toBe(201);
    const confirmed = h.dataOf<PurchaseInvoiceDetailWire>(confirmedRes);
    expect(confirmed.flags).toContain('SELLER_NAME_DIFFERS');
    expect(confirmed.sellerName).toBe('Figma, Inc.');
  });

  it('VD-H2c: omits flag and keeps sellerName null for NOT_FOUND, NOT_VERBATIM, and legacy reading while keeping other fields', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const cases = [
      { sellerName: sellerNameField(null, 'No seller here', 'PDF_TEXT') },
      { sellerName: sellerNameField({ text: 'Figma, Inc.' }, 'Only Canva here', 'PDF_TEXT') },
      { omitSellerName: true },
    ];
    let lastFile = '';
    for (const c of cases) {
      const file = await docId();
      lastFile = file;
      await seedReading(file, { ...c, quantity: '2' });
      const previewRes = await request(h.server())
        .post('/api/v1/purchase-invoices/subscription/preview')
        .set(h.as(h.it1))
        .send(formBody(subscriptionId, { documentIds: [file] }))
        .expect(200);
      const preview = h.dataOf<PurchaseInvoicePreviewWire>(previewRes);
      expect(preview.flags).not.toContain('SELLER_NAME_DIFFERS');
      expect(preview.sellerName).toBeNull();
    }
    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [lastFile] }))
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).not.toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBeNull();
    const reconRes = await request(h.server())
      .get(`/api/v1/purchase-invoices/${submitted.id}/reconciliation`)
      .set(h.as(h.finance))
      .expect(200);
    const qtyRow = h
      .dataOf<{ reconciliation: { rows: Array<{ field: string; file: unknown }> } }>(reconRes)
      .reconciliation.rows.find((row) => row.field === 'quantity');
    expect(qtyRow?.file).toBe(2);
  });

  it('VD-H2e: keeps submitted flag and sellerName unchanged after vendor rename', async () => {
    const { subscriptionId, vendorId } = await createVendorSub(nextNum('Canva'));
    const file = await docId();
    await seedReading(file, {
      sellerName: sellerNameField({ text: 'Figma' }, 'Seller: Figma', 'PDF_TEXT'),
    });

    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [file] }))
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBe('Figma');

    await h.ctx.sql.query(`UPDATE vendors SET name = 'Figma' WHERE id = $1::uuid`, [vendorId]);

    const detailRes = await request(h.server())
      .get(`/api/v1/purchase-invoices/${submitted.id}`)
      .set(h.as(h.finance))
      .expect(200);
    const detail = h.dataOf<PurchaseInvoiceDetailWire>(detailRes);
    expect(detail.flags).toContain('SELLER_NAME_DIFFERS');
    expect(detail.sellerName).toBe('Figma');
  });

  it('VD-H2f: locks flag and sellerName at submission even when an earlier file finishes reading later', async () => {
    const vendorName = nextNum('Canva');
    const { subscriptionId } = await createVendorSub(vendorName);
    const file1 = await docId();
    const file2 = await docId();
    await seedReading(file2, {
      sellerName: sellerNameField({ text: 'Figma, Inc.' }, 'Seller: Figma, Inc.', 'PDF_TEXT'),
    });

    const submitRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [file1, file2] }))
      .expect(201);
    const submitted = h.dataOf<PurchaseInvoiceDetailWire>(submitRes);
    expect(submitted.flags).toContain('SELLER_NAME_DIFFERS');
    expect(submitted.sellerName).toBe('Figma, Inc.');

    await seedReading(file1, {
      sellerName: sellerNameField({ text: vendorName }, `Seller: ${vendorName}`, 'PDF_TEXT'),
    });

    const detailRes = await request(h.server())
      .get(`/api/v1/purchase-invoices/${submitted.id}`)
      .set(h.as(h.finance))
      .expect(200);
    expect(h.dataOf<PurchaseInvoiceDetailWire>(detailRes).flags).toContain('SELLER_NAME_DIFFERS');
    expect(h.dataOf<PurchaseInvoiceDetailWire>(detailRes).sellerName).toBe('Figma, Inc.');

    const confirmedRes = await signPurchaseInvoice(h, submitted.id, h.finance);
    expect(confirmedRes.status).toBe(201);
    expect(h.dataOf<PurchaseInvoiceDetailWire>(confirmedRes).flags).toContain('SELLER_NAME_DIFFERS');
    expect(h.dataOf<PurchaseInvoiceDetailWire>(confirmedRes).sellerName).toBe('Figma, Inc.');
  });

  it('VD-H2g: skips OCR reading on file 1 and does not fall through past selected file 2 without sellerName', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Canva'));
    const file1Ocr = await docId();
    const file2Pdf = await docId();
    const file3Pdf = await docId();
    // Mark OCR sellerName VERIFIED in stored JSON so only selectReading's OCR filter keeps it excluded.
    await seedReading(file1Ocr, {
      textSource: 'OCR',
      sellerName: { status: 'VERIFIED', value: 'Figma' },
    });
    await seedReading(file2Pdf, {
      textSource: 'PDF_TEXT',
      sellerName: sellerNameField(null, 'No seller', 'PDF_TEXT'),
    });
    await seedReading(file3Pdf, {
      textSource: 'PDF_TEXT',
      sellerName: sellerNameField({ text: 'Other Corp' }, 'Seller: Other Corp', 'PDF_TEXT'),
    });

    const previewRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [file1Ocr, file2Pdf, file3Pdf] }))
      .expect(200);
    const preview = h.dataOf<PurchaseInvoicePreviewWire>(previewRes);
    expect(preview.flags).not.toContain('SELLER_NAME_DIFFERS');
    expect(preview.sellerName).toBeNull();
  });

  it('refuses foreign document on preview without leaking sellerName, handles AI toggle off, stores 200-char/newline name, and blocks DB UPDATE', async () => {
    const { subscriptionId } = await createVendorSub(nextNum('Figma'));

    // Foreign document -> 422 PURCHASE_INVOICE.DOCUMENT_INVALID, no sellerName leak.
    const foreignDoc = await docId(h.finance.appUserId);
    await seedReading(foreignDoc, {
      sellerName: sellerNameField({ text: 'Secret Reseller' }, 'Seller: Secret Reseller', 'PDF_TEXT'),
    });
    const foreignRes = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [foreignDoc] }))
      .expect(422);
    expect((foreignRes.body as { error: { code: string } }).error.code).toBe('PURCHASE_INVOICE.DOCUMENT_INVALID');
    expect(foreignRes.text).not.toContain('Secret Reseller');

    // AI toggle turned off between preview and submit.
    const fileToggle = await docId();
    await seedReading(fileToggle, {
      sellerName: sellerNameField({ text: 'FPT Software' }, 'Seller: FPT Software', 'PDF_TEXT'),
    });
    const preToggle = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [fileToggle] }))
      .expect(200);
    expect(h.dataOf<PurchaseInvoicePreviewWire>(preToggle).flags).toContain('SELLER_NAME_DIFFERS');

    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_FINANCE_RECONCILIATION_ENABLED',
      'OFF',
    ).expect(200);
    const subToggle = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(formBody(subscriptionId, { documentIds: [fileToggle] }))
      .expect(201);
    expect(h.dataOf<PurchaseInvoiceDetailWire>(subToggle).flags).not.toContain('SELLER_NAME_DIFFERS');
    expect(h.dataOf<PurchaseInvoiceDetailWire>(subToggle).sellerName).toBeNull();

    // Re-enable AI and verify 200-char name with newline + purchase_invoices_guard trigger.
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_FINANCE_RECONCILIATION_ENABLED',
      'ON',
    ).expect(200);
    const longName = `Line1\n${'A'.repeat(194)}`;
    expect(longName.length).toBe(200);
    const longDoc = await docId();
    await seedReading(longDoc, {
      sellerName: sellerNameField({ text: longName }, `Seller: ${longName}`, 'PDF_TEXT'),
    });
    const longSub = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(
        formBody(subscriptionId, {
          documentIds: [longDoc],
          servicePeriodMonth: dayOfTestYear('07-01').slice(0, 7),
          issuedOn: dayOfTestYear('07-05'),
        }),
      )
      .expect(201);
    const longInvoice = h.dataOf<PurchaseInvoiceDetailWire>(longSub);
    expect(longInvoice.sellerName).toBe(longName);

    await expect(
      h.ctx.sql.query(`UPDATE purchase_invoices SET seller_name = 'Tampered' WHERE id = $1::uuid`, [longInvoice.id]),
    ).rejects.toThrow(/what a purchase invoice says never changes/i);

    // Reseller invoice (FPT Software selling Figma) is flagged but IT submits and Finance confirms normally.
    const resellerDoc = await docId();
    await seedReading(resellerDoc, {
      sellerName: sellerNameField({ text: 'FPT Software' }, 'Seller: FPT Software', 'PDF_TEXT'),
    });
    const resellerSub = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send(
        formBody(subscriptionId, {
          documentIds: [resellerDoc],
          servicePeriodMonth: dayOfTestYear('08-01').slice(0, 7),
          issuedOn: dayOfTestYear('08-05'),
        }),
      )
      .expect(201);
    const resellerInvoice = h.dataOf<PurchaseInvoiceDetailWire>(resellerSub);
    expect(resellerInvoice.flags).toContain('SELLER_NAME_DIFFERS');
    const resellerConfirmed = await signPurchaseInvoice(h, resellerInvoice.id, h.finance);
    expect(resellerConfirmed.status).toBe(201);
    expect(h.dataOf<PurchaseInvoiceDetailWire>(resellerConfirmed).flags).toContain('SELLER_NAME_DIFFERS');
  });
});
