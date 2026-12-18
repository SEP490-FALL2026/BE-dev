import request, { type Test } from 'supertest';
import type { ApiAccount } from './api-accounts';
import { BM10_CONTENT_TYPE, buildBm10File, fixtureMinor, matchingBm10 } from './bm10-file';
import { afterPreparing } from './budget-files';
import type { BudgetHarness } from './budget-harness';

const PDF_CONTENT_TYPE = 'application/pdf';
const SAMPLE_PDF_BYTES = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0x25, 0x45, 0x4f, 0x46, 0x0a,
]);

export async function uploadAskAttachment(
  h: BudgetHarness,
  account: ApiAccount,
  file: { fileName: string; contentType: string; content: Uint8Array },
  target: 'budget-adjustment-requests' | 'budget-review-explanations' = 'budget-adjustment-requests',
): Promise<string> {
  const declared = await request(h.server())
    .post(`/api/v1/${target}/attachments`)
    .set(h.as(account))
    .send({ fileName: file.fileName, contentType: file.contentType, sizeBytes: file.content.byteLength })
    .expect(201);
  const { attachment } = h.dataOf<{ attachment: { id: string } }>(declared);
  const link = h.storage.uploadLinks[h.storage.uploadLinks.length - 1];
  h.storage.put(link.key, {
    content: file.content,
    contentLength: file.content.byteLength,
    contentType: file.contentType,
  });
  await request(h.server()).post(`/api/v1/budget-attachments/${attachment.id}/complete`).set(h.as(account)).expect(200);

  return attachment.id;
}

/**
 * Uploads a BM-10 workbook and an optional supporting PDF via the ASK attachment routes (SPEC §4.12).
 * Returns `{ attachmentIds, formAttachmentId }` ready to include in a `POST /budget-adjustment-requests` ASK body.
 */
export async function buildAskForm(
  h: BudgetHarness,
  options: {
    account: ApiAccount;
    amountMinor: bigint;
    lines?: readonly (readonly string[])[];
    totalMinor?: bigint;
    includePdf?: boolean;
  },
): Promise<{ attachmentIds: string[]; formAttachmentId: string; pdfAttachmentId: string | null }> {
  const bm10Bytes = options.lines
    ? await buildBm10File({ lines: options.lines, totalMinor: options.totalMinor ?? options.amountMinor })
    : await matchingBm10(options.totalMinor ?? options.amountMinor);
  const formAttachmentId = await uploadAskAttachment(h, options.account, {
    fileName: 'BM-10-ask.xlsx',
    contentType: BM10_CONTENT_TYPE,
    content: bm10Bytes,
  });
  const pdfAttachmentId =
    options.includePdf === false
      ? null
      : await uploadAskAttachment(h, options.account, {
          fileName: 'minh-chung.pdf',
          contentType: PDF_CONTENT_TYPE,
          content: SAMPLE_PDF_BYTES,
        });

  return {
    attachmentIds: pdfAttachmentId ? [formAttachmentId, pdfAttachmentId] : [formAttachmentId],
    formAttachmentId,
    pdfAttachmentId,
  };
}

/** Attaches a matching BM-10 to an ASK SuperTest call when the suite did not pass attachmentIds / formAttachmentId. */
export function withAskFormFile<T extends Test>(
  test: T,
  h: BudgetHarness,
  account: ApiAccount,
  body: { direction?: unknown; amount?: unknown; attachmentIds?: unknown; formAttachmentId?: unknown },
): T {
  return body.direction !== 'ASK' || body.attachmentIds !== undefined || body.formAttachmentId !== undefined
    ? test
    : afterPreparing(test, async () => {
        const held = (test as unknown as { _data: Record<string, unknown> })._data;
        const files = await buildAskForm(h, {
          account,
          amountMinor: fixtureMinor(body.amount),
          includePdf: false,
        });
        held.attachmentIds = files.attachmentIds;
        held.formAttachmentId = files.formAttachmentId;
      });
}
