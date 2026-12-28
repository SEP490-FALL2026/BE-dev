import request from 'supertest';
import { AskFormService } from '../../../src/modules/budgets/proposal/ask-form.service';
import { buildAskForm } from '../../support/budget-ask-form';
import { InvoiceHarness } from '../../support/invoice-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;

interface AskListItem {
  id: string;
  direction: string;
  attachments: { id: string; fileName: string; extension: string; sizeBytes: number }[];
  formLines: {
    attachmentId: string;
    linesTotalMinor: string;
    lines: { software: string; amountMinor: string }[];
  } | null;
}

/**
 * SPEC 1.5 §4.6 (C-21, C-22, C-25 · MUT-8, MUT-9):
 * ASK transfer requests require a valid BM-10 workbook (+ up to 4 supporting files),
 * reject total mismatch while leaving uploads untouched, and restrict downloads to Finance and the requesting head.
 */
describe('ASK adjustment request with BM-10 attachments (SPEC §4.6, C-21, C-22, C-25)', () => {
  let eng: Unit;
  let des: Unit;
  let createdRequestId: string;
  let createdAttachments: { attachmentIds: string[]; formAttachmentId: string; pdfAttachmentId: string | null };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    eng = await h.departmentWithHead('ASK-ENG');
    des = await h.departmentWithHead('ASK-DES');
    await h.budgetFor(eng, { total: 100 * M });
    await h.budgetFor(des, { total: 100 * M });
    await h.lockedCycle();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('C-21: submits ASK 20M with 2-line BM-10 (12M + 8M) and 1 PDF, attaches both files, and exposes attachments + formLines in list', async () => {
    createdAttachments = await buildAskForm(h, {
      account: eng.head.account,
      amountMinor: 20_000_000n,
      lines: [
        ['Figma', 'Organization', '1', '1000000', '12', '12000000', 'Design seats'],
        ['Jira', 'Standard', '1', '1000000', '8', '8000000', 'Project seats'],
      ],
      totalMinor: 20_000_000n,
      includePdf: true,
    });

    const created = await request(h.server())
      .post('/api/v1/budget-adjustment-requests')
      .set(h.as(eng.head.account))
      .send({
        year: h.year,
        costCenterId: eng.department.unitId,
        direction: 'ASK',
        amount: h.money(20 * M),
        reason: 'Bổ sung ngân sách giữa năm',
        attachmentIds: createdAttachments.attachmentIds,
        formAttachmentId: createdAttachments.formAttachmentId,
      })
      .expect(201);

    const item = h.dataOf<AskListItem>(created);
    createdRequestId = item.id;
    expect(item.formLines).toMatchObject({
      attachmentId: createdAttachments.formAttachmentId,
      linesTotalMinor: '20000000',
    });
    expect(item.formLines?.lines).toHaveLength(2);
    expect(item.attachments).toHaveLength(2);
    expect(item.attachments.map((file) => file.extension).sort()).toEqual(['pdf', 'xlsx']);

    const dbRows = await h.ctx.sql.query<{ status: string; adjustment_request_id: string | null }>(
      `SELECT status::text, adjustment_request_id FROM budget_attachments WHERE id = ANY($1::uuid[]) ORDER BY id`,
      [createdAttachments.attachmentIds],
    );
    expect(dbRows.rows).toEqual([
      { status: 'ATTACHED', adjustment_request_id: createdRequestId },
      { status: 'ATTACHED', adjustment_request_id: createdRequestId },
    ]);

    const listed = h.dataOf<{ items: AskListItem[] }>(
      await request(h.server())
        .get('/api/v1/budget-adjustment-requests')
        .query({ year: h.year, pageSize: 50 })
        .set(h.as(h.finance))
        .expect(200),
    );
    const found = listed.items.find((row) => row.id === createdRequestId);
    expect(found?.attachments).toHaveLength(2);
    expect(found?.formLines?.lines).toHaveLength(2);
  });

  it('C-22 (MUT-8): rejects ASK 20M when BM-10 total is 18M with 422 FORM_INVALID (TOTAL_MISMATCH) and keeps files UPLOADED', async () => {
    const mismatchFiles = await buildAskForm(h, {
      account: des.head.account,
      amountMinor: 20_000_000n,
      lines: [
        ['Figma', 'Organization', '1', '1000000', '10', '10000000', 'Design seats'],
        ['Jira', 'Standard', '1', '1000000', '8', '8000000', 'Project seats'],
      ],
      totalMinor: 18_000_000n,
      includePdf: true,
    });

    const refused = await request(h.server())
      .post('/api/v1/budget-adjustment-requests')
      .set(h.as(des.head.account))
      .send({
        year: h.year,
        costCenterId: des.department.unitId,
        direction: 'ASK',
        amount: h.money(20 * M),
        reason: 'Lệch tổng BM-10',
        attachmentIds: mismatchFiles.attachmentIds,
        formAttachmentId: mismatchFiles.formAttachmentId,
      })
      .expect(422);

    expect(h.codeOf(refused)).toBe('BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID');
    const details = (refused.body as { error: { details: { problems: { kind: string }[] } } }).error.details;
    expect(details.problems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'TOTAL_MISMATCH', expected: '20000000', actual: '18000000' }),
      ]),
    );

    const dbRows = await h.ctx.sql.query<{ status: string; adjustment_request_id: string | null }>(
      `SELECT status::text, adjustment_request_id FROM budget_attachments WHERE id = ANY($1::uuid[])`,
      [mismatchFiles.attachmentIds],
    );
    expect(dbRows.rows).toEqual([
      { status: 'UPLOADED', adjustment_request_id: null },
      { status: 'UPLOADED', adjustment_request_id: null },
    ]);
  });

  it('L #104 reports NOT_ATTACHABLE when the checked form expires before bind', async () => {
    const files = await buildAskForm(h, {
      account: des.head.account,
      amountMinor: 10_000_000n,
      lines: [['Figma', 'Organization', '1', '1000000', '10', '10000000', 'Design seats']],
      totalMinor: 10_000_000n,
      includePdf: false,
    });
    const service = h.ctx.app.get(AskFormService);
    const original = service.check.bind(service);
    const check = jest.spyOn(service, 'check').mockImplementationOnce(async (...args) => {
      const validated = await original(...args);
      await h.ctx.sql.query("UPDATE budget_attachments SET status = 'EXPIRED' WHERE id = $1", [files.formAttachmentId]);
      return validated;
    });
    try {
      const response = await request(h.server())
        .post('/api/v1/budget-adjustment-requests')
        .set(h.as(des.head.account))
        .send({
          year: h.year,
          costCenterId: des.department.unitId,
          direction: 'ASK',
          amount: h.money(10 * M),
          reason: 'Attachment expired after validation',
          attachmentIds: files.attachmentIds,
          formAttachmentId: files.formAttachmentId,
        })
        .expect(422);
      expect(h.codeOf(response)).toBe('BUDGET_ATTACHMENT.NOT_ATTACHABLE');
      const rows = await h.ctx.sql.query('SELECT status, adjustment_request_id FROM budget_attachments WHERE id = $1', [
        files.formAttachmentId,
      ]);
      expect(rows.rows).toEqual([{ status: 'EXPIRED', adjustment_request_id: null }]);
    } finally {
      check.mockRestore();
    }
  });

  it('C-25 (MUT-9): allows Finance and ENG head to download C-21 attachment; refuses spending approver and DES head with 404', async () => {
    const targetAttachmentId = createdAttachments.formAttachmentId;
    const linkAs = (account: typeof h.finance) =>
      request(h.server()).post(`/api/v1/budget-attachments/${targetAttachmentId}/links`).set(h.as(account));

    await linkAs(h.finance).expect(200);
    await linkAs(eng.head.account).expect(200);

    const approverRes = await linkAs(h.deciderOf()).expect(404);
    expect(h.codeOf(approverRes)).toBe('BUDGET_ATTACHMENT.NOT_FOUND');

    const desHeadRes = await linkAs(des.head.account).expect(404);
    expect(h.codeOf(desHeadRes)).toBe('BUDGET_ATTACHMENT.NOT_FOUND');
  });
});
