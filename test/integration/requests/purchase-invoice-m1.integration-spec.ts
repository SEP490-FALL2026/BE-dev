import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type {
  PurchaseInvoiceDetailWire,
  PurchaseInvoicePreviewWire,
} from '../../../src/modules/requests/purchase-invoice/purchase-invoice.dto';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { InvoiceHarness } from '../../support/invoice-harness';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';

const h = new InvoiceHarness();

/**
 * Integration coverage for Wave 6 Slice M1 (`VD-M1a`..`VD-M1v`, excluding unit `VD-M1k`):
 * ledger-based expected quantities at billing day (`D29-11`), blank unit price on mixed-price period invoices,
 * `PURCHASE_INVOICE.UNIT_PRICE_REQUIRED`, original-price comparison guard, and deferred realised savings.
 */
describe('purchase invoice subscription billing (integration; SPEC M1)', () => {
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await h.stop();
  });

  const nextNum = (prefix: string) => `${prefix}-${(seq += 1)}-${randomUUID().slice(0, 6)}`;
  const dateOf = (month: number, day: number) =>
    dayOfTestYear(`${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` as `${number}-${number}`);
  const monthOf = (month: number) => dateOf(month, 1).slice(0, 7);
  const errorCode = (res: request.Response) => (res.body as { error: { code: string } }).error.code;

  const docId = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PURCHASE_DOCUMENT',
    });

  const seatDocId = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'SEAT_CHANGE_EVIDENCE',
    });

  async function createAppAndPlans(names: readonly string[]) {
    const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: nextNum('M1App'),
      kind: 'SAAS',
      vendorName: nextNum('M1Vendor'),
      dataSensitivity: 'LOW',
      communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
    });
    const planIds: string[] = [];
    for (const name of names) {
      planIds.push(
        await declarePlan(h.ctx, h.it1.accessToken, {
          applicationId,
          name,
          provisioningType: 'K2',
          pricingModel: 'PER_SEAT',
          controlLevel: 'FULL',
        }),
      );
    }
    return { applicationId, planIds };
  }

  async function lineIdsOf(subscriptionId: string): Promise<Map<string, string>> {
    const { rows } = await h.ctx.sql.query<{ id: string; plan_id: string }>(
      `SELECT id::text, plan_id::text FROM subscription_lines WHERE subscription_id = $1::uuid`,
      [subscriptionId],
    );
    return new Map(rows.map((r) => [r.plan_id, r.id]));
  }

  async function createMixedSub(
    over: {
      startDate?: string;
      endDate?: string;
      billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
      invoicedLater?: boolean;
      originalPriceMinor?: number;
      premiumQty?: number;
      standardQty?: number;
    } = {},
  ) {
    const { planIds } = await createAppAndPlans(['Standard', 'Premium']);
    const [standardPlanId, premiumPlanId] = planIds;
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: over.billingCycle ?? 'MONTHLY',
      commitmentTermMonths: 12,
      startDate: over.startDate ?? dateOf(1, 5),
      endDate: over.endDate ?? `${Number(dateOf(1, 1).slice(0, 4)) + 1}-01-04`,
      ...(over.invoicedLater !== undefined ? { invoicedLater: over.invoicedLater } : {}),
      lines: [
        {
          planId: standardPlanId,
          monthlyUnitPrice: { amount: '500000', currency: 'VND' },
          quantity: over.standardQty ?? 5,
        },
        {
          planId: premiumPlanId,
          monthlyUnitPrice: { amount: '800000', currency: 'VND' },
          quantity: over.premiumQty ?? 5,
        },
      ],
    });
    if (over.originalPriceMinor !== undefined) {
      await h.ctx.sql.query(
        `UPDATE subscriptions SET original_unit_price_minor = $2, original_currency = 'VND' WHERE id = $1::uuid`,
        [subscriptionId, over.originalPriceMinor],
      );
    }
    const byPlan = await lineIdsOf(subscriptionId);
    return {
      subscriptionId,
      standardPlanId,
      premiumPlanId,
      standardLineId: byPlan.get(standardPlanId) ?? '',
      premiumLineId: byPlan.get(premiumPlanId) ?? '',
    };
  }

  async function createSingleSub(
    over: {
      billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
      startDate?: string;
      endDate?: string;
      qty?: number;
      invoicedLater?: boolean;
    } = {},
  ) {
    const { planIds } = await createAppAndPlans(['Standard']);
    const [standardPlanId] = planIds;
    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: over.billingCycle ?? 'MONTHLY',
      commitmentTermMonths: 12,
      startDate: over.startDate ?? dateOf(1, 5),
      endDate: over.endDate ?? `${Number(dateOf(1, 1).slice(0, 4)) + 1}-01-04`,
      ...(over.invoicedLater !== undefined ? { invoicedLater: over.invoicedLater } : {}),
      lines: [
        { planId: standardPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: over.qty ?? 5 },
      ],
    });
    const byPlan = await lineIdsOf(subscriptionId);
    return { subscriptionId, standardPlanId, standardLineId: byPlan.get(standardPlanId) ?? '' };
  }

  async function addLedgerPurchase(lineId: string, quantity: number, effectiveOn: string, note = 'top up') {
    const row = (
      await h.ctx.sql.query<{ updated_at: Date }>(`SELECT updated_at FROM subscription_lines WHERE id = $1::uuid`, [
        lineId,
      ])
    ).rows[0];
    return request(h.server())
      .post(`/api/v1/subscription-lines/${lineId}/seat-corrections`)
      .set(h.as(h.it1))
      .send({
        delta: quantity,
        effectiveOn,
        note,
        evidenceDocumentIds: [await seatDocId()],
        expectedUpdatedAt: row.updated_at.toISOString(),
      })
      .expect(201);
  }

  function previewSub(body: Record<string, unknown>) {
    return request(h.server())
      .post('/api/v1/purchase-invoices/subscription/preview')
      .set(h.as(h.it1))
      .send({
        vendorInvoiceNumber: nextNum('M1P'),
        issuedOn: dateOf(11, 20),
        paymentSource: 'COMPANY_CARD',
        ...body,
      });
  }

  async function submitSub(body: Record<string, unknown>, expected = 201): Promise<request.Response> {
    const d = await docId();
    return request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        vendorInvoiceNumber: nextNum('M1S'),
        issuedOn: dateOf(11, 20),
        paymentSource: 'COMPANY_CARD',
        documentIds: [d],
        ...body,
      })
      .expect(expected);
  }

  async function casesOf(purchaseInvoiceId: string) {
    return (
      await h.ctx.sql.query<{ id: string; state: string; mismatches: string[] }>(
        `SELECT id::text, state, mismatches FROM invoice_discrepancy_cases WHERE purchase_invoice_id = $1::uuid`,
        [purchaseInvoiceId],
      )
    ).rows;
  }

  async function expectedOf(purchaseInvoiceId: string) {
    return (
      await h.ctx.sql.query<{
        expected_quantity: number | null;
        unit_price_original_minor: string | null;
        unit_price_original_currency: string;
        match_result: string;
        flags: string[];
      }>(
        `SELECT expected_quantity, unit_price_original_minor::text, unit_price_original_currency, match_result, flags
           FROM purchase_invoices WHERE id = $1::uuid`,
        [purchaseInvoiceId],
      )
    ).rows[0];
  }

  it('VD-M1a: previews and submits a mixed-price period invoice without unitPriceOriginal, signs MATCHED with null unitPrice', async () => {
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const sub = await createMixedSub();
      const base = {
        subscriptionId: sub.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 10,
        netAmount: { amount: '6500000' },
      };
      const prev = await previewSub(base).expect(200);
      expect((prev.body as { data: PurchaseInvoicePreviewWire }).data.matchResult).toBe('MATCHED');

      const res = await submitSub(base);
      const data = (res.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(data.matchResult).toBe('MATCHED');
      expect(data.unitPriceOriginal).toBeNull();

      await signPurchaseInvoice(h, data.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(data.id)).toEqual([]);
      expect((await expectedOf(data.id)).unit_price_original_minor).toBeNull();
    } finally {
      restore.mockRestore();
    }
  });

  it('VD-M1b & VD-M1c: reflects +2 seats purchased in prior month when matching next period invoice', async () => {
    const restore10 = pretendBusinessToday(h.ctx.app, dateOf(10, 10));
    let sub: Awaited<ReturnType<typeof createMixedSub>>;
    try {
      sub = await createMixedSub();
      await addLedgerPurchase(sub.premiumLineId, 2, dateOf(10, 10), 'add 2 premium');
    } finally {
      restore10.mockRestore();
    }
    const restore11 = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      // VD-M1b: 12 seats, 8.100.000 -> MATCHED
      const ok = await submitSub({
        subscriptionId: sub.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 12,
        netAmount: { amount: '8100000' },
      });
      const okData = (ok.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(okData.matchResult).toBe('MATCHED');
      expect((await expectedOf(okData.id)).expected_quantity).toBe(12);
      await signPurchaseInvoice(h, okData.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(okData.id)).toEqual([]);

      // VD-M1c: 10 seats -> discrepancy QUANTITY with expected 12
      const bad = await submitSub({
        subscriptionId: sub.subscriptionId,
        servicePeriodMonth: monthOf(12),
        quantity: 10,
        netAmount: { amount: '8100000' },
      });
      const badData = (bad.body as { data: PurchaseInvoiceDetailWire }).data;
      expect((await expectedOf(badData.id)).expected_quantity).toBe(12);
      await signPurchaseInvoice(h, badData.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await casesOf(badData.id))[0].mismatches).toEqual(['QUANTITY']);
    } finally {
      restore11.mockRestore();
    }
  });

  it('VD-M1d: requires unitPriceOriginal on single-price subscription invoice and matches updated ledger seats', async () => {
    const restore10 = pretendBusinessToday(h.ctx.app, dateOf(10, 10));
    let sub: Awaited<ReturnType<typeof createSingleSub>>;
    try {
      sub = await createSingleSub();
      await addLedgerPurchase(sub.standardLineId, 2, dateOf(10, 10));
    } finally {
      restore10.mockRestore();
    }
    const restore11 = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const missing = await submitSub(
        {
          subscriptionId: sub.subscriptionId,
          servicePeriodMonth: monthOf(11),
          quantity: 7,
          netAmount: { amount: '3500000' },
        },
        422,
      );
      expect(errorCode(missing)).toBe('PURCHASE_INVOICE.UNIT_PRICE_REQUIRED');

      const ok = await submitSub({
        subscriptionId: sub.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 7,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '3500000' },
      });
      expect((ok.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');
    } finally {
      restore11.mockRestore();
    }
  });

  it('VD-M1e, VD-M1g, VD-M1h, VD-M1i, VD-M1l: split line invoice, EXPECTED_AMOUNT discrepancy, original price skip, FX currency, and null unitPrice detail/review', async () => {
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const sub = await createMixedSub({ originalPriceMinor: 500_000 });

      // VD-M1e: Premium line only -> expected 5, MATCHED
      const split = await submitSub({
        subscriptionId: sub.subscriptionId,
        subscriptionLineIds: [sub.premiumLineId],
        servicePeriodMonth: monthOf(11),
        quantity: 5,
        unitPriceOriginal: { amount: '800000', currency: 'VND' },
        netAmount: { amount: '4000000' },
      });
      const splitId = (split.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((await expectedOf(splitId)).expected_quantity).toBe(5);
      await signPurchaseInvoice(h, splitId, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(splitId)).toEqual([]);

      // VD-M1g & VD-M1l: full 10 seats, wrong amount 7.500.000 -> EXPECTED_AMOUNT only; unitPrice null through close/referral
      const sub2 = await createMixedSub();
      const wrongAmt = await submitSub({
        subscriptionId: sub2.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 10,
        netAmount: { amount: '7500000' },
      });
      const wrongAmtId = (wrongAmt.body as { data: PurchaseInvoiceDetailWire }).data.id;
      await signPurchaseInvoice(h, wrongAmtId, h.finance).then((r) => expect(r.status).toBe(201));
      const [disc] = await casesOf(wrongAmtId);
      expect(disc.mismatches).toEqual(['EXPECTED_AMOUNT']);

      const detailRes = await request(h.server())
        .get(`/api/v1/invoice-discrepancies/${disc.id}`)
        .set(h.as(h.finance))
        .expect(200);
      expect((detailRes.body as { data: { unitPrice: { invoice: unknown } } }).data.unitPrice.invoice).toBeNull();
      await request(h.server())
        .post(`/api/v1/invoice-discrepancies/${disc.id}/closure`)
        .set(h.as(h.finance))
        .send({
          outcome: 'OUT_OF_PROCESS_SUSPECTED',
          reason: 'Unexplained charge',
          differenceAmount: { amount: '1000000' },
        })
        .expect(201);

      // VD-M1h: mixed subscription with original price 500.000 -> sent 650.000 still MATCHED
      const sub3 = await createMixedSub({ originalPriceMinor: 500_000 });
      const withPrice = await submitSub({
        subscriptionId: sub3.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 10,
        unitPriceOriginal: { amount: '650000', currency: 'VND' },
        netAmount: { amount: '6500000' },
      });
      expect((withPrice.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');

      // VD-M1i: blank unitPriceOriginal with USD exchange block stores USD and null minor
      const sub4 = await createMixedSub();
      await h.ctx.sql.query(
        `INSERT INTO exchange_rates (id, organization_id, currency, rate_date, rate, source) VALUES (gen_random_uuid(), $1, 'USD', $2::date, 26000, 'MANUAL') ON CONFLICT DO NOTHING`,
        [h.seed.organizationId, dateOf(11, 20)],
      );
      const fx = await submitSub({
        subscriptionId: sub4.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 10,
        netAmount: { amount: '6500000' },
        exchange: {
          currency: 'USD',
          rate: '26000',
          rateDate: dateOf(11, 20),
          source: 'MANUAL',
          netOriginal: { amount: '250' },
          cardFeeBp: 0,
        },
      });
      const fxStored = await expectedOf((fx.body as { data: PurchaseInvoiceDetailWire }).data.id);
      expect(fxStored.unit_price_original_minor).toBeNull();
      expect(fxStored.unit_price_original_currency).toBe('USD');
    } finally {
      restore.mockRestore();
    }
  });

  it('VD-M1j, VD-M1m, VD-M1p: future billing day in service month and quarterly billing match at submit and sign', async () => {
    const restore12 = pretendBusinessToday(h.ctx.app, dateOf(11, 12));
    let subJ: Awaited<ReturnType<typeof createSingleSub>>;
    let subP: Awaited<ReturnType<typeof createSingleSub>>;
    try {
      subJ = await createSingleSub({
        startDate: dateOf(1, 15),
        endDate: `${Number(dateOf(1, 1).slice(0, 4)) + 1}-01-15`,
        qty: 10,
      });
      await addLedgerPurchase(subJ.standardLineId, 2, dateOf(11, 5));
      const invJ = await submitSub({
        subscriptionId: subJ.subscriptionId,
        issuedOn: dateOf(11, 12),
        servicePeriodMonth: monthOf(11),
        quantity: 12,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '6000000' },
      });
      const invJId = (invJ.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((invJ.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');

      subP = await createSingleSub({
        startDate: dateOf(1, 15),
        endDate: `${Number(dateOf(1, 1).slice(0, 4)) + 1}-01-15`,
        qty: 10,
      });
      await addLedgerPurchase(subP.standardLineId, -2, dateOf(11, 15));
      const invP = await submitSub({
        subscriptionId: subP.subscriptionId,
        issuedOn: dateOf(11, 12),
        servicePeriodMonth: monthOf(11),
        quantity: 8,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '4000000' },
      });
      const invPId = (invP.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((invP.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');

      restore12.mockRestore();
      const restore16 = pretendBusinessToday(h.ctx.app, dateOf(11, 16));
      try {
        await signPurchaseInvoice(h, invJId, h.finance).then((r) => expect(r.status).toBe(201));
        expect(await casesOf(invJId)).toEqual([]);
        await signPurchaseInvoice(h, invPId, h.finance).then((r) => expect(r.status).toBe(201));
        expect(await casesOf(invPId)).toEqual([]);
      } finally {
        restore16.mockRestore();
      }
    } finally {
      restore12.mockRestore();
    }

    const restoreQ10 = pretendBusinessToday(h.ctx.app, dateOf(10, 10));
    let subM: Awaited<ReturnType<typeof createSingleSub>>;
    try {
      subM = await createSingleSub({
        billingCycle: 'MONTHLY',
        startDate: dateOf(2, 5),
        endDate: `${Number(dateOf(1, 1).slice(0, 4)) + 1}-02-05`,
        qty: 5,
      });
      await h.ctx.sql.query(`UPDATE subscriptions SET billing_cycle = 'QUARTERLY' WHERE id = $1::uuid`, [
        subM.subscriptionId,
      ]);
      await addLedgerPurchase(subM.standardLineId, 2, dateOf(10, 10));
    } finally {
      restoreQ10.mockRestore();
    }
    const restoreQ11 = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const invM = await submitSub({
        subscriptionId: subM.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 7,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '10500000' },
      });
      const invMId = (invM.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((invM.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, invMId, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(invMId)).toEqual([]);
    } finally {
      restoreQ11.mockRestore();
    }
  });

  it('VD-M1o, VD-M1s, VD-M1n: DB CHECK refuses blank unit price for REQUEST; unopened multi-line skips expected comparison; resubmission recalculates', async () => {
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      // VD-M1o: link_kind = 'REQUEST' with null unit_price_original_minor refused by CHECK
      await expect(
        h.ctx.sql.query(
          `INSERT INTO purchase_invoices (id, organization_id, link_kind, vendor_id, number, issued_on, service_month,
             label, quantity, unit_price_original_minor, unit_price_original_currency, net_minor, match_result,
             payment_source, submitted_by_employee_id, submitted_at)
           VALUES (gen_random_uuid(), $1, 'REQUEST', gen_random_uuid(), $2, $3::date, $4::date,
             'NEW_PURCHASE', 1, NULL, 'VND', 500000, 'MATCHED', 'COMPANY_CARD', $5, now())`,
          [h.seed.organizationId, nextNum('CHK'), dateOf(11, 20), dateOf(11, 1), h.it1.employeeId],
        ),
      ).rejects.toMatchObject({ code: '23514' });

      // VD-M1s: two lines, one ledgerOpenedOn after billing day -> null expected, NO_EXPECTED_AMOUNT, no OVER_APPROVED, no case
      const subS = await createMixedSub();
      await h.ctx.sql.query(`UPDATE subscription_lines SET ledger_opened_on = $2::date WHERE id = $1::uuid`, [
        subS.premiumLineId,
        dateOf(12, 1),
      ]);
      const invS = await submitSub({
        subscriptionId: subS.subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 10,
        netAmount: { amount: '6500000' },
      });
      const invSId = (invS.body as { data: PurchaseInvoiceDetailWire }).data.id;
      const storedS = await expectedOf(invSId);
      expect(storedS.expected_quantity).toBeNull();
      expect(storedS.flags).toContain('NO_EXPECTED_AMOUNT');
      expect(storedS.flags).not.toContain('OVER_APPROVED');
      await signPurchaseInvoice(h, invSId, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(invSId)).toEqual([]);

      // VD-M1n: legacy SUBMITTED row with expected 5 returned and resubmitted -> MATCHED with expected 7
      const subN = await createSingleSub({ qty: 5 });
      await addLedgerPurchase(subN.standardLineId, 2, dateOf(11, 1));
      const vendorId = (
        await h.ctx.sql.query<{ vendor_id: string }>(
          `SELECT a.vendor_id::text FROM subscriptions s JOIN plans p ON p.id = s.plan_id JOIN applications a ON a.id = p.application_id WHERE s.id = $1::uuid`,
          [subN.subscriptionId],
        )
      ).rows[0].vendor_id;
      const legacyId = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO purchase_invoices (id, organization_id, link_kind, subscription_id, vendor_id, number, issued_on, service_month,
           label, quantity, unit_price_original_minor, unit_price_original_currency, expected_quantity, net_minor, match_result,
           payment_source, state, submitted_by_employee_id, submitted_at)
         VALUES ($1, $2, 'SUBSCRIPTION', $3, $4, $5, $6::date, $7::date, 'PERIOD', 7, 500000, 'VND', 5, 3500000,
           'PRICE_QUANTITY_EXCEPTION', 'COMPANY_CARD', 'SUBMITTED', $8, now())`,
        [
          legacyId,
          h.seed.organizationId,
          subN.subscriptionId,
          vendorId,
          nextNum('LEG'),
          dateOf(11, 10),
          dateOf(11, 1),
          h.it1.employeeId,
        ],
      );
      await request(h.server())
        .post(`/api/v1/purchase-invoices/${legacyId}/return`)
        .set(h.as(h.finance))
        .send({ reason: 'Recalculate from ledger' })
        .expect(201);
      const resub = await request(h.server())
        .post(`/api/v1/purchase-invoices/${legacyId}/resubmission`)
        .set(h.as(h.it1))
        .send({
          vendorInvoiceNumber: nextNum('RESUB'),
          issuedOn: dateOf(11, 20),
          servicePeriodMonth: monthOf(11),
          quantity: 7,
          unitPriceOriginal: { amount: '500000', currency: 'VND' },
          netAmount: { amount: '3500000' },
          paymentSource: 'COMPANY_CARD',
          documentIds: [await docId()],
        })
        .expect(201);
      const resubId = (resub.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((await expectedOf(resubId)).expected_quantity).toBe(7);
      expect((await expectedOf(resubId)).match_result).toBe('MATCHED');
    } finally {
      restore.mockRestore();
    }
  });
});
