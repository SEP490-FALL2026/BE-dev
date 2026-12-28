import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays, type BusinessDate } from '../../../src/core/business-date';
import { isWorkingDay } from '../../../src/core/working-days';
import { emptyInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { FinanceApi } from '../../../src/modules/finance/public/finance.api';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import { PurchaseInvoiceConfirmOverdueService } from '../../../src/modules/requests/purchase-invoice/confirm-due/purchase-invoice-confirm-overdue.service';
import { InvoiceHarness } from '../../support/invoice-harness';
import { putOperatingParameter } from '../../support/operating-parameter-http';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';

const h = new InvoiceHarness();

describe('Purchase invoice one-touch FX, prefill, empty-body confirm, and confirmOverdue (integration; I-3)', () => {
  let subscriptionId: string;
  let financeApi: FinanceApi;
  let operatingParameters: OperatingParametersApi;
  let overdueService: PurchaseInvoiceConfirmOverdueService;
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    subscriptionId = await h.subscription(10, 'K2');
    financeApi = h.ctx.app.get(FinanceApi);
    operatingParameters = h.ctx.app.get(OperatingParametersApi);
    overdueService = h.ctx.app.get(PurchaseInvoiceConfirmOverdueService);
  });

  afterAll(async () => {
    await h.stop();
  });

  async function attachDocument(): Promise<string> {
    const docId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments
         (id, organization_id, uploaded_by_app_user_id, purpose, file_name, content_type, size_bytes, status, object_key, final_object_key)
       VALUES ($1, $2, $3, 'PURCHASE_DOCUMENT', 'inv.pdf', 'application/pdf', 1024, 'PENDING_ATTACH', $4, $5)`,
      [docId, h.seed.organizationId, h.it1.appUserId, `documents/pd/${docId}.pdf`, `documents/pd/${docId}.pdf`],
    );
    return docId;
  }

  it('enforces all 3 FX 422 error codes, persists purchase_invoice_exchange_records, and returns detail.exchange', async () => {
    const today = h.today();
    await financeApi.recordRates(
      [{ organizationId: h.seed.organizationId, currency: 'USD', rateDate: today, rate: '26350' }],
      'VCB',
    );

    const basePayload = async () => ({
      subscriptionId,
      vendorInvoiceNumber: `FX-INT-${++seq}`,
      issuedOn: today,
      servicePeriodMonth: today.slice(0, 7),
      quantity: 10,
      unitPriceOriginal: { amount: '10.00', currency: 'USD' },
      netAmount: { amount: '2700875' },
      paymentSource: 'COMPANY_CARD' as const,
      documentIds: [await attachDocument()],
    });

    // 1) EXCHANGE_CURRENCY_MISMATCH
    const mismatch = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        ...(await basePayload()),
        exchange: {
          currency: 'EUR',
          rate: '28000',
          rateDate: today,
          source: 'MANUAL',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 0,
        },
      })
      .expect(422);
    expect((mismatch.body as { error: { code: string; details: unknown } }).error).toMatchObject({
      code: 'PURCHASE_INVOICE.EXCHANGE_CURRENCY_MISMATCH',
      details: { currency: 'EUR', invoiceCurrency: 'USD' },
    });

    // 2) EXCHANGE_RATE_AFTER_ISSUE
    const tomorrow = addDays(today, 1);
    const afterIssue = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        ...(await basePayload()),
        exchange: {
          currency: 'USD',
          rate: '26350',
          rateDate: tomorrow,
          source: 'MANUAL',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 0,
        },
      })
      .expect(422);
    expect((afterIssue.body as { error: { code: string; details: unknown } }).error).toMatchObject({
      code: 'PURCHASE_INVOICE.EXCHANGE_RATE_AFTER_ISSUE',
      details: { rateDate: tomorrow, issuedOn: today },
    });

    // 3) EXCHANGE_RATE_NOT_IN_TABLE
    const notInTable = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        ...(await basePayload()),
        exchange: {
          currency: 'USD',
          rate: '26999',
          rateDate: today,
          source: 'RATE_TABLE',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 0,
        },
      })
      .expect(422);
    expect((notInTable.body as { error: { code: string; details: unknown } }).error).toMatchObject({
      code: 'PURCHASE_INVOICE.EXCHANGE_RATE_NOT_IN_TABLE',
      details: { currency: 'USD', rateDate: today, tableRate: '26350' },
    });

    // 4) Valid RATE_TABLE submit writes purchase_invoice_exchange_records and returns detail.exchange
    const created = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        ...(await basePayload()),
        exchange: {
          currency: 'USD',
          rate: '26350',
          rateDate: today,
          source: 'RATE_TABLE',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 250,
        },
      })
      .expect(201);
    const invoiceId = h.dataOf<{ id: string }>(created).id;

    const exRows = await h.ctx.sql.query<{
      currency: string;
      source: string;
      exchange_rate_id: string | null;
      net_original_minor: string;
      card_fee_bp: number;
    }>(
      `SELECT currency, source, exchange_rate_id, net_original_minor, card_fee_bp
         FROM purchase_invoice_exchange_records WHERE purchase_invoice_id = $1`,
      [invoiceId],
    );
    expect(exRows.rows).toHaveLength(1);
    expect(exRows.rows[0].currency.trim()).toBe('USD');
    expect(exRows.rows[0].source).toBe('RATE_TABLE');
    expect(exRows.rows[0].exchange_rate_id).not.toBeNull();
    expect(exRows.rows[0].net_original_minor).toBe('10000');
    expect(exRows.rows[0].card_fee_bp).toBe(250);

    const detailRes = await request(h.server())
      .get(`/api/v1/purchase-invoices/${invoiceId}`)
      .set(h.as(h.finance))
      .expect(200);
    const detail = h.dataOf<{ exchange: Record<string, unknown> }>(detailRes);
    expect(detail.exchange).toMatchObject({
      currency: 'USD',
      rate: '26350',
      rateDate: today,
      source: 'RATE_TABLE',
      netOriginal: { amount: '100.00', currency: 'USD' },
      cardFeeBp: 250,
    });

    // 5) Confirming without body returns 422 PURCHASE_INVOICE.STATEMENT_NOT_ACCEPTED, then full OTP sign returns SPEC 4.4 confirmation block
    const noBody = await request(h.server())
      .post(`/api/v1/purchase-invoices/${invoiceId}/confirmation`)
      .set(h.as(h.finance))
      .expect(422);
    expect((noBody.body as { error: { code: string } }).error.code).toBe('PURCHASE_INVOICE.STATEMENT_NOT_ACCEPTED');

    const signed = await signPurchaseInvoice(h, invoiceId, h.finance);
    expect(signed.status).toBe(201);
    const signedData = h.dataOf<{
      confirmation: {
        by: { employeeId: string; fullName: string; employeeCode: string; role: string };
        snapshot: boolean;
        verifiedVia: string | null;
        verifiedEmail: string | null;
      };
    }>(signed);
    expect(signedData.confirmation).toMatchObject({
      by: { employeeId: h.finance.employeeId, role: 'FINANCE' },
      snapshot: true,
      verifiedVia: 'EMAIL_OTP',
    });
    expect(signedData.confirmation.by.fullName.length).toBeGreaterThan(0);
    expect(signedData.confirmation.verifiedEmail).toBeTruthy();
  });

  it('prefills VND netAmount and exchange from the recorded exchange_rates table on GET /purchase-invoice-readings/:id', async () => {
    const today = h.today();
    await financeApi.recordRates(
      [{ organizationId: h.seed.organizationId, currency: 'USD', rateDate: today, rate: '26350' }],
      'VCB',
    );
    const docId = await attachDocument();
    const readingId = randomUUID();
    const result = emptyInvoice();
    result.fields.vendorInvoiceNumber = { status: 'VERIFIED', value: 'USD-PREFILL-01' };
    result.fields.issuedOn = { status: 'VERIFIED', value: today };
    result.fields.currency = { status: 'VERIFIED', value: 'USD' };
    result.fields.subtotal = { status: 'VERIFIED', value: '100.00' };
    result.fields.total = { status: 'VERIFIED', value: '100.00' };
    result.fields.netAmount = { status: 'VERIFIED', value: '100.00' };
    result.fields.taxTotal = { status: 'NOT_FOUND', value: null };
    result.lines = [
      {
        description: { status: 'VERIFIED', value: 'Slack Pro' },
        quantity: { status: 'VERIFIED', value: '10' },
        unitPrice: { status: 'VERIFIED', value: '10.00' },
        amount: { status: 'VERIFIED', value: '100.00' },
        period: { status: 'VERIFIED', value: today.slice(0, 7) },
      },
    ];
    const storedFields = { ...result, subscriptionId };
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoice_readings
         (id, organization_id, document_id, requested_by_app_user_id, kind, provider_mode, status, fields, created_at, finished_at)
       VALUES ($1, $2, $3, $4, 'SUBSCRIPTION', 'SIMULATED', 'COMPLETED', $5, now(), now())`,
      [readingId, h.seed.organizationId, docId, h.it1.appUserId, storedFields],
    );

    const res = await request(h.server())
      .get(`/api/v1/purchase-invoice-readings/${readingId}`)
      .set(h.as(h.it1))
      .expect(200);
    const { reading } = h.dataOf<{
      reading: {
        prefill: {
          body: { netAmount?: { amount: string }; exchange?: Record<string, unknown> };
          exchange: Record<string, unknown> | null;
        };
      };
    }>(res);
    expect(reading.prefill.exchange).toMatchObject({
      currency: 'USD',
      rate: '26350',
      rateDate: today,
      source: 'RATE_TABLE',
    });
    expect(reading.prefill.body.netAmount).toEqual({ amount: '2635000' });
    expect(reading.prefill.body.exchange).toMatchObject({
      currency: 'USD',
      rate: '26350',
      rateDate: today,
      source: 'RATE_TABLE',
      netOriginal: { amount: '100' },
    });
  });

  it('filters confirmOverdue=true/false and sends exactly one PURCHASE_INVOICE_CONFIRM_OVERDUE per Finance user after 2 sweeps when working days change 5 -> 1', async () => {
    const today = h.today();
    const nonWorking = await operatingParameters.getNonWorkingDates(addDays(today, -20), today);
    let cursor: BusinessDate = today;
    let workingSteps = 0;
    while (workingSteps < 2) {
      cursor = addDays(cursor, -1);
      if (isWorkingDay(cursor, nonWorking)) workingSteps += 1;
    }
    const submittedAt = new Date(`${cursor}T04:00:00Z`);

    const subVendor = (
      await h.ctx.sql.query<{ vendor_id: string }>(
        `SELECT a.vendor_id FROM subscriptions s JOIN plans p ON p.id = s.plan_id JOIN applications a ON a.id = p.application_id WHERE s.id = $1`,
        [subscriptionId],
      )
    ).rows[0].vendor_id;

    const overdueInvoiceId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoices
         (id, organization_id, link_kind, subscription_id, vendor_id, number, issued_on, service_month, label,
          quantity, unit_price_original_minor, unit_price_original_currency, net_minor, deductible_tax_minor,
          non_deductible_tax_minor, match_result, payment_source, flags, state, submitted_by_employee_id, submitted_at)
       VALUES ($1, $2, 'SUBSCRIPTION', $3, $4, $5, $6, $7, 'PERIOD',
               10, 100000, 'VND', 1000000, 0, 0, 'MATCHED', 'COMPANY_CARD', ARRAY[]::text[], 'SUBMITTED', $8, $9)`,
      [
        overdueInvoiceId,
        h.seed.organizationId,
        subscriptionId,
        subVendor,
        `OVERDUE-INT-${++seq}`,
        cursor,
        `${today.slice(0, 7)}-01`,
        h.it1.employeeId,
        submittedAt,
      ],
    );

    const listIds = async (flag: 'true' | 'false') => {
      const res = await request(h.server())
        .get(`/api/v1/purchase-invoices?confirmOverdue=${flag}&pageSize=100`)
        .set(h.as(h.finance))
        .expect(200);
      return h.dataOf<{ items: Array<{ id: string; confirmOverdue: boolean }> }>(res).items;
    };

    try {
      // With default 5 working days, 2 working days ago is NOT overdue.
      expect((await listIds('true')).some((i) => i.id === overdueInvoiceId)).toBe(false);
      expect((await listIds('false')).find((i) => i.id === overdueInvoiceId)?.confirmOverdue).toBe(false);

      // Lower PURCHASE_INVOICE_CONFIRM_WORKING_DAYS from 5 -> 1.
      await putOperatingParameter(
        h.server(),
        { Authorization: `Bearer ${h.admin}` },
        'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS',
        1,
      ).expect(200);

      expect((await listIds('true')).find((i) => i.id === overdueInvoiceId)?.confirmOverdue).toBe(true);
      expect((await listIds('false')).some((i) => i.id === overdueInvoiceId)).toBe(false);

      // Two sweeps produce exactly 1 notification per Finance recipient for this invoice.
      const firstSweep = await overdueService.sweep();
      expect(firstSweep.told).toBeGreaterThanOrEqual(1);
      const secondSweep = await overdueService.sweep();
      expect(secondSweep.told).toBe(0);

      const notices = await h.ctx.sql.query<{ recipient_employee_id: string }>(
        `SELECT recipient_employee_id FROM in_app_notifications
          WHERE code = 'PURCHASE_INVOICE_CONFIRM_OVERDUE' AND subject_id = $1`,
        [overdueInvoiceId],
      );
      const recipients = notices.rows.map((r) => r.recipient_employee_id);
      expect(recipients).toContain(h.finance.employeeId);
      expect(new Set(recipients).size).toBe(recipients.length);
    } finally {
      await putOperatingParameter(
        h.server(),
        { Authorization: `Bearer ${h.admin}` },
        'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS',
        5,
      );
    }
  });
});
