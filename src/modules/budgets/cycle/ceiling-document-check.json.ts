import { z } from 'zod';
import { nullableJsonColumn } from '../../../infrastructure/database/json-column';

const checkIdentity = { attachmentId: z.uuid(), checkedAt: z.iso.datetime() };
const unreadable = z.strictObject({ ...checkIdentity, unreadable: z.literal(true) });
const providerMode = z.enum(['MODEL', 'SIMULATED']).nullable().default(null);
const pdfUnreadable = z.strictObject({ ...checkIdentity, unreadable: z.literal(true), providerMode });

export const ceilingDocumentXlsxSchema = z.discriminatedUnion('unreadable', [
  unreadable,
  z.strictObject({
    ...checkIdentity,
    unreadable: z.literal(false),
    year: z.number().int().nonnegative(),
    ceilingMinor: z.string(),
    reserveMinor: z.string(),
  }),
]);

function verifiedSpan<T extends z.ZodType>(value: T) {
  return z.strictObject({ value: value.nullable(), status: z.enum(['VERIFIED', 'NEEDS_CHECK', 'NOT_FOUND']) });
}

export const ceilingDocumentPdfSchema = z.discriminatedUnion('unreadable', [
  pdfUnreadable,
  z.strictObject({
    ...checkIdentity,
    unreadable: z.literal(false),
    providerMode,
    year: verifiedSpan(z.number().int()),
    ceilingAmountMinor: verifiedSpan(z.string()),
    signedOn: verifiedSpan(z.string()),
  }),
]);

export const ceilingDocumentCheckSchema = z.strictObject({
  xlsx: ceilingDocumentXlsxSchema.nullable(),
  pdf: ceilingDocumentPdfSchema.nullable(),
});
export type CeilingDocumentCheck = z.infer<typeof ceilingDocumentCheckSchema>;
export type CeilingDocumentXlsx = z.infer<typeof ceilingDocumentXlsxSchema>;
export type CeilingDocumentPdf = z.infer<typeof ceilingDocumentPdfSchema>;

export const ceilingDocumentCheckJson = nullableJsonColumn({
  table: 'budget_cycles',
  column: 'ceiling_document_check',
  schema: ceilingDocumentCheckSchema,
  encode: ({ xlsx, pdf }) => ({ xlsx, pdf }),
});
