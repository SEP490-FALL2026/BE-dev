import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

const h = new InvoiceHarness();
const M = 1_000_000;

/**
 * Issue-date and service-month bounds of a purchase invoice (S2, Q1 = A):
 * preview and submission both refuse future issue dates, service months outside ±12 months of issuedOn,
 * and issue dates before 2000-01-01, without writing any purchase_invoices row.
 */
describe('purchase invoice date and service-month bounds (integration; Q1 = A)', () => {
  let plan: string;
  let requestId: string;
  let numbers = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    const subscriptionId = await h.subscription(20, 'K1');
    plan = await h.planOf(subscriptionId);
    const unit = await h.departmentWithHead('P-PIDATE');
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100 * M });
    requestId = await h.waitingForApprover(unit, plan, { amount: 20 * M });
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const api = (path: string, account: ApiAccount = h.it1) =>
    request(h.server()).post(`/api/v1/purchase-invoices${path}`).set(h.as(account));

  const document = async (): Promise<string> => {
    const id = randomUUID();
    numbers += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key,
         final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT'::"DocumentPurpose", 'PENDING_ATTACH', 'hoa-don.pdf', 'application/pdf', 1000, $3, $4, $5)`,
      [
        id,
        h.seed.organizationId,
        `documents/pi-date/${numbers}-${id}`,
        `documents/pi-date/kept-${numbers}-${id}`,
        h.it1.appUserId,
      ],
    );

    return id;
  };

  const form = (over: Record<string, unknown> = {}) => {
    numbers += 1;

    return {
      requestId,
      vendorInvoiceNumber: `PIDATE-${numbers}`,
      issuedOn: `${h.year}-11-30`,
      servicePeriodMonth: `${h.year}-11`,
      quantity: 1,
      unitPriceOriginal: { amount: '15', currency: 'USD' },
      netAmount: { amount: '3840000' },
      paymentSource: 'COMPANY_CARD',
      ...over,
    };
  };

  const code = (res: request.Response) => (res.body as { error: { code: string } }).error.code;
  const details = (res: request.Response) =>
    (res.body as { error: { details: Record<string, unknown> } }).error.details;
  const countInvoices = async () =>
    Number(
      (
        await h.ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM purchase_invoices WHERE request_id = $1`, [
          requestId,
        ])
      ).rows[0]?.n ?? 0,
    );

  it('refuses servicePeriodMonth outside ±12 months (0023-10, -13m, +13m) and future/pre-2000 issuedOn on preview, submit, and resubmission without writing rows', async () => {
    const fakeToday = `${h.year}-11-30`;
    const futureDay = `${h.year}-12-01`;
    const earliest = `${h.year - 1}-11`;
    const latest = `${h.year + 1}-11`;
    const tooEarly = `${h.year - 1}-10`;
    const tooLate = `${h.year + 1}-12`;
    const daySpy = pretendBusinessToday(h.ctx.app, fakeToday);
    try {
      const before = await countInvoices();

      for (const badMonth of ['0023-10', tooEarly, tooLate]) {
        const previewRes = await api('/request/preview')
          .send(form({ servicePeriodMonth: badMonth }))
          .expect(422);
        expect(code(previewRes)).toBe('PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE');
        expect(details(previewRes)).toMatchObject({
          servicePeriodMonth: badMonth,
          earliest,
          latest,
        });

        const submitRes = await api('/request')
          .send({ ...form({ servicePeriodMonth: badMonth }), documentIds: [await document()] })
          .expect(422);
        expect(code(submitRes)).toBe('PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE');
      }

      const futurePreview = await api('/request/preview')
        .send(form({ issuedOn: futureDay }))
        .expect(422);
      expect(code(futurePreview)).toBe('PURCHASE_INVOICE.ISSUED_IN_FUTURE');
      expect(details(futurePreview)).toMatchObject({ issuedOn: futureDay, today: fakeToday });

      const futureSubmit = await api('/request')
        .send({ ...form({ issuedOn: futureDay }), documentIds: [await document()] })
        .expect(422);
      expect(code(futureSubmit)).toBe('PURCHASE_INVOICE.ISSUED_IN_FUTURE');

      const ancientPreview = await api('/request/preview')
        .send(form({ issuedOn: '1999-12-31' }))
        .expect(422);
      expect(code(ancientPreview)).toBe('VALIDATION_ERROR');

      expect(await countInvoices()).toBe(before);

      await api('/request/preview')
        .send(form({ servicePeriodMonth: earliest }))
        .expect(200);
      await api('/request/preview')
        .send(form({ servicePeriodMonth: latest }))
        .expect(200);
      const created = h.dataOf<{ id: string }>(
        await api('/request')
          .send({ ...form({ servicePeriodMonth: earliest }), documentIds: [await document()] })
          .expect(201),
      );
      expect(await countInvoices()).toBe(before + 1);

      // Finance returns the invoice; resubmission must enforce the same issue-date and service-month bounds.
      await api(`/${created.id}/return`, h.finance).send({ reason: 'Sai kỳ dịch vụ' }).expect(201);
      const { requestId: _ignoredRequestId, ...resubmitBase } = form({ servicePeriodMonth: '0023-10' });
      void _ignoredRequestId;
      const badResubmit = await api(`/${created.id}/resubmission`)
        .send({ ...resubmitBase, documentIds: [await document()] })
        .expect(422);
      expect(code(badResubmit)).toBe('PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE');

      const futureResubmit = await api(`/${created.id}/resubmission`)
        .send({
          ...resubmitBase,
          issuedOn: futureDay,
          servicePeriodMonth: `${h.year}-11`,
          documentIds: [await document()],
        })
        .expect(422);
      expect(code(futureResubmit)).toBe('PURCHASE_INVOICE.ISSUED_IN_FUTURE');
      expect(await countInvoices()).toBe(before + 1);
    } finally {
      daySpy.mockRestore();
    }
  });
});
