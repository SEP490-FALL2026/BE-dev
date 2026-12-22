import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetReviewRepo } from '../../../src/modules/budgets/review/budget-review.repo';
import type { ApiAccount } from '../../support/api-accounts';
import { BM10_CONTENT_TYPE, matchingBm10 } from '../../support/bm10-file';
import { uploadAskAttachment } from '../../support/budget-ask-form';
import { reviewSigningFields } from '../../support/budget-review-signing';
import { InvoiceHarness } from '../../support/invoice-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;
const reviewUploads = 'budget-review-explanations';
const form = async (account: ApiAccount, amount: number) =>
  uploadAskAttachment(
    h,
    account,
    {
      fileName: 'BM-10.xlsx',
      contentType: BM10_CONTENT_TYPE,
      content: await matchingBm10(BigInt(amount)),
    },
    reviewUploads,
  );
const evidence = (account: ApiAccount) =>
  uploadAskAttachment(
    h,
    account,
    {
      fileName: 'evidence.pdf',
      contentType: 'application/pdf',
      content: Buffer.from('%PDF-1.4\n%%EOF\n'),
    },
    reviewUploads,
  );

describe('quarterly explanations backed by BM-10 (R10)', () => {
  let engineering: Unit;
  let design: Unit;
  let period: string;
  const explain = (amount: number, extra: Record<string, unknown> = {}, reviewPeriodId = period) =>
    request(h.server())
      .put(`/api/v1/budget-review-periods/${reviewPeriodId}/lines/${engineering.department.unitId}/explanation`)
      .set(h.as(engineering.head.account))
      .send({
        cause: 'Higher licence prices',
        persistence: 'ONGOING',
        action: 'Review subscriptions',
        knownNeedsToYearEnd: { amount: h.money(amount), note: 'Renewal estimates' },
        ...extra,
      });
  const link = (id: string, account: ApiAccount) =>
    request(h.server()).post(`/api/v1/budget-attachments/${id}/links`).set(h.as(account));
  const files = async () =>
    (
      await h.ctx.sql.query<{ id: string; status: string }>(
        `
    SELECT a.id, a.status FROM budget_attachments a JOIN budget_review_lines l ON l.id = a.review_line_id
    WHERE l.period_id = $1 ORDER BY a.id`,
        [period],
      )
    ).rows;
  const sign = async () =>
    request(h.server())
      .post(`/api/v1/budget-review-periods/${period}/signature`)
      .set(h.as(h.finance))
      .send(await reviewSigningFields(h, period))
      .expect(200);

  const createReview = async (month: number) => {
    const runner = h.ctx.app.get(TransactionRunner);
    const reviews = h.ctx.app.get(BudgetReviewRepo);
    return (
      await runner.run((tx) =>
        reviews.insert(
          tx,
          {
            organizationId: h.seed.organizationId,
            year: h.year,
            month,
            kind: 'QUARTER',
            currency: h.reporting,
            snapshotByEmployeeId: h.finance.employeeId,
            snapshotAt: new Date(),
            companySpentMinor: 90_000_000n,
            sharedPoolUnallocatedMinor: 0n,
            sharedPoolReserveMinor: null,
            annualCeilingMinor: null,
          },
          [
            {
              costCenterId: engineering.department.unitId,
              baseMinor: 100_000_000n,
              reserveMinor: 0n,
              spentMinor: 90_000_000n,
              spentAfterMonthMinor: 0n,
              committedMinor: 0n,
              pendingSpendMinor: 0n,
              remainingMinor: 10_000_000n,
              invoiceBasisMinor: 0n,
              invoiceActualMinor: 0n,
              variancePpm: 0n,
              priceIncreaseMinor: 0n,
              forecastMinor: 90_000_000n,
              paceBasisPoints: 27_000n,
              light: 'YELLOW',
            },
          ],
        ),
      )
    ).id;
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    engineering = await h.departmentWithHead('B-R10-ENG');
    design = await h.departmentWithHead('B-R10-DES');
    period = await createReview(3);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-48/49/50 rejects positive needs without a matching form and accepts evidence alone for zero needs', async () => {
    const attachmentId = await form(engineering.head.account, 5 * M);
    const absent = await explain(5 * M).expect(422);
    expect(absent.body).toMatchObject({
      error: {
        code: 'BUDGET_REVIEW.NEEDS_FORM_INVALID',
        details: { problems: [{ kind: 'FORM_REQUIRED' }], truncated: false },
      },
    });
    const wrongTotal = await explain(4 * M, { needsFormAttachmentId: attachmentId }).expect(422);
    expect(wrongTotal.body).toMatchObject({
      error: {
        code: 'BUDGET_REVIEW.NEEDS_FORM_INVALID',
        details: {
          problems: [{ kind: 'TOTAL_MISMATCH', row: null, column: null, expected: '4000000', actual: '5000000' }],
        },
      },
    });
    expect(h.codeOf(await explain(0, { needsFormAttachmentId: attachmentId }).expect(422))).toBe('VALIDATION_ERROR');
    const proof = await evidence(engineering.head.account);
    const zero = await explain(0, { evidenceAttachmentIds: [proof] }).expect(200);
    expect(h.dataOf(zero)).toMatchObject({ needsForm: null, evidence: [{ attachmentId: proof, extension: 'pdf' }] });
  });

  it('VD-47/51/51e/52 binds and replaces files, validates retained BM-10, and enforces download scope', async () => {
    const first = await form(engineering.head.account, 5 * M);
    const second = await form(engineering.head.account, 6 * M);
    const output = await explain(5 * M, { needsFormAttachmentId: first }).expect(200);
    expect(h.dataOf(output)).toMatchObject({
      needsForm: { attachmentId: first, total: String(5 * M) },
      evidence: [],
    });
    await explain(5 * M, { needsFormAttachmentId: first }).expect(200);
    expect(h.codeOf(await explain(6 * M, { needsFormAttachmentId: first }).expect(422))).toBe(
      'BUDGET_REVIEW.NEEDS_FORM_INVALID',
    );
    await explain(6 * M, { needsFormAttachmentId: second }).expect(200);
    expect(await files()).toEqual(
      expect.arrayContaining([
        { id: first, status: 'REMOVED' },
        { id: second, status: 'ATTACHED' },
      ]),
    );
    const read = await request(h.server())
      .get(`/api/v1/budget-review-periods/${period}`)
      .set(h.as(h.finance))
      .expect(200);
    expect(h.dataOf(read)).toMatchObject({ items: [{ needsForm: { attachmentId: second }, evidence: [] }] });
    for (const account of [h.finance, h.deciderOf(), engineering.head.account]) await link(second, account).expect(200);
    for (const account of [design.head.account, h.bystander.account]) {
      expect(h.codeOf(await link(second, account).expect(404))).toBe('BUDGET_ATTACHMENT.NOT_FOUND');
    }
    expect(h.codeOf(await link(first, h.finance).expect(404))).toBe('BUDGET_ATTACHMENT.NOT_FOUND');
  });

  it('Z2-a audits each attachment added or removed when the explanation is replaced', async () => {
    const first = await form(engineering.head.account, 5 * M);
    const second = await form(engineering.head.account, 6 * M);
    await explain(5 * M, { needsFormAttachmentId: first }).expect(200);
    await explain(6 * M, { needsFormAttachmentId: second }).expect(200);

    const { rows } = await h.ctx.sql.query<{ action: string; resource_id: string }>(
      `SELECT action, resource_id FROM audit_events
       WHERE resource_type = 'BUDGET_ATTACHMENT' AND resource_id = ANY($1::text[])
         AND action IN ('BUDGET_ATTACHMENT.ATTACHED', 'BUDGET_ATTACHMENT.REMOVED')
       ORDER BY action, resource_id`,
      [[first, second]],
    );
    expect(rows).toEqual([
      ...[first, second].sort().map((id) => ({ action: 'BUDGET_ATTACHMENT.ATTACHED', resource_id: id })),
      { action: 'BUDGET_ATTACHMENT.REMOVED', resource_id: first },
    ]);
  });

  it('Z3-a rejects uploaded evidence from a different department head', async () => {
    const proof = await evidence(design.head.account);
    const response = await explain(0, { evidenceAttachmentIds: [proof] }).expect(422);
    expect(h.codeOf(response)).toBe('BUDGET_ATTACHMENT.NOT_ATTACHABLE');
  });

  it('Z3-b rejects a BM-10 attached to a different line before reading it', async () => {
    const otherPeriod = await createReview(6);
    const attachmentId = await form(engineering.head.account, 5 * M);
    await explain(5 * M, { needsFormAttachmentId: attachmentId }, otherPeriod).expect(200);

    const read = jest.spyOn(h.storage, 'readPrefix');
    try {
      const response = await explain(5 * M, { needsFormAttachmentId: attachmentId }).expect(422);
      expect(h.codeOf(response)).toBe('BUDGET_ATTACHMENT.NOT_ATTACHABLE');
      expect(read).not.toHaveBeenCalled();
    } finally {
      read.mockRestore();
    }
  });

  it('rejects cross-target attachment binding in the database', async () => {
    const foreign = await uploadAskAttachment(h, engineering.head.account, {
      fileName: 'other.pdf',
      contentType: 'application/pdf',
      content: Buffer.from('%PDF-1.4\n%%EOF\n'),
    });
    await expect(
      h.ctx.sql.query(
        `
      UPDATE budget_attachments
      SET review_line_id = (SELECT id FROM budget_review_lines WHERE period_id = $2)
      WHERE id = $1`,
        [foreign, period],
      ),
    ).rejects.toThrow(/budget_attachments_target_owner_check/);
  });

  it('VD-51c leaves only one active set after concurrent writes to the same line', async () => {
    const first = await form(engineering.head.account, 5 * M);
    const second = await form(engineering.head.account, 6 * M);
    await Promise.all([
      explain(5 * M, { needsFormAttachmentId: first }).expect(200),
      explain(6 * M, { needsFormAttachmentId: second }).expect(200),
    ]);
    expect((await files()).filter((file) => file.status === 'ATTACHED')).toHaveLength(1);
  });

  it('VD-51b/51d rechecks the period after reading the workbook and guards signed rows', async () => {
    const original = await form(engineering.head.account, 5 * M);
    await explain(5 * M, { needsFormAttachmentId: original }).expect(200);
    const attachmentId = await form(engineering.head.account, 5 * M);
    const before = await files();
    const read = h.storage.readPrefix.bind(h.storage);
    let foundRead!: () => void;
    let continueRead!: () => void;
    const reading = new Promise<void>((resolve) => {
      foundRead = resolve;
    });
    const release = new Promise<void>((resolve) => {
      continueRead = resolve;
    });
    const held = jest.spyOn(h.storage, 'readPrefix').mockImplementationOnce(async (...args) => {
      foundRead();
      await release;
      return read(...args);
    });
    const writing = explain(5 * M, { needsFormAttachmentId: attachmentId }).then((response) => response);
    try {
      await Promise.race([
        reading,
        writing.then((response) => {
          throw new Error(`Early response: ${response.status}`);
        }),
      ]);
      await sign();
    } finally {
      continueRead();
      held.mockRestore();
    }
    const response = await writing;
    expect([response.status, h.codeOf(response)]).toEqual([409, 'BUDGET_REVIEW.NOT_AWAITING_EXPLANATIONS']);
    expect(await files()).toEqual(before);
    await expect(
      h.ctx.sql.query(
        `
      UPDATE budget_attachments SET status = 'ATTACHED', attached_at = now(),
        review_line_id = (SELECT id FROM budget_review_lines WHERE period_id = $2)
      WHERE id = $1`,
        [attachmentId, period],
      ),
    ).rejects.toThrow(/awaits explanations/);
    await expect(
      h.ctx.sql.query(
        `
      UPDATE budget_review_lines SET explanation_needs_form_lines = NULL WHERE period_id = $1`,
        [period],
      ),
    ).rejects.toThrow(/waits for explanations/);
    await expect(
      h.ctx.sql.query(
        `UPDATE budget_review_lines SET explanation_needs_form_attachment_id = NULL WHERE period_id = $1`,
        [period],
      ),
    ).rejects.toThrow(/waits for explanations/);
  });
});
