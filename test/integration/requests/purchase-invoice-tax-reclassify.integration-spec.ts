import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { InvoiceHarness } from '../../support/invoice-harness';
import { issueSigningChallenge, signPurchaseInvoice } from '../../support/purchase-invoice-signing';

const h = new InvoiceHarness();
const M = 1_000_000;
const RESTRICT_VIOLATION = '23001';

interface PurchaseInvoiceWire {
  id: string;
  state: string;
  invoiceId: string | null;
  deductibleTax: { amount: string; currency: string };
  nonDeductibleTax: { amount: string; currency: string };
}

interface InvoiceTaxRow {
  actual_cost_minor: string;
  deductible_tax_minor: string;
  non_deductible_tax_minor: string;
}

interface ErrorBody {
  error: {
    code: string;
    details?: { expectedTotal?: { amount: string; currency: string } };
  };
}

const errorOf = (response: request.Response) => (response.body as ErrorBody).error;

async function sqlState(text: string, values: unknown[] = []): Promise<string | null> {
  try {
    await h.ctx.sql.query(text, values);
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown';
  }
}

describe('Finance reclassifies purchase invoice tax split (integration; S1, VD-S1a..g)', () => {
  let plan: string;
  let subscriptionId: string;
  let counter = 0;
  let numbers = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    subscriptionId = await h.subscription(20, 'K1');
    plan = await h.planOf(subscriptionId);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET original_unit_price_minor = 1500, original_currency = 'USD' WHERE id = $1`,
      [subscriptionId],
    );
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const api = (method: 'get' | 'post' | 'patch', path: string, account: ApiAccount) =>
    request(h.server())[method](`/api/v1/purchase-invoices${path}`).set(h.as(account));

  const approvedRequest = async () => {
    counter += 1;
    const unit = await h.departmentWithHead(`P-TX${counter}`);
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100 * M });
    const requestId = await h.waitingForApprover(unit, plan, { amount: 20 * M });
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    return requestId;
  };

  const document = async (): Promise<string> => {
    const id = randomUUID();
    numbers += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key,
         final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'hoa-don.pdf', 'application/pdf', 1000, $3, $4, $5)`,
      [
        id,
        h.seed.organizationId,
        `documents/tx/${numbers}-${id}`,
        `documents/tx/kept-${numbers}-${id}`,
        h.it1.appUserId,
      ],
    );
    return id;
  };

  const submitted = async (requestId: string): Promise<PurchaseInvoiceWire> => {
    numbers += 1;
    const response = await api('post', '/request', h.it1)
      .send({
        requestId,
        vendorInvoiceNumber: `TX-${numbers}`,
        issuedOn: h.today(),
        servicePeriodMonth: `${h.year}-11`,
        quantity: 1,
        unitPriceOriginal: { amount: '15', currency: 'USD' },
        netAmount: { amount: String(10 * M) },
        deductibleTax: { amount: '0' },
        nonDeductibleTax: { amount: String(1 * M) },
        paymentSource: 'COMPANY_CARD',
        documentIds: [await document()],
      })
      .expect(201);
    return h.dataOf<PurchaseInvoiceWire>(response);
  };

  const reclassify = (id: string, body: object, account: ApiAccount = h.finance) =>
    api('patch', `/${id}/tax-split`, account).send(body);

  it('VD-S1a reclassifies tax split before signing so invoice actual_cost, reconciliation snapshot, and audit use new values', async () => {
    const requestId = await approvedRequest();
    const pi = await submitted(requestId);

    const patched = await reclassify(pi.id, {
      deductibleTax: { amount: String(1 * M) },
      nonDeductibleTax: { amount: '0' },
    }).expect(200);
    expect((patched.body as { message: string }).message).toBe('PURCHASE_INVOICE.TAX_RECLASSIFIED');
    const updated = h.dataOf<PurchaseInvoiceWire>(patched);
    expect(updated.deductibleTax).toEqual({ amount: String(1 * M), currency: 'VND' });
    expect(updated.nonDeductibleTax).toEqual({ amount: '0', currency: 'VND' });

    const auditRows = await h.ctx.sql.query<{
      before: Record<string, string>;
      after: Record<string, string>;
    }>(
      `SELECT before, after FROM audit_events WHERE action = 'PURCHASE_INVOICE.TAX_RECLASSIFIED' AND resource_id = $1`,
      [pi.id],
    );
    expect(auditRows.rows).toHaveLength(1);
    expect(auditRows.rows[0].before).toMatchObject({
      deductibleTaxMinor: '0',
      nonDeductibleTaxMinor: String(1 * M),
    });
    expect(auditRows.rows[0].after).toMatchObject({
      deductibleTaxMinor: String(1 * M),
      nonDeductibleTaxMinor: '0',
    });

    const signedRes = await signPurchaseInvoice(h, pi.id, h.finance);
    expect(signedRes.status).toBe(201);

    const invoiceRows = await h.ctx.sql.query<InvoiceTaxRow>(
      `SELECT actual_cost_minor::text, deductible_tax_minor::text, non_deductible_tax_minor::text
         FROM invoices WHERE purchase_invoice_id = $1`,
      [pi.id],
    );
    expect(invoiceRows.rows).toEqual([
      {
        actual_cost_minor: String(10 * M),
        deductible_tax_minor: String(1 * M),
        non_deductible_tax_minor: '0',
      },
    ]);

    const snapshotRows = await h.ctx.sql.query<{
      reconciliation_snapshot: { rows: Array<{ field: string; entered: { amount: string; currency: string } | null }> };
    }>(`SELECT reconciliation_snapshot FROM purchase_invoices WHERE id = $1`, [pi.id]);
    const rows = snapshotRows.rows[0].reconciliation_snapshot.rows;
    expect(rows.find((r) => r.field === 'deductibleTax')?.entered).toEqual({
      amount: String(1 * M),
      currency: 'VND',
    });
    expect(rows.find((r) => r.field === 'nonDeductibleTax')?.entered).toEqual({ amount: '0', currency: 'VND' });
  });

  it('VD-S1b refuses tax split whose total differs from original tax total with 422 TAX_TOTAL_CHANGED and expectedTotal', async () => {
    const requestId = await approvedRequest();
    const pi = await submitted(requestId);

    const res = await reclassify(pi.id, {
      deductibleTax: { amount: '600000' },
      nonDeductibleTax: { amount: '500000' },
    }).expect(422);
    expect(errorOf(res).code).toBe('PURCHASE_INVOICE.TAX_TOTAL_CHANGED');
    expect(errorOf(res).details?.expectedTotal).toEqual({ amount: String(1 * M), currency: 'VND' });

    const stored = await h.ctx.sql.query<{ deductible_tax_minor: string; non_deductible_tax_minor: string }>(
      `SELECT deductible_tax_minor::text, non_deductible_tax_minor::text FROM purchase_invoices WHERE id = $1`,
      [pi.id],
    );
    expect(stored.rows[0]).toEqual({ deductible_tax_minor: '0', non_deductible_tax_minor: String(1 * M) });
  });

  it('VD-S1c refuses tax split on confirmed or returned purchase invoices with 409 NOT_SUBMITTED', async () => {
    const requestId1 = await approvedRequest();
    const confirmed = await submitted(requestId1);
    const signedRes = await signPurchaseInvoice(h, confirmed.id, h.finance);
    expect(signedRes.status).toBe(201);

    const res1 = await reclassify(confirmed.id, {
      deductibleTax: { amount: String(1 * M) },
      nonDeductibleTax: { amount: '0' },
    }).expect(409);
    expect(errorOf(res1).code).toBe('PURCHASE_INVOICE.NOT_SUBMITTED');

    const requestId2 = await approvedRequest();
    const returned = await submitted(requestId2);
    await api('post', `/${returned.id}/return`, h.finance).send({ reason: 'Wrong VAT' }).expect(201);

    const res2 = await reclassify(returned.id, {
      deductibleTax: { amount: String(1 * M) },
      nonDeductibleTax: { amount: '0' },
    }).expect(409);
    expect(errorOf(res2).code).toBe('PURCHASE_INVOICE.NOT_SUBMITTED');
  });

  it('VD-S1d refuses when submitter also holds FINANCE role (409 SAME_PERSON) and leaves tax unchanged', async () => {
    const requestId = await approvedRequest();
    const pi = await submitted(requestId);
    numbers += 1;
    const own = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoices (id, organization_id, link_kind, request_id, vendor_id, number, issued_on, service_month, label,
         quantity, unit_price_original_minor, unit_price_original_currency, net_minor, deductible_tax_minor, non_deductible_tax_minor,
         match_result, payment_source, charged_cost_center_id, submitted_by_employee_id, submitted_at)
       SELECT $1, organization_id, link_kind, request_id, vendor_id, $2, issued_on, service_month, label, quantity,
              unit_price_original_minor, unit_price_original_currency, net_minor, deductible_tax_minor, non_deductible_tax_minor,
              match_result, payment_source, charged_cost_center_id, $3, submitted_at
         FROM purchase_invoices WHERE id = $4`,
      [own, `OWN-TX-${numbers}`, h.finance.employeeId, pi.id],
    );

    const res = await reclassify(
      own,
      {
        deductibleTax: { amount: String(1 * M) },
        nonDeductibleTax: { amount: '0' },
      },
      h.finance,
    ).expect(409);
    expect(errorOf(res).code).toBe('PURCHASE_INVOICE.SAME_PERSON');

    const stored = await h.ctx.sql.query<{ deductible_tax_minor: string; non_deductible_tax_minor: string }>(
      `SELECT deductible_tax_minor::text, non_deductible_tax_minor::text FROM purchase_invoices WHERE id = $1`,
      [own],
    );
    expect(stored.rows[0]).toEqual({ deductible_tax_minor: '0', non_deductible_tax_minor: String(1 * M) });
  });

  it('VD-S1e trigger blocks tax total change, tax+state change, and net change with 23001, but allows same-total tax split', async () => {
    const requestId = await approvedRequest();
    const pi = await submitted(requestId);

    expect(
      await sqlState(
        `UPDATE purchase_invoices SET deductible_tax_minor = 600000, non_deductible_tax_minor = 500000 WHERE id = $1`,
        [pi.id],
      ),
    ).toBe(RESTRICT_VIOLATION);

    expect(
      await sqlState(
        `UPDATE purchase_invoices
            SET state = 'RETURNED', decided_by_employee_id = $2, decided_at = now(), return_reason = 'Valid return reason',
                deductible_tax_minor = 1000000, non_deductible_tax_minor = 0
          WHERE id = $1`,
        [pi.id, h.finance.employeeId],
      ),
    ).toBe(RESTRICT_VIOLATION);

    expect(await sqlState(`UPDATE purchase_invoices SET net_minor = 9000000 WHERE id = $1`, [pi.id])).toBe(
      RESTRICT_VIOLATION,
    );

    expect(
      await sqlState(
        `UPDATE purchase_invoices SET deductible_tax_minor = 1000000, non_deductible_tax_minor = 0 WHERE id = $1`,
        [pi.id],
      ),
    ).toBeNull();

    const stored = await h.ctx.sql.query<{ deductible_tax_minor: string; non_deductible_tax_minor: string }>(
      `SELECT deductible_tax_minor::text, non_deductible_tax_minor::text FROM purchase_invoices WHERE id = $1`,
      [pi.id],
    );
    expect(stored.rows[0]).toEqual({ deductible_tax_minor: '1000000', non_deductible_tax_minor: '0' });
  });

  it('VD-S1f returns 200 without writing an audit event when submitted tax split equals current values', async () => {
    const requestId = await approvedRequest();
    const pi = await submitted(requestId);

    const res = await reclassify(pi.id, {
      deductibleTax: { amount: '0' },
      nonDeductibleTax: { amount: String(1 * M) },
    }).expect(200);
    expect(h.dataOf<PurchaseInvoiceWire>(res).nonDeductibleTax).toEqual({ amount: String(1 * M), currency: 'VND' });

    const auditRows = await h.ctx.sql.query(
      `SELECT 1 FROM audit_events WHERE action = 'PURCHASE_INVOICE.TAX_RECLASSIFIED' AND resource_id = $1`,
      [pi.id],
    );
    expect(auditRows.rowCount).toBe(0);
  });

  it('VD-S1g allows signing with a challenge issued before tax reclassification and books the new tax values', async () => {
    const requestId = await approvedRequest();
    const pi = await submitted(requestId);
    const issued = await issueSigningChallenge(h, pi.id, h.finance);

    await reclassify(pi.id, {
      deductibleTax: { amount: String(1 * M) },
      nonDeductibleTax: { amount: '0' },
    }).expect(200);

    await api('post', `/${pi.id}/confirmation`, h.finance)
      .send({
        challengeId: issued.challengeId,
        code: issued.code,
        statementVersion: issued.statement.version,
        statementAccepted: true,
      })
      .expect(201);

    const invoiceRows = await h.ctx.sql.query<InvoiceTaxRow>(
      `SELECT actual_cost_minor::text, deductible_tax_minor::text, non_deductible_tax_minor::text
         FROM invoices WHERE purchase_invoice_id = $1`,
      [pi.id],
    );
    expect(invoiceRows.rows).toEqual([
      {
        actual_cost_minor: String(10 * M),
        deductible_tax_minor: String(1 * M),
        non_deductible_tax_minor: '0',
      },
    ]);
  });
});
