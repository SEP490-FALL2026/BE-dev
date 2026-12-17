import { z } from 'zod';
import { jsonColumn, nullableJsonColumn } from '../../../infrastructure/database/json-column';
import {
  analysisContextV2Schema,
  analysisParsedV2Schema,
  invoiceExtractionRequestV2Schema,
  invoiceParsedV2Schema,
} from '../ai-service/ai-contract-v2.types';
import {
  legacyInvocationResultSchema,
  legacyQueueContextSchema,
  legacyQueueParsedSchema,
} from './invocation-legacy-v1.types';

const contextSchema = z.union([
  legacyQueueContextSchema,
  analysisContextV2Schema,
  invoiceExtractionRequestV2Schema.pick({ document: true }),
  z.strictObject({
    documentId: z.uuid(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/iu),
    sizeBytes: z.int().nonnegative(),
  }),
]);
const ceilingSpanSchema = z
  .strictObject({ text: z.string().refine((value) => [...value].length >= 1 && [...value].length <= 200) })
  .nullable();
const ceilingParsedSchema = z.strictObject({
  year: ceilingSpanSchema,
  ceilingAmount: ceilingSpanSchema,
  signedOn: ceilingSpanSchema,
});
const parsedSchema = z.union([
  legacyQueueParsedSchema,
  analysisParsedV2Schema,
  invoiceParsedV2Schema,
  ceilingParsedSchema,
]);
const checkedResultSchema = z.strictObject({
  feature: z.enum(['ACCESS_REQUEST_ANALYSIS', 'PURCHASE_INVOICE_READING', 'CEILING_DOCUMENT_READING']),
  data: z.record(z.string(), z.json()),
});
const resultSchema = z.union([legacyInvocationResultSchema, checkedResultSchema]);

export type InvocationContext = z.output<typeof contextSchema>;
export type InvocationParsed = z.output<typeof parsedSchema>;
export type InvocationStoredResult = z.output<typeof resultSchema>;
export type InvocationResult = z.output<typeof legacyInvocationResultSchema>;

export const aiInvocationContextJson = jsonColumn({
  table: 'ai_invocation_contents',
  column: 'context',
  schema: contextSchema,
  encode: (value) => value,
});
export const aiInvocationParsedJson = nullableJsonColumn({
  table: 'ai_invocation_contents',
  column: 'parsed',
  schema: parsedSchema,
  encode: (value) => value,
});
export const aiInvocationResultJson = nullableJsonColumn({
  table: 'ai_invocation_contents',
  column: 'result',
  schema: resultSchema,
  encode: (value) => value,
});

// Feature postchecks validate these objects before persistence; neither column stores a prompt or raw model response.
const checkedPayloadSchema = z.record(z.string(), z.json());
export type CheckedAiPayload = z.output<typeof checkedPayloadSchema>;
export const requestAnalysisReadingsJson = nullableJsonColumn({
  table: 'request_analyses',
  column: 'readings',
  schema: checkedPayloadSchema,
  encode: (value) => value,
});
export const invoiceReadingFieldsJson = nullableJsonColumn({
  table: 'purchase_invoice_readings',
  column: 'fields',
  schema: checkedPayloadSchema,
  encode: (value) => value,
});
