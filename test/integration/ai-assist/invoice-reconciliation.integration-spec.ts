import { randomUUID } from 'node:crypto';
import request from 'supertest';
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
});
