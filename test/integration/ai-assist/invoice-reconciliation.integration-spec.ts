import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { emptyInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import { PurchaseInvoiceReconciliationSnapshotHook } from '../../../src/modules/requests/public/requests.extension-points';
import { InvoiceHarness } from '../../support/invoice-harness';
import { issueSigningChallenge } from '../../support/purchase-invoice-signing';
import { putOperatingParameter } from '../../support/operating-parameter-http';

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

    const id = await insertInvoice(requestId);
    const response = await get(id).expect(200);
    const { reconciliation } = h.dataOf<{ reconciliation: { rows: unknown[]; flags: string[]; basis: string } }>(
      response,
    );
    expect(reconciliation.basis).toBe('CURRENT');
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
    const issued = await issueSigningChallenge(h, id, h.finance);
    const confirm = () =>
      request(h.server()).post(`/api/v1/purchase-invoices/${id}/confirmation`).set(h.as(h.finance)).send({
        challengeId: issued.challengeId,
        code: issued.code,
        statementVersion: issued.statement.version,
        statementAccepted: true,
      });
    const hook = h.ctx.app.get(PurchaseInvoiceReconciliationSnapshotHook, { strict: false });
    const capture = jest.spyOn(hook.get(), 'snapshotOf').mockRejectedValueOnce(new Error('W8 snapshot failure'));
    try {
      await confirm().expect(500);
    } finally {
      capture.mockRestore();
    }
    expect((await h.ctx.sql.query('SELECT state FROM purchase_invoices WHERE id = $1', [id])).rows).toEqual([
      { state: 'SUBMITTED' },
    ]);
    expect((await h.ctx.sql.query('SELECT id FROM invoices WHERE purchase_invoice_id = $1', [id])).rowCount).toBe(0);
    await confirm().expect(201);
    const stored = await h.ctx.sql.query<{
      reconciliation_snapshot: Record<string, unknown>;
      reconciliation_snapshot_at: Date;
    }>('SELECT reconciliation_snapshot, reconciliation_snapshot_at FROM purchase_invoices WHERE id = $1', [id]);
    expect(stored.rows[0].reconciliation_snapshot_at).toBeInstanceOf(Date);
    expect(stored.rows[0].reconciliation_snapshot.rows).toHaveLength(7);
    expect(stored.rows[0].reconciliation_snapshot.flags).toEqual(['OVER_APPROVED']);
    expect(h.dataOf(await get(id).expect(200))).toEqual({
      reconciliation: { ...stored.rows[0].reconciliation_snapshot, basis: 'AT_CONFIRMATION' },
    });
  });

  it('uses CURRENT on a confirmed pre-W8 invoice with no snapshot', async () => {
    const id = await insertInvoice(null);
    await h.ctx.sql.query(
      "UPDATE purchase_invoices SET state = 'CONFIRMED', decided_by_employee_id = $2, decided_at = now(), invoice_id = $3 WHERE id = $1",
      [id, h.finance.employeeId, randomUUID()],
    );
    const response = await get(id).expect(200);
    const { reconciliation } = h.dataOf<{ reconciliation: { rows: unknown[]; basis: string } }>(response);
    expect(reconciliation.basis).toBe('CURRENT');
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
    await h.ctx.sql.query('INSERT INTO purchase_invoice_documents VALUES ($1, $2, 2)', [id, documentId]);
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
      putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, key, value);
    const quantityWithFile = async () => {
      const { reconciliation } = h.dataOf<{ reconciliation: { rows: { field: string }[] } }>(await get(id).expect(200));
      return reconciliation.rows.find((row) => row.field === 'quantity');
    };

    await set('AI_ENABLED', 'ON').expect(200);
    await set('AI_FINANCE_RECONCILIATION_ENABLED', 'ON').expect(200);
    await set('AI_PROVIDER_MODE', 'MODEL').expect(200);
    await insertReading('SIMULATED', '90', '2026-11-30T10:01:00Z');
    expect(await quantityWithFile()).toMatchObject({
      field: 'quantity',
      entered: 3,
      approved: 2,
      file: null,
      fileMismatch: false,
    });
    await set('AI_PROVIDER_MODE', 'SIMULATED').expect(200);
    expect(await quantityWithFile()).toMatchObject({ field: 'quantity', file: 90, fileMismatch: true });
    await insertReading('MODEL', '4', '2026-11-30T10:00:00Z');
    expect(await quantityWithFile()).toMatchObject({
      field: 'quantity',
      entered: 3,
      approved: 2,
      file: 4,
      mismatch: true,
      fileMismatch: true,
    });
    const imageId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes,
                                         object_key, final_object_key, uploaded_by_app_user_id, purchase_invoice_id, attached_at)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'READY', 'invoice.png', 'image/png', 2048, $3, $4, $5, $6, now())`,
      [imageId, h.seed.organizationId, 'upload/' + imageId, 'kept/' + imageId, h.it1.appUserId, id],
    );
    await h.ctx.sql.query('INSERT INTO purchase_invoice_documents VALUES ($1, $2, 1)', [id, imageId]);
    const ocr = { ...emptyInvoice(), textSource: 'OCR' };
    ocr.fields.quantity = { status: 'NEEDS_CHECK', value: '999' };
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id,
                                              kind, provider_mode, status, fields, created_at, finished_at)
       VALUES ($1, $2, $3, $4, 'SUBSCRIPTION', 'MODEL', 'COMPLETED', $5, now(), now())`,
      [randomUUID(), h.seed.organizationId, imageId, h.it1.appUserId, ocr],
    );
    expect(await quantityWithFile()).toMatchObject({ field: 'quantity', file: 4, fileMismatch: true });
    await set('AI_FINANCE_RECONCILIATION_ENABLED', 'OFF').expect(200);
    expect(await quantityWithFile()).toMatchObject({
      field: 'quantity',
      entered: 3,
      approved: 2,
      file: null,
      fileMismatch: false,
    });
  });

  it('VD-28 exposes fileSource null on legacy snapshot, MODEL when reading populates rows[].file, and null when no row has file', async () => {
    const legacyId = await insertInvoice(null);
    const legacyRows = [
      'quantity',
      'unitPriceOriginal',
      'net',
      'deductibleTax',
      'nonDeductibleTax',
      'issuedOn',
      'serviceMonth',
    ].map((field) => ({
      field,
      entered: '1',
      approved: null,
      file: null,
      mismatch: false,
      fileMismatch: false,
    }));
    await h.ctx.sql.query(
      `UPDATE purchase_invoices
       SET state = 'CONFIRMED', decided_by_employee_id = $2, decided_at = now(), invoice_id = $3,
           reconciliation_snapshot = $4::jsonb, reconciliation_snapshot_at = now()
       WHERE id = $1`,
      [legacyId, h.finance.employeeId, randomUUID(), JSON.stringify({ rows: legacyRows, flags: [] })],
    );
    expect(h.dataOf(await get(legacyId).expect(200))).toMatchObject({
      reconciliation: { basis: 'AT_CONFIRMATION', fileSource: null },
    });

    const currentNoFileId = await insertInvoice(null);
    expect(h.dataOf(await get(currentNoFileId).expect(200))).toMatchObject({
      reconciliation: { basis: 'CURRENT', fileSource: null },
    });

    const currentModelId = await insertInvoice(null);
    const docId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes,
                                         object_key, final_object_key, uploaded_by_app_user_id, purchase_invoice_id, attached_at)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'READY', 'vd28.pdf', 'application/pdf', 1024, $3, $4, $5, $6, now())`,
      [docId, h.seed.organizationId, 'upload/' + docId, 'kept/' + docId, h.it1.appUserId, currentModelId],
    );
    await h.ctx.sql.query('INSERT INTO purchase_invoice_documents VALUES ($1, $2, 1)', [currentModelId, docId]);
    const readingFields = emptyInvoice();
    readingFields.fields.quantity = { status: 'VERIFIED', value: '5' };
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id,
                                              kind, provider_mode, status, fields, created_at, finished_at)
       VALUES ($1, $2, $3, $4, 'SUBSCRIPTION', 'MODEL', 'COMPLETED', $5, now(), now())`,
      [randomUUID(), h.seed.organizationId, docId, h.it1.appUserId, readingFields],
    );
    await putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, 'AI_ENABLED', 'ON').expect(200);
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_FINANCE_RECONCILIATION_ENABLED',
      'ON',
    ).expect(200);
    await putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, 'AI_PROVIDER_MODE', 'MODEL').expect(
      200,
    );
    expect(h.dataOf(await get(currentModelId).expect(200))).toMatchObject({
      reconciliation: { basis: 'CURRENT', fileSource: 'MODEL', fileWarnings: [] },
    });
  });

  it('VD-S2e reads legacy snapshot without fileWarnings as empty array, and VD-S2f signs credit-note invoice keeping warning in snapshot', async () => {
    const legacyId = await insertInvoice(null);
    const legacyRows = [
      'quantity',
      'unitPriceOriginal',
      'net',
      'deductibleTax',
      'nonDeductibleTax',
      'issuedOn',
      'serviceMonth',
    ].map((field) => ({
      field,
      entered: '1',
      approved: null,
      file: null,
      mismatch: false,
      fileMismatch: false,
    }));
    await h.ctx.sql.query(
      `UPDATE purchase_invoices
       SET state = 'CONFIRMED', decided_by_employee_id = $2, decided_at = now(), invoice_id = $3,
           reconciliation_snapshot = $4::jsonb, reconciliation_snapshot_at = now()
       WHERE id = $1`,
      [legacyId, h.finance.employeeId, randomUUID(), JSON.stringify({ rows: legacyRows, flags: [] })],
    );
    expect(h.dataOf(await get(legacyId).expect(200))).toMatchObject({
      reconciliation: { basis: 'AT_CONFIRMATION', fileWarnings: [] },
    });

    const unit = await h.departmentWithHead('S2F-DEPT');
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100_000_000 });
    const requestId = await h.waitingForApprover(unit, planId, { amount: COMMITTED });
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    const creditId = await insertInvoice(requestId);
    const docId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes,
                                         object_key, final_object_key, uploaded_by_app_user_id, purchase_invoice_id, attached_at)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'READY', 'credit.pdf', 'application/pdf', 1024, $3, $4, $5, $6, now())`,
      [docId, h.seed.organizationId, 'upload/' + docId, 'kept/' + docId, h.it1.appUserId, creditId],
    );
    await h.ctx.sql.query('INSERT INTO purchase_invoice_documents VALUES ($1, $2, 1)', [creditId, docId]);
    const readingFields = { ...emptyInvoice(), creditPaper: true };
    readingFields.fields.netAmount = { status: 'VERIFIED', value: '3840000' };
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoice_readings (id, organization_id, document_id, requested_by_app_user_id,
                                              kind, provider_mode, status, fields, created_at, finished_at)
       VALUES ($1, $2, $3, $4, 'REQUEST', 'MODEL', 'COMPLETED', $5, now(), now())`,
      [randomUUID(), h.seed.organizationId, docId, h.it1.appUserId, readingFields],
    );
    await putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, 'AI_ENABLED', 'ON').expect(200);
    await putOperatingParameter(
      h.server(),
      { Authorization: 'Bearer ' + h.admin },
      'AI_FINANCE_RECONCILIATION_ENABLED',
      'ON',
    ).expect(200);
    await putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, 'AI_PROVIDER_MODE', 'MODEL').expect(
      200,
    );

    const issued = await issueSigningChallenge(h, creditId, h.finance);
    await request(h.server())
      .post(`/api/v1/purchase-invoices/${creditId}/confirmation`)
      .set(h.as(h.finance))
      .send({
        challengeId: issued.challengeId,
        code: issued.code,
        statementVersion: issued.statement.version,
        statementAccepted: true,
      })
      .expect(201);

    const afterSign = h.dataOf<{
      reconciliation: {
        basis: string;
        fileWarnings: string[];
        rows: Array<{ field: string; fileMismatch: boolean }>;
      };
    }>(await get(creditId).expect(200));
    expect(afterSign.reconciliation.basis).toBe('AT_CONFIRMATION');
    expect(afterSign.reconciliation.fileWarnings).toEqual(['CREDIT_NOTE']);
    expect(afterSign.reconciliation.rows.find((r) => r.field === 'net')?.fileMismatch).toBe(true);
  });
});
