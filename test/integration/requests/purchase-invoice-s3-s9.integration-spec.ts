import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays, type BusinessDate } from '../../../src/core/business-date';
import { addMonths } from '../../../src/core/fiscal-year';
import { nextBillingBoundary, proratedSeatAmount } from '../../../src/core/seat-month-cost';
import { firstOfMonth } from '../../../src/modules/requests/purchase-invoice/labels/purchase-invoice-labels.policy';
import type { PurchaseInvoiceDetailWire } from '../../../src/modules/requests/purchase-invoice/purchase-invoice.dto';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { InvoiceHarness } from '../../support/invoice-harness';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';

const h = new InvoiceHarness();

const ymOf = (date: BusinessDate): string => date.slice(0, 7);
const dayInMonth = (monthStart: BusinessDate, day: number): BusinessDate => {
  const year = Number(monthStart.slice(0, 4));
  const month = Number(monthStart.slice(5, 7));
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${monthStart.slice(0, 7)}-${String(Math.min(day, maxDay)).padStart(2, '0')}`;
};

/**
 * Integration tests for Wave 7D Task 4 (S3, S9) over real PostgreSQL using relative organization dates:
 * - VD-S3a: OUTSIDE_TERM after real cancellation route (`POST /subscription-renewals/cancellations`)
 * - VD-S9a, VD-S9b, VD-S9c, VD-S9e: historical line pricing via `pricesOfMonth` & original-price guard
 * - VD-S9f: startDate billing-grid fallback when `renewalDate` and `endDate` are absent
 */
describe('purchase invoice S3 outside-term after cancel and S9 period pricing (integration, real PostgreSQL)', () => {
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);

  afterAll(async () => {
    await h.stop();
  });

  const nextNum = (prefix: string) => `${prefix}-${(seq += 1)}-${randomUUID().slice(0, 6)}`;

  const docId = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PURCHASE_DOCUMENT',
    });

  async function createK2Plan(prefix: string): Promise<string> {
    const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: nextNum(`${prefix}App`),
      kind: 'SAAS',
      vendorName: nextNum(`${prefix}Vendor`),
      dataSensitivity: 'LOW',
      communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
    });
    return declarePlan(h.ctx, h.it1.accessToken, {
      applicationId,
      name: `${prefix} Plan`,
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
  }

  async function singleLineOf(subscriptionId: string) {
    const { rows } = await h.ctx.sql.query<{ id: string; closed_on: string | null; updated_at: Date }>(
      `SELECT id::text, closed_on::text, updated_at FROM subscription_lines WHERE subscription_id = $1::uuid`,
      [subscriptionId],
    );
    expect(rows).toHaveLength(1);
    return rows[0];
  }

  async function updateLinePrice(lineId: string, amount: string): Promise<void> {
    const { rows } = await h.ctx.sql.query<{ updated_at: Date }>(
      `SELECT updated_at FROM subscription_lines WHERE id = $1::uuid`,
      [lineId],
    );
    await request(h.server())
      .patch(`/api/v1/subscription-lines/${lineId}`)
      .set(h.as(h.it1))
      .send({
        monthlyUnitPrice: { amount, currency: 'VND' },
        expectedUpdatedAt: rows[0].updated_at.toISOString(),
      })
      .expect(200);
  }

  async function submitSubscriptionInvoice(body: Record<string, unknown>, path = '/subscription') {
    const documentId = await docId();
    const res = await request(h.server())
      .post(`/api/v1/purchase-invoices${path}`)
      .set(h.as(h.it1))
      .send({
        vendorInvoiceNumber: nextNum('D7T4'),
        issuedOn: h.today(),
        paymentSource: 'COMPANY_CARD',
        documentIds: [documentId],
        ...body,
      })
      .expect(201);
    return h.dataOf<PurchaseInvoiceDetailWire>(res);
  }

  async function detailOf(invoiceId: string) {
    const res = await request(h.server()).get(`/api/v1/purchase-invoices/${invoiceId}`).set(h.as(h.it1)).expect(200);
    return h.dataOf<PurchaseInvoiceDetailWire>(res);
  }

  async function casesOf(purchaseInvoiceId: string) {
    return (
      await h.ctx.sql.query<{ id: string; state: string; mismatches: string[] }>(
        `SELECT id::text, state, mismatches FROM invoice_discrepancy_cases WHERE purchase_invoice_id = $1::uuid`,
        [purchaseInvoiceId],
      )
    ).rows;
  }

  async function createRepricedMonthlySub(over: { originalPriceMinor?: number } = {}) {
    const curMonthStart = firstOfMonth(h.today());
    const twoMonthsAgoStart = addMonths(curMonthStart, -2);
    const nextMonthStart = addMonths(curMonthStart, 1);
    const planId = await createK2Plan('S9');
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 12,
      startDate: twoMonthsAgoStart,
      renewalDate: nextMonthStart,
      endDate: addDays(addMonths(twoMonthsAgoStart, 12), -1),
      lines: [{ planId, monthlyUnitPrice: { amount: '100000', currency: 'VND' }, quantity: 10 }],
    });
    if (over.originalPriceMinor !== undefined) {
      await h.ctx.sql.query(
        `UPDATE subscriptions SET original_unit_price_minor = $2, original_currency = 'VND' WHERE id = $1::uuid`,
        [subscriptionId, over.originalPriceMinor],
      );
    }
    const line = await singleLineOf(subscriptionId);
    return { subscriptionId, lineId: line.id, curMonthStart, prevMonthStart: addMonths(curMonthStart, -1) };
  }

  it('VD-S3a flags OUTSIDE_TERM for month after cancellation closedOn and keeps the closing month in-term', async () => {
    const planId = await createK2Plan('S3a');
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId,
      kind: 'TERM',
      purchasedQuantity: 10,
      unitPrice: { amount: '100000', currency: 'VND' },
      billingCycle: 'MONTHLY',
      startDate: addDays(h.today(), -60),
      renewalDate: addDays(h.today(), 5),
      autoRenew: true,
      allowsMidTermReduction: false,
    });
    await request(h.server())
      .post('/api/v1/subscription-renewals/cancellations')
      .set(h.as(h.it1))
      .send({
        subscriptionId,
        outcome: 'AS_DECIDED',
        closure: { dataExported: true, adminsTransferred: true },
      })
      .expect(201);

    const line = await singleLineOf(subscriptionId);
    expect(line.closed_on).not.toBeNull();
    const closedMonth = firstOfMonth(line.closed_on as BusinessDate);
    const afterClosedMonth = addMonths(closedMonth, 1);

    const inTerm = await submitSubscriptionInvoice({
      subscriptionId,
      servicePeriodMonth: ymOf(closedMonth),
      quantity: 10,
      unitPriceOriginal: { amount: '100000', currency: 'VND' },
      netAmount: { amount: '1000000' },
    });
    expect(inTerm.flags).not.toContain('OUTSIDE_TERM');

    const outside = await submitSubscriptionInvoice({
      subscriptionId,
      servicePeriodMonth: ymOf(afterClosedMonth),
      quantity: 10,
      unitPriceOriginal: { amount: '100000', currency: 'VND' },
      netAmount: { amount: '1000000' },
    });
    expect(outside.flags).toContain('OUTSIDE_TERM');
  });

  it('VD-S9a and VD-S9b price previous month at 100,000 (signed with no discrepancy) and current month at 120,000 (discrepancy)', async () => {
    const { subscriptionId, lineId, curMonthStart, prevMonthStart } = await createRepricedMonthlySub();
    await updateLinePrice(lineId, '120000');

    // VD-S9a: previous month invoice for 1,000,000 matches historical 10 x 100,000; signing opens no discrepancy case.
    const prevInv = await submitSubscriptionInvoice({
      subscriptionId,
      servicePeriodMonth: ymOf(prevMonthStart),
      quantity: 10,
      unitPriceOriginal: { amount: '100000', currency: 'VND' },
      netAmount: { amount: '1000000' },
    });
    expect(prevInv.matchResult).toBe('MATCHED');
    await signPurchaseInvoice(h, prevInv.id, h.finance).then((r) => expect(r.status).toBe(201));
    const prevSigned = await detailOf(prevInv.id);
    expect(prevSigned.poolExpected).toEqual({ amount: '1000000', currency: 'VND' });
    expect(prevSigned.poolVariance).toEqual({ amount: '0', currency: 'VND' });
    expect(await casesOf(prevInv.id)).toEqual([]);

    // VD-S9b: current month invoice for 1,000,000 expects 1,200,000 and opens a pool variance discrepancy case on sign.
    const curInv = await submitSubscriptionInvoice({
      subscriptionId,
      servicePeriodMonth: ymOf(curMonthStart),
      quantity: 10,
      unitPriceOriginal: { amount: '120000', currency: 'VND' },
      netAmount: { amount: '1000000' },
    });
    await signPurchaseInvoice(h, curInv.id, h.finance).then((r) => expect(r.status).toBe(201));
    const curSigned = await detailOf(curInv.id);
    expect(curSigned.poolExpected).toEqual({ amount: '1200000', currency: 'VND' });
    const curCases = await casesOf(curInv.id);
    expect(curCases).toHaveLength(1);
    expect(curCases[0].mismatches).toContain('EXPECTED_AMOUNT');
  });

  it('VD-S9c prices a previous-month seat purchase at its purchasedOn month price (100,000) after current-month price change', async () => {
    const { subscriptionId, lineId, curMonthStart, prevMonthStart } = await createRepricedMonthlySub();
    const purchasedOn = dayInMonth(prevMonthStart, 15);
    const purchaseId = (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO seat_purchases (id, organization_id, subscription_line_id, code, kind, purchased_on, quantity,
           invoice_obligation, invoice_due_on, recorded_by_employee_id)
         VALUES (gen_random_uuid(), $1, $2, $3, 'TOP_UP', $4::date, 2, 'WORKING_DAYS', $4::date + 7, $5)
         RETURNING id::text`,
        [
          h.seed.organizationId,
          lineId,
          `MUA-${String(900000 + (seq += 1)).padStart(6, '0')}`,
          purchasedOn,
          h.it1.employeeId,
        ],
      )
    ).rows[0].id;
    await updateLinePrice(lineId, '120000');

    const expectedMinor = proratedSeatAmount({
      monthlyMinor: 100_000n,
      seats: 2,
      from: purchasedOn,
      untilExclusive: curMonthStart,
    });
    const inv = await submitSubscriptionInvoice(
      {
        subscriptionId,
        seatPurchaseId: purchaseId,
        servicePeriodMonth: ymOf(curMonthStart),
        quantity: 2,
        unitPriceOriginal: { amount: '100000', currency: 'VND' },
        netAmount: { amount: expectedMinor.toString() },
      },
      '/seat-purchase',
    );
    expect(inv.matchResult).toBe('MATCHED');
    await signPurchaseInvoice(h, inv.id, h.finance).then((r) => expect(r.status).toBe(201));
    const signed = await detailOf(inv.id);
    expect(signed.poolExpected).toEqual({ amount: expectedMinor.toString(), currency: 'VND' });
    expect(await casesOf(inv.id)).toEqual([]);
  });

  it('VD-S9e skips original unit-price comparison for a repriced past month even when original price was updated to 120,000', async () => {
    const { subscriptionId, lineId, prevMonthStart } = await createRepricedMonthlySub({ originalPriceMinor: 120_000 });
    await updateLinePrice(lineId, '120000');

    const inv = await submitSubscriptionInvoice({
      subscriptionId,
      servicePeriodMonth: ymOf(prevMonthStart),
      quantity: 10,
      unitPriceOriginal: { amount: '100000', currency: 'VND' },
      netAmount: { amount: '1000000' },
    });
    expect(inv.matchResult).toBe('MATCHED');
    await signPurchaseInvoice(h, inv.id, h.finance).then((r) => expect(r.status).toBe(201));
    const signed = await detailOf(inv.id);
    expect(signed.poolExpected).toEqual({ amount: '1000000', currency: 'VND' });
    expect(await casesOf(inv.id)).toEqual([]);
  });

  it('VD-S9f computes seat-purchase expected amount from startDate grid when renewalDate and endDate are null', async () => {
    const curMonthStart = firstOfMonth(h.today());
    const prevMonthStart = addMonths(curMonthStart, -1);
    const startDate = dayInMonth(prevMonthStart, 5);
    const purchasedOn = h.today();
    const planId = await createK2Plan('S9f');
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 1,
      startDate,
      lines: [{ planId, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: 5 }],
    });
    await h.ctx.sql.query(`UPDATE subscriptions SET renewal_date = NULL, end_date = NULL WHERE id = $1::uuid`, [
      subscriptionId,
    ]);
    const line = await singleLineOf(subscriptionId);
    const purchaseId = (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO seat_purchases (id, organization_id, subscription_line_id, code, kind, purchased_on, quantity,
           invoice_obligation, invoice_due_on, recorded_by_employee_id)
         VALUES (gen_random_uuid(), $1, $2, $3, 'TOP_UP', $4::date, 2, 'WORKING_DAYS', $4::date + 7, $5)
         RETURNING id::text`,
        [
          h.seed.organizationId,
          line.id,
          `MUA-${String(900000 + (seq += 1)).padStart(6, '0')}`,
          purchasedOn,
          h.it1.employeeId,
        ],
      )
    ).rows[0].id;

    const boundary = nextBillingBoundary({
      billingCycle: 'MONTHLY',
      renewalDate: null,
      endDate: null,
      startDate,
      fromDate: purchasedOn,
    });
    expect(boundary).not.toBeNull();
    const expectedMinor = proratedSeatAmount({
      monthlyMinor: 310_000n,
      seats: 2,
      from: purchasedOn,
      untilExclusive: boundary as BusinessDate,
    });

    const inv = await submitSubscriptionInvoice(
      {
        subscriptionId,
        seatPurchaseId: purchaseId,
        servicePeriodMonth: ymOf(curMonthStart),
        quantity: 2,
        unitPriceOriginal: { amount: '310000', currency: 'VND' },
        netAmount: { amount: expectedMinor.toString() },
      },
      '/seat-purchase',
    );
    expect(inv.flags).not.toContain('NO_EXPECTED_AMOUNT');
    await signPurchaseInvoice(h, inv.id, h.finance).then((r) => expect(r.status).toBe(201));
    const signed = await detailOf(inv.id);
    expect(signed.poolExpected).toEqual({ amount: expectedMinor.toString(), currency: 'VND' });
    expect(signed.poolVariance).toEqual({ amount: '0', currency: 'VND' });
    expect(await casesOf(inv.id)).toEqual([]);
  });
});
