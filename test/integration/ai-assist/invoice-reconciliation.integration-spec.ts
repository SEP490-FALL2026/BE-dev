import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { emptyInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { InvoiceHarness } from '../../support/invoice-harness';

const h = new InvoiceHarness();
const COMMITTED = 20_000_000;

describe('purchase invoice reconciliation over PostgreSQL', () => {
  let planId: string;
  let vendorId: string;
  let subscriptionId: string;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    subscriptionId = await h.subscription(20, 'K1');
    planId = await h.planOf(subscriptionId);
    vendorId = (await h.vendorOf(planId)).id;
  }, 240000);

  afterAll(async () => h.stop());

  const get = (id: string) =>
    request(h.server()).get(`/api/v1/purchase-invoices/${id}/reconciliation`).set(h.as(h.finance));

  async function insertInvoice(requestId: string | null) {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoices (id, organization_id, link_kind, request_id, subscription_id, vendor_id,
         number, issued_on, service_month, label, quantity, unit_price_original_minor, unit_price_original_currency,
         net_minor, expected_quantity, match_result, payment_source, flags, submitted_by_employee_id, submitted_at)
       VALUES ($1, $2, $3::"PurchaseInvoiceLinkKind", $4, $5, $6, $1::uuid::text, $7, $8, 'NEW_PURCHASE',
         3, 1500, 'USD', 3840000, 2, 'PRICE_QUANTITY_EXCEPTION', 'COMPANY_CARD', ARRAY['OVER_APPROVED'], $9, now())`,
      [
        id,
        h.seed.organizationId,
        requestId ? 'REQUEST' : 'SUBSCRIPTION',
        requestId,
        requestId ? null : subscriptionId,
        vendorId,
        `${h.year}-11-02`,
        `${h.year}-11-01`,
        h.it1.employeeId,
      ],
    );
    return id;
  }

  it('reads the approved quantity and the REQUEST commitment with an empty file column', async () => {
    const unit = await h.departmentWithHead('W5A-B8');
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100_000_000 });
    const requestId = await h.waitingForApprover(unit, planId, { amount: COMMITTED });
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const response = await get(await insertInvoice(requestId)).expect(200);
    const { reconciliation } = h.dataOf<{ reconciliation: { rows: unknown[]; flags: string[] } }>(response);
    expect(reconciliation.flags).toEqual(['OVER_APPROVED']);
    expect(reconciliation.rows).toEqual(
      expect.arrayContaining([
        { field: 'quantity', entered: 3, approved: 2, file: null, mismatch: true, fileMismatch: false },
        {
          field: 'net',
          entered: { amount: '3840000', currency: 'VND' },
          approved: { amount: String(COMMITTED), currency: 'VND' },
          file: null,
          mismatch: false,
          fileMismatch: false,
        },
      ]),
    );
  });

  it('leaves the commitment empty for an invoice linked to a subscription', async () => {
    const response = await get(await insertInvoice(null)).expect(200);
    const { reconciliation } = h.dataOf<{ reconciliation: { rows: unknown[] } }>(response);
    expect(reconciliation.rows).toContainEqual(expect.objectContaining({ field: 'net', approved: null, file: null }));
  });

  it('uses a completed model extraction for the third column even when a newer simulated reading exists', async () => {
    const id = await insertInvoice(null);
    const documentId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes,
                                         object_key, final_object_key, uploaded_by_app_user_id, purchase_invoice_id, attached_at)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'READY', 'invoice.pdf', 'application/pdf', 2048, $3, $4, $5, $6, now())`,
      [documentId, h.seed.organizationId, 'upload/' + documentId, 'kept/' + documentId, h.it1.appUserId, id],
    );
    await h.ctx.sql.query('INSERT INTO purchase_invoice_documents VALUES ($1, $2, 1)', [id, documentId]);
    const insertReading = (mode: 'MODEL' | 'SIMULATED', quantity: string, createdAt: string) => {
      const result = emptyInvoice();
      result.fields.quantity = { status: 'VERIFIED', value: quantity };
      return h.ctx.sql.query(
        `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id,
                                                kind, provider_mode, status, fields, created_at, finished_at)
         VALUES ($1, $2, $3, $4, 'SUBSCRIPTION', $5, 'COMPLETED', $6, $7, $7)`,
        [randomUUID(), h.seed.organizationId, documentId, h.it1.appUserId, mode, result, createdAt],
      );
    };
    const set = (key: string, value: string) =>
      request(h.server())
        .put('/api/v1/operating-parameters/' + key)
        .set('Authorization', 'Bearer ' + h.admin)
        .send({ value, reason: 'test change' });
    const quantityWithFile = async () => {
      const { reconciliation } = h.dataOf<{ reconciliation: { rows: { field: string }[] } }>(await get(id).expect(200));
      return reconciliation.rows.find((row) => row.field === 'quantity');
    };

    await set('AI_ENABLED', 'ON').expect(200);
    await set('AI_FINANCE_RECONCILIATION_ENABLED', 'ON').expect(200);
    await insertReading('SIMULATED', '90', '2026-11-30T10:01:00Z');
    expect(await quantityWithFile()).toMatchObject({
      field: 'quantity',
      entered: 3,
      approved: 2,
      file: null,
      fileMismatch: false,
    });
    await insertReading('MODEL', '4', '2026-11-30T10:00:00Z');
    expect(await quantityWithFile()).toMatchObject({
      field: 'quantity',
      entered: 3,
      approved: 2,
      file: 4,
      mismatch: true,
      fileMismatch: true,
    });
    await set('AI_FINANCE_RECONCILIATION_ENABLED', 'OFF').expect(200);
    expect(await quantityWithFile()).toMatchObject({
      field: 'quantity',
      entered: 3,
      approved: 2,
      file: null,
      fileMismatch: false,
    });
  });
});
