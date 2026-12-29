import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { Barrier } from '../../support/concurrency-harness';
import { InvoiceHarness } from '../../support/invoice-harness';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';

const h = new InvoiceHarness();

describe('Slice H4: invoice discrepancy closure evidence & authorization (integration)', () => {
  let subId: string;
  let k2PlanId: string;
  let it2: ApiAccount;
  let seq = 0;

  const createSub = async (): Promise<string> => {
    const id = await h.subscription(10, 'K2');
    await h.ctx.sql.query(
      `UPDATE subscriptions
          SET original_unit_price_minor = 1500, original_currency = 'USD',
              unit_price_minor = 375000, monthly_unit_price_minor = 375000, price_reporting_minor = 375000
        WHERE id = $1`,
      [id],
    );
    await h.ctx.sql.query(
      `UPDATE subscription_lines SET monthly_unit_price_minor = 375000 WHERE subscription_id = $1`,
      [id],
    );
    return id;
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    it2 = await handOthersToSecondItAdmin(h);
    const unit = await h.departmentWithHead('P-H4');
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    subId = await createSub();
    k2PlanId = await h.planOf(subId);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const pendingDoc = async (purpose: string, uploader: ApiAccount): Promise<string> => {
    const id = randomUUID();
    seq += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments
         (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, $3::"DocumentPurpose", 'PENDING_ATTACH', $4, 'application/pdf', 1024, $5, $6, $7)`,
      [
        id,
        h.seed.organizationId,
        purpose,
        `doc-${seq}.pdf`,
        `h4/up/${seq}-${id}`,
        `h4/fin/${seq}-${id}`,
        uploader.appUserId,
      ],
    );
    return id;
  };

  const openCase = async (): Promise<string> => {
    seq += 1;
    const caseSubId = await createSub();
    const inv = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/purchase-invoices/subscription')
        .set(h.as(h.it1))
        .send({
          subscriptionId: caseSubId,
          vendorInvoiceNumber: `H4-INV-${seq}`,
          issuedOn: h.today(),
          servicePeriodMonth: `${h.year}-11`,
          quantity: 12,
          unitPriceOriginal: { amount: '15', currency: 'USD' },
          netAmount: { amount: '4500000' },
          paymentSource: 'COMPANY_CARD',
          documentIds: [await pendingDoc('PURCHASE_DOCUMENT', h.it1)],
        })
        .expect(201),
    );
    const signRes = await signPurchaseInvoice(h, inv.id, h.finance);
    expect(signRes.status).toBe(201);
    const row = (
      await h.ctx.sql.query<{ id: string }>(`SELECT id FROM invoice_discrepancy_cases WHERE purchase_invoice_id = $1`, [
        inv.id,
      ])
    ).rows[0];
    return row.id;
  };

  it('enforces DB CHECK constraints for INVOICE_DISCREPANCY + INVOICE_DISCREPANCY_EVIDENCE and keeps existing pairs working', async () => {
    const insertDoc = async (ownerKind: string, ownerId: string, purpose: string) => {
      const id = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO document_attachments
           (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key,
            uploaded_by_app_user_id, evidence_owner_kind, evidence_owner_id, attached_at)
         VALUES ($1, $2, $3::"DocumentPurpose", 'READY', 'c.pdf', 'application/pdf', 100, $4, $5, $6, $7::"EvidenceOwnerKind", $8, now())`,
        [id, h.seed.organizationId, purpose, `chk/${id}`, `chk/fin/${id}`, h.finance.appUserId, ownerKind, ownerId],
      );
    };

    const caseId = await openCase();
    await expect(insertDoc('INVOICE_DISCREPANCY', caseId, 'INVOICE_DISCREPANCY_EVIDENCE')).resolves.toBeUndefined();
    await expect(insertDoc('LICENSE_ASSIGNMENT', randomUUID(), 'ROLE_RIGHT_EVIDENCE')).resolves.toBeUndefined();
    await expect(insertDoc('MANAGED_DEVICE', randomUUID(), 'INVOICE_DISCREPANCY_EVIDENCE')).rejects.toMatchObject({
      code: '23514',
      constraint: 'document_attachments_purpose_fits_owner',
    });
    await expect(insertDoc('INVOICE_DISCREPANCY', caseId, 'CONTRACT_ATTACHMENT')).rejects.toMatchObject({
      code: '23514',
      constraint: 'document_attachments_evidence_purpose',
    });
  });

  it('VD-H4, H4b, H4c: attaches 0-3 evidence files on closure, blocks 4 files, and hides unauthorized/cross-owner evidence links as 404', async () => {
    // VD-H4: close with 2 evidence files.
    const case1 = await openCase();
    const doc1 = await pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance);
    const doc2 = await pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance);
    const closed = await request(h.server())
      .post(`/api/v1/invoice-discrepancies/${case1}/closure`)
      .set(h.as(h.finance))
      .send({
        outcome: 'EXPLAINED',
        reason: 'Verified invoice proof',
        differenceAmount: { amount: '0' },
        evidenceDocumentIds: [doc1, doc2],
      })
      .expect(201);
    const closedWire = h.dataOf<{ evidenceFiles: { id: string; purpose: string }[] }>(closed);
    expect(closedWire.evidenceFiles).toHaveLength(2);
    expect(closedWire.evidenceFiles.every((f) => f.purpose === 'INVOICE_DISCREPANCY_EVIDENCE')).toBe(true);

    const detail = h.dataOf<{ evidenceFiles: { id: string }[] }>(
      await request(h.server()).get(`/api/v1/invoice-discrepancies/${case1}`).set(h.as(h.finance)).expect(200),
    );
    expect(detail.evidenceFiles.map((f) => f.id).sort()).toEqual([doc1, doc2].sort());

    await request(h.server())
      .get('/api/v1/evidence-files')
      .query({ ownerKind: 'INVOICE_DISCREPANCY', ownerId: case1 })
      .set(h.as(h.finance))
      .expect(200);
    await request(h.server())
      .post(`/api/v1/evidence-files/${doc1}/links`)
      .query({ ownerKind: 'INVOICE_DISCREPANCY', ownerId: case1 })
      .set(h.as(h.finance))
      .expect(200);

    // VD-H4c: (a) unrelated IT Admin gets exact same 404 as missing file; (b) Finance cannot read LICENSE_ASSIGNMENT evidence.
    const baselineMissing = await request(h.server())
      .post(`/api/v1/evidence-files/${randomUUID()}/links`)
      .query({ ownerKind: 'INVOICE_DISCREPANCY', ownerId: randomUUID() })
      .set(h.as(h.finance))
      .expect(404);
    const missingCode = (baselineMissing.body as { error: { code: string } }).error.code;

    const auditCountBefore = Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM audit_events WHERE action = 'DOCUMENT.LINK_ISSUED'`,
        )
      ).rows[0].n,
    );
    const it2Refused = await request(h.server())
      .post(`/api/v1/evidence-files/${doc1}/links`)
      .query({ ownerKind: 'INVOICE_DISCREPANCY', ownerId: case1 })
      .set(h.as(it2))
      .expect(404);
    expect((it2Refused.body as { error: { code: string } }).error.code).toBe(missingCode);

    const roleRightDoc = randomUUID();
    const roleRightAssign = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO document_attachments
         (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key,
          uploaded_by_app_user_id, evidence_owner_kind, evidence_owner_id, attached_at)
       VALUES ($1, $2, 'ROLE_RIGHT_EVIDENCE', 'READY', 'rr.pdf', 'application/pdf', 100, $3, $4, $5, 'LICENSE_ASSIGNMENT', $6, now())`,
      [
        roleRightDoc,
        h.seed.organizationId,
        `h4/rr/${roleRightDoc}`,
        `h4/rrf/${roleRightDoc}`,
        h.it1.appUserId,
        roleRightAssign,
      ],
    );
    const finCross = await request(h.server())
      .post(`/api/v1/evidence-files/${roleRightDoc}/links`)
      .query({ ownerKind: 'LICENSE_ASSIGNMENT', ownerId: roleRightAssign })
      .set(h.as(h.finance))
      .expect(404);
    expect((finCross.body as { error: { code: string } }).error.code).toBe(missingCode);
    const superAdminRefused = await request(h.server())
      .post(`/api/v1/evidence-files/${doc1}/links`)
      .query({ ownerKind: 'INVOICE_DISCREPANCY', ownerId: case1 })
      .set('Authorization', `Bearer ${h.admin}`)
      .expect(404);
    expect((superAdminRefused.body as { error: { code: string } }).error.code).toBe(missingCode);
    const auditCountAfter = Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM audit_events WHERE action = 'DOCUMENT.LINK_ISSUED'`,
        )
      ).rows[0].n,
    );
    expect(auditCountAfter).toBe(auditCountBefore);

    // VD-H4b: 4 evidence files -> 422 EVIDENCE_FILE_INVALID (TOO_MANY), case stays OPEN.
    const case2 = await openCase();
    const fourDocs = await Promise.all([
      pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance),
      pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance),
      pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance),
      pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance),
    ]);
    const tooMany = await request(h.server())
      .post(`/api/v1/invoice-discrepancies/${case2}/closure`)
      .set(h.as(h.finance))
      .send({
        outcome: 'EXPLAINED',
        reason: 'Too many docs',
        differenceAmount: { amount: '0' },
        evidenceDocumentIds: fourDocs,
      })
      .expect(422);
    expect(h.codeOf(tooMany)).toBe('EVIDENCE_FILE_INVALID');
    expect(h.detailsOf(tooMany)).toEqual({ problem: 'TOO_MANY' });
    const stayOpen = h.dataOf<{ state: string; evidenceFiles: unknown[] }>(
      await request(h.server()).get(`/api/v1/invoice-discrepancies/${case2}`).set(h.as(h.finance)).expect(200),
    );
    expect(stayOpen.state).toBe('OPEN');
    expect(stayOpen.evidenceFiles).toEqual([]);
  });

  it('VD-H4d (two connections): closing two open discrepancies concurrently with the exact same evidence document lets one succeed and rolls the other back', async () => {
    const caseA = await openCase();
    const caseB = await openCase();
    const sharedDoc = await pendingDoc('INVOICE_DISCREPANCY_EVIDENCE', h.finance);
    const barrier = new Barrier(2);
    const sendClose = async (caseId: string) => {
      await barrier.wait();
      return request(h.server())
        .post(`/api/v1/invoice-discrepancies/${caseId}/closure`)
        .set(h.as(h.finance))
        .send({
          outcome: 'EXPLAINED',
          reason: 'Concurrent race',
          differenceAmount: { amount: '0' },
          evidenceDocumentIds: [sharedDoc],
        });
    };

    const [resA, resB] = await Promise.all([sendClose(caseA), sendClose(caseB)]);
    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 422]);

    const [winnerId, loserId, loserRes] = resA.status === 201 ? [caseA, caseB, resB] : [caseB, caseA, resA];
    expect(h.codeOf(loserRes)).toBe('EVIDENCE_FILE_INVALID');

    const winnerDetail = h.dataOf<{ state: string; evidenceFiles: { id: string }[] }>(
      await request(h.server()).get(`/api/v1/invoice-discrepancies/${winnerId}`).set(h.as(h.finance)).expect(200),
    );
    expect(winnerDetail.state).toBe('CLOSED');
    expect(winnerDetail.evidenceFiles.map((f) => f.id)).toEqual([sharedDoc]);

    const loserDetail = h.dataOf<{ state: string; evidenceFiles: unknown[] }>(
      await request(h.server()).get(`/api/v1/invoice-discrepancies/${loserId}`).set(h.as(h.finance)).expect(200),
    );
    expect(loserDetail.state).toBe('OPEN');
    expect(loserDetail.evidenceFiles).toEqual([]);
    const loserAudit = await h.ctx.sql.query(
      `SELECT 1 FROM audit_events WHERE action = 'INVOICE_DISCREPANCY.CLOSED' AND resource_id = $1`,
      [loserId],
    );
    expect(loserAudit.rowCount).toBe(0);
    expect(k2PlanId).toBeTruthy();
  });
});
