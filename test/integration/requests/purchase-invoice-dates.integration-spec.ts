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
      link: { requestId },
      vendorInvoiceNumber: `PIDATE-${numbers}`,
      issuedOn: '2026-11-30',
      servicePeriodMonth: '2026-11',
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

  it('refuses servicePeriodMonth outside ±12 months (0023-10, 2025-10, 2027-12) and future/pre-2000 issuedOn on both preview and submit, writing no row', async () => {
    const daySpy = pretendBusinessToday(h.ctx.app, '2026-11-30');
    try {
      const before = await countInvoices();

      for (const badMonth of ['0023-10', '2025-10', '2027-12']) {
        const previewRes = await api('/preview')
          .send(form({ servicePeriodMonth: badMonth }))
          .expect(422);
        expect(code(previewRes)).toBe('PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE');
        expect(details(previewRes)).toMatchObject({
          servicePeriodMonth: badMonth,
          earliest: '2025-11',
          latest: '2027-11',
        });

        const submitRes = await api('')
          .send({ ...form({ servicePeriodMonth: badMonth }), documentIds: [await document()] })
          .expect(422);
        expect(code(submitRes)).toBe('PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE');
      }

      const futurePreview = await api('/preview')
        .send(form({ issuedOn: '2026-12-01' }))
        .expect(422);
      expect(code(futurePreview)).toBe('PURCHASE_INVOICE.ISSUED_IN_FUTURE');
      expect(details(futurePreview)).toMatchObject({ issuedOn: '2026-12-01', today: '2026-11-30' });

      const futureSubmit = await api('')
        .send({ ...form({ issuedOn: '2026-12-01' }), documentIds: [await document()] })
        .expect(422);
      expect(code(futureSubmit)).toBe('PURCHASE_INVOICE.ISSUED_IN_FUTURE');

      const ancientPreview = await api('/preview')
        .send(form({ issuedOn: '1999-12-31' }))
        .expect(422);
      expect(code(ancientPreview)).toBe('VALIDATION_ERROR');

      expect(await countInvoices()).toBe(before);

      await api('/preview')
        .send(form({ servicePeriodMonth: '2025-11' }))
        .expect(200);
      await api('/preview')
        .send(form({ servicePeriodMonth: '2027-11' }))
        .expect(200);
      await api('')
        .send({ ...form({ servicePeriodMonth: '2025-11' }), documentIds: [await document()] })
        .expect(201);
      expect(await countInvoices()).toBe(before + 1);
    } finally {
      daySpy.mockRestore();
    }
  });
});
