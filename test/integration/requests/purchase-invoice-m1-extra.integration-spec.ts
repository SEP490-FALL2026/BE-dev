import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { PurchaseInvoiceDetailWire } from '../../../src/modules/requests/purchase-invoice/purchase-invoice.dto';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { dayOfTestYear, pretendBusinessToday } from '../../support/pretend-today';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { RenewalHarness } from '../../support/renewal-harness';

const h = new RenewalHarness();

/**
 * Additional integration coverage for Wave 6 Slice M1:
 * `VD-M1f`, `VD-M1h` (seat-purchase half), `VD-M1q`, `VD-M1r`, `VD-M1t`, `VD-M1u`, and `VD-M1v`.
 */
describe('purchase invoice subscription billing extra (integration; SPEC M1)', () => {
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await h.stop();
  });

  const nextNum = (prefix: string) => `${prefix}-${(seq += 1)}-${randomUUID().slice(0, 6)}`;
  const dateOf = (month: number, day: number) =>
    dayOfTestYear(`${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` as `${number}-${number}`);
  const testYear = () => Number(dateOf(1, 1).slice(0, 4));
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
      name: nextNum('M1XApp'),
      kind: 'SAAS',
      vendorName: nextNum('M1XVendor'),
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

  async function subUpdatedAt(subscriptionId: string): Promise<string> {
    const { rows } = await h.ctx.sql.query<{ updated_at: Date }>(
      `SELECT updated_at FROM subscriptions WHERE id = $1::uuid`,
      [subscriptionId],
    );
    return rows[0].updated_at.toISOString();
  }

  async function lineUpdatedAt(lineId: string): Promise<string> {
    const { rows } = await h.ctx.sql.query<{ updated_at: Date }>(
      `SELECT updated_at FROM subscription_lines WHERE id = $1::uuid`,
      [lineId],
    );
    return rows[0].updated_at.toISOString();
  }

  async function insertSeatPurchase(
    lineId: string,
    opts: { quantity: number; purchasedOn: string; obligation: 'WORKING_DAYS' | 'NONE'; dueOn: string | null },
  ): Promise<string> {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO seat_purchases (id, organization_id, subscription_line_id, code, kind, purchased_on, quantity,
         invoice_obligation, invoice_due_on, recorded_by_employee_id)
       VALUES ($1, $2, $3, $4, 'TOP_UP', $5::date, $6, $7, $8::date, $9)`,
      [
        id,
        h.seed.organizationId,
        lineId,
        `MUA-${String(800000 + (seq += 1))}`,
        opts.purchasedOn,
        opts.quantity,
        opts.obligation,
        opts.dueOn,
        h.it1.employeeId,
      ],
    );
    return id;
  }

  async function submitInvoice(
    path: '/subscription' | '/seat-purchase',
    body: Record<string, unknown>,
    expected = 201,
  ) {
    return request(h.server())
      .post(`/api/v1/purchase-invoices${path}`)
      .set(h.as(h.it1))
      .send({
        vendorInvoiceNumber: nextNum('M1X'),
        issuedOn: dateOf(11, 20),
        paymentSource: 'COMPANY_CARD',
        documentIds: [await docId()],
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

  async function savingsOf(renewalId: string) {
    return (
      await h.ctx.sql.query<{ realised_savings_minor: string | null }>(
        `SELECT realised_savings_minor::text FROM subscription_renewals WHERE id = $1::uuid`,
        [renewalId],
      )
    ).rows[0].realised_savings_minor;
  }

  async function setupRenewedMixedPeriod() {
    const restoreRenew = pretendBusinessToday(h.ctx.app, dateOf(10, 20));
    try {
      const { planIds } = await createAppAndPlans(['Standard', 'Premium']);
      const [stdPlanId, prmPlanId] = planIds;
      const oldSubId = await declareSubscription(h.ctx, h.it1.accessToken, {
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 12,
        startDate: `${testYear() - 1}-11-05`,
        endDate: dateOf(11, 4),
        noticeDeadline: dateOf(10, 25),
        autoRenew: true,
        allowsMidTermReduction: false,
        lines: [
          { planId: stdPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 5 },
          { planId: prmPlanId, monthlyUnitPrice: { amount: '800000', currency: 'VND' }, quantity: 5 },
        ],
      });
      await h.ctx.sql.query(`UPDATE subscriptions SET commitment_term_months = 12 WHERE id = $1::uuid`, [oldSubId]);
      // Assign 4 Standard and 5 Premium active seats so the renewal target matches (4, 5).
      const seatCounts: Array<[string, number, string]> = [
        [stdPlanId, 4, 'STD'],
        [prmPlanId, 5, 'PRM'],
      ];
      for (const [planId, count, tag] of seatCounts) {
        for (let i = 0; i < count; i += 1) {
          const employeeId = await h.person(nextNum(`M1U-${tag}-${i}`));
          await h.ctx.sql.query(
            `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
               account_identifier, normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id)
             SELECT gen_random_uuid(), e.organization_id, 'PERSONAL', 'REQUEST', $2, $1, e.id,
                    e.employee_code || '@acme.vn', lower(e.employee_code) || '@acme.vn', $4::date, 'ACTUAL', $5::uuid
               FROM employees e WHERE e.id = $3`,
            [oldSubId, planId, employeeId, `${testYear() - 1}-11-05`, h.it1.appUserId],
          );
        }
      }
      const oldLines = await lineIdsOf(oldSubId);
      const oldStdId = oldLines.get(stdPlanId) ?? '';
      const oldPrmId = oldLines.get(prmPlanId) ?? '';

      const { id: renewalId, nextSubscriptionId } = await h.recordedRenewal({
        subscriptionId: oldSubId,
        lines: [
          { subscriptionLineId: oldStdId, quantity: 4 },
          { subscriptionLineId: oldPrmId, quantity: 5 },
        ],
        outcome: 'AS_DECIDED',
        nextPeriod: {
          billingCycle: 'MONTHLY',
          startDate: dateOf(11, 5),
          endDate: `${testYear() + 1}-11-04`,
          noticeDeadline: `${testYear() + 1}-10-25`,
          autoRenew: true,
          allowsMidTermReduction: false,
          lines: [
            { subscriptionLineId: oldStdId, quantity: 4, monthlyUnitPrice: { amount: '500000', currency: 'VND' } },
            { subscriptionLineId: oldPrmId, quantity: 5, monthlyUnitPrice: { amount: '800000', currency: 'VND' } },
          ],
        },
      });
      const newSubId = nextSubscriptionId as string;
      await h.ctx.sql.query(`UPDATE subscriptions SET commitment_term_months = 12 WHERE id = $1::uuid`, [newSubId]);
      const newLines = await lineIdsOf(newSubId);
      return {
        renewalId,
        newSubId,
        stdLineId: newLines.get(stdPlanId) ?? '',
        prmLineId: newLines.get(prmPlanId) ?? '',
      };
    } finally {
      restoreRenew.mockRestore();
    }
  }

  it('VD-M1f: adds a 0-seat Premium line via API then adds 3 seats; T-1 and T invoices match', async () => {
    const restore10 = pretendBusinessToday(h.ctx.app, dateOf(10, 10));
    let subscriptionId = '';
    try {
      const { planIds } = await createAppAndPlans(['Standard', 'Premium']);
      const [stdPlanId, prmPlanId] = planIds;
      subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 12,
        startDate: dateOf(1, 5),
        endDate: `${testYear() + 1}-01-04`,
        lines: [{ planId: stdPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 5 }],
      });
      const addRes = await request(h.server())
        .post(`/api/v1/subscriptions/${subscriptionId}/lines`)
        .set(h.as(h.it1))
        .send({
          planId: prmPlanId,
          monthlyUnitPrice: { amount: '800000', currency: 'VND' },
          quantity: 0,
          expectedUpdatedAt: await subUpdatedAt(subscriptionId),
        })
        .expect(201);
      const prmLineId = (addRes.body as { data: { id: string } }).data.id;
      await request(h.server())
        .post(`/api/v1/subscription-lines/${prmLineId}/seat-corrections`)
        .set(h.as(h.it1))
        .send({
          delta: 3,
          effectiveOn: dateOf(10, 10),
          note: 'Buy 3 Premium seats',
          evidenceDocumentIds: [await seatDocId()],
          expectedUpdatedAt: await lineUpdatedAt(prmLineId),
        })
        .expect(201);
    } finally {
      restore10.mockRestore();
    }

    const restore11 = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      // C-11: month T-1 billing day (10-05) only has Standard with seats -> unitPriceOriginal required
      const oct = await submitInvoice('/subscription', {
        subscriptionId,
        issuedOn: dateOf(10, 20),
        servicePeriodMonth: monthOf(10),
        quantity: 5,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '2500000' },
      });
      const octId = (oct.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((oct.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, octId, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(octId)).toEqual([]);

      const nov = await submitInvoice('/subscription', {
        subscriptionId,
        servicePeriodMonth: monthOf(11),
        quantity: 8,
        netAmount: { amount: '4900000' },
      });
      const novId = (nov.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((nov.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, novId, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(novId)).toEqual([]);
    } finally {
      restore11.mockRestore();
    }
  });

  it('VD-M1h (seat purchase) & VD-M1t: seat-purchase invoice matches despite original price and rejects blank unitPrice on resubmission', async () => {
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const { planIds } = await createAppAndPlans(['Standard', 'Premium']);
      const [stdPlanId, prmPlanId] = planIds;
      const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 12,
        startDate: dateOf(1, 5),
        endDate: `${testYear() + 1}-01-05`,
        lines: [
          { planId: stdPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 5 },
          { planId: prmPlanId, monthlyUnitPrice: { amount: '800000', currency: 'VND' }, quantity: 5 },
        ],
      });
      await h.ctx.sql.query(
        `UPDATE subscriptions SET original_unit_price_minor = 500000, original_currency = 'VND' WHERE id = $1::uuid`,
        [subscriptionId],
      );
      const prmLineId = (await lineIdsOf(subscriptionId)).get(prmPlanId) ?? '';
      const spId = await insertSeatPurchase(prmLineId, {
        quantity: 1,
        purchasedOn: dateOf(11, 5),
        obligation: 'WORKING_DAYS',
        dueOn: dateOf(11, 15),
      });

      const expectedAmt = '800000';
      await request(h.server())
        .post('/api/v1/purchase-invoices/seat-purchase/preview')
        .set(h.as(h.it1))
        .send({
          subscriptionId,
          seatPurchaseId: spId,
          vendorInvoiceNumber: nextNum('SPV'),
          issuedOn: dateOf(11, 20),
          servicePeriodMonth: monthOf(11),
          quantity: 1,
          unitPriceOriginal: { amount: '800000', currency: 'VND' },
          netAmount: { amount: expectedAmt },
          paymentSource: 'COMPANY_CARD',
        })
        .expect(200);

      const spInv = await submitInvoice('/seat-purchase', {
        subscriptionId,
        seatPurchaseId: spId,
        servicePeriodMonth: monthOf(11),
        quantity: 1,
        unitPriceOriginal: { amount: '800000', currency: 'VND' },
        netAmount: { amount: expectedAmt },
      });
      const spInvData = (spInv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(spInvData.matchResult).toBe('MATCHED');

      // VD-M1t: return and resubmit without unitPriceOriginal -> 422 UNIT_PRICE_REQUIRED
      await request(h.server())
        .post(`/api/v1/purchase-invoices/${spInvData.id}/return`)
        .set(h.as(h.finance))
        .send({ reason: 'Check price' })
        .expect(201);
      const resub = await request(h.server())
        .post(`/api/v1/purchase-invoices/${spInvData.id}/resubmission`)
        .set(h.as(h.it1))
        .send({
          vendorInvoiceNumber: nextNum('SPR'),
          issuedOn: dateOf(11, 20),
          servicePeriodMonth: monthOf(11),
          quantity: 1,
          netAmount: { amount: expectedAmt },
          paymentSource: 'COMPANY_CARD',
          documentIds: [await docId()],
        })
        .expect(422);
      expect(errorCode(resub)).toBe('PURCHASE_INVOICE.UNIT_PRICE_REQUIRED');
    } finally {
      restore.mockRestore();
    }
  });

  it('VD-M1q & VD-M1r: matches member-counted ledger increment and monthly invoicedLater folded purchase', async () => {
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      // VD-M1q: MEMBERS subscription with 5 seats, +1 MEMBER event in T-1 -> month T expects 6 (3.000.000)
      const { planIds } = await createAppAndPlans(['Standard']);
      const stdPlanId = planIds[0];
      const memberSubId = await declareSubscription(h.ctx, h.it1.accessToken, {
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 12,
        startDate: dateOf(1, 5),
        endDate: `${testYear() + 1}-01-04`,
        lines: [{ planId: stdPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 5 }],
      });
      await h.ctx.sql.query(
        `UPDATE subscriptions SET seat_counting = 'MEMBERS', commitment_term_months = 1, renewal_date = $2::date WHERE id = $1::uuid`,
        [memberSubId, `${testYear() + 1}-01-05`],
      );
      const memberLineId = (await lineIdsOf(memberSubId)).get(stdPlanId) ?? '';
      await h.ctx.sql.query(
        `INSERT INTO seat_changes (id, organization_id, subscription_line_id, effective_on, delta, reason, source, basis, recorded_by_employee_id)
         VALUES ($1, $2, $3, $4::date, 1, 'TOP_UP', 'MEMBER', 'NONE', $5)`,
        [randomUUID(), h.seed.organizationId, memberLineId, dateOf(10, 15), h.it1.employeeId],
      );
      const qInv = await submitInvoice('/subscription', {
        subscriptionId: memberSubId,
        servicePeriodMonth: monthOf(11),
        quantity: 6,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '3000000' },
      });
      const qId = (qInv.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((qInv.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, qId, h.finance).then((r) => expect(r.status).toBe(201));

      // VD-M1r: invoicedLater MONTHLY, +2 on 10/10 -> Nov expects 7 seats and 3.500.000 + 1.000.000*(22/31 + 4/30) = 4.343.011
      const { planIds: latePlans } = await createAppAndPlans(['Standard']);
      const lateSubId = await declareSubscription(h.ctx, h.it1.accessToken, {
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 12,
        startDate: dateOf(1, 5),
        endDate: `${testYear() + 1}-01-05`,
        invoicedLater: true,
        lines: [{ planId: latePlans[0], monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 5 }],
      });
      const lateLineId = (await lineIdsOf(lateSubId)).get(latePlans[0]) ?? '';
      await insertSeatPurchase(lateLineId, {
        quantity: 2,
        purchasedOn: dateOf(10, 10),
        obligation: 'NONE',
        dueOn: null,
      });
      await h.ctx.sql.query(
        `INSERT INTO seat_changes (id, organization_id, subscription_line_id, effective_on, delta, reason, source, basis, note, recorded_by_employee_id)
         VALUES ($1, $2, $3, $4::date, 2, 'TOP_UP', 'VENDOR_RECORD', 'NONE', 'late invoice top-up', $5)`,
        [randomUUID(), h.seed.organizationId, lateLineId, dateOf(10, 10), h.it1.employeeId],
      );
      const rInv = await submitInvoice('/subscription', {
        subscriptionId: lateSubId,
        servicePeriodMonth: monthOf(11),
        quantity: 7,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '4343011' },
      });
      const rId = (rInv.body as { data: PurchaseInvoiceDetailWire }).data.id;
      expect((rInv.body as { data: PurchaseInvoiceDetailWire }).data.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, rId, h.finance).then((r) => expect(r.status).toBe(201));
    } finally {
      restore.mockRestore();
    }
  });

  it('VD-M1u: defers realised saving until the other period invoice discrepancy closes', async () => {
    const { renewalId, newSubId, stdLineId, prmLineId } = await setupRenewedMixedPeriod();
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const stdInv = await submitInvoice('/subscription', {
        subscriptionId: newSubId,
        subscriptionLineIds: [stdLineId],
        servicePeriodMonth: monthOf(11),
        quantity: 5,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '2500000' },
      });
      const stdId = (stdInv.body as { data: PurchaseInvoiceDetailWire }).data.id;
      await signPurchaseInvoice(h, stdId, h.finance).then((r) => expect(r.status).toBe(201));
      const [stdCase] = await casesOf(stdId);
      expect(stdCase).toBeDefined();

      const prmInv = await submitInvoice('/subscription', {
        subscriptionId: newSubId,
        subscriptionLineIds: [prmLineId],
        servicePeriodMonth: monthOf(11),
        quantity: 5,
        unitPriceOriginal: { amount: '800000', currency: 'VND' },
        netAmount: { amount: '4000000' },
      });
      await signPurchaseInvoice(h, (prmInv.body as { data: PurchaseInvoiceDetailWire }).data.id, h.finance).then((r) =>
        expect(r.status).toBe(201),
      );
      expect(await savingsOf(renewalId)).toBeNull();

      await request(h.server())
        .post(`/api/v1/invoice-discrepancies/${stdCase.id}/closure`)
        .set(h.as(h.finance))
        .send({ outcome: 'EXPLAINED', reason: 'Vendor adjusted later', differenceAmount: { amount: '500000' } })
        .expect(201);
      expect(await savingsOf(renewalId)).toBe('6000000');
    } finally {
      restore.mockRestore();
    }
  });

  it('VD-M1v: ignores open discrepancy on seat-purchase invoice when recording realised saving', async () => {
    const { renewalId, newSubId, stdLineId } = await setupRenewedMixedPeriod();
    const restore = pretendBusinessToday(h.ctx.app, dateOf(11, 20));
    try {
      const spId = await insertSeatPurchase(stdLineId, {
        quantity: 1,
        purchasedOn: dateOf(11, 10),
        obligation: 'WORKING_DAYS',
        dueOn: dateOf(11, 20),
      });
      const spInv = await submitInvoice('/seat-purchase', {
        subscriptionId: newSubId,
        seatPurchaseId: spId,
        servicePeriodMonth: monthOf(11),
        quantity: 1,
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        netAmount: { amount: '900000' },
      });
      const spInvId = (spInv.body as { data: PurchaseInvoiceDetailWire }).data.id;
      await signPurchaseInvoice(h, spInvId, h.finance).then((r) => expect(r.status).toBe(201));
      expect(await casesOf(spInvId)).toHaveLength(1);

      const periodInv = await submitInvoice('/subscription', {
        subscriptionId: newSubId,
        servicePeriodMonth: monthOf(11),
        quantity: 9,
        netAmount: { amount: '6000000' },
      });
      await signPurchaseInvoice(h, (periodInv.body as { data: PurchaseInvoiceDetailWire }).data.id, h.finance).then(
        (r) => expect(r.status).toBe(201),
      );
      expect(await savingsOf(renewalId)).toBe('6000000');
    } finally {
      restore.mockRestore();
    }
  });
});
