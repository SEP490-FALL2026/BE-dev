import { z } from 'zod';

export const INVOICE_MAX_BYTES = 5 * 1024 * 1024;
export const AI_SERVICE_ERROR_CODES_V2 = [
  'CONTEXT_INVALID',
  'UNAUTHORIZED',
  'CONTRACT_VERSION_MISMATCH',
  'CONTEXT_TOO_LARGE',
  'DOCUMENT_UNREADABLE',
  'BUSY',
  'MODEL_ERROR',
  'MODEL_LOADING',
  'MODEL_TIMEOUT',
] as const;

const text = (max: number, min = 0) =>
  z.string().refine(
    (value) => {
      const length = [...value].length;
      return length >= min && length <= max;
    },
    { message: `expected ${min}..${max} code points` },
  );
const requestRef = z.string().regex(/^R\d{3}$/);
const factId = z.string().regex(/^F\d{2}$/);
const relationKey = z.string().regex(/^R\d{3}_F\d{2}$/);
const pairRef = z.string().regex(/^P\d{2}$/);
const questionSlot = z.string().regex(/^Q\d{2}$/);
const quote = text(200, 1).nullable();
const count = z.number().int().nonnegative();
const baseRequest = { contractVersion: z.literal('2'), invocationId: z.uuid(), locale: z.enum(['vi', 'en']) };

export const analysisContextV2Schema = z
  .strictObject({
    requests: z
      .array(
        z.strictObject({
          ref: requestRef,
          softwareName: text(200),
          planName: text(200),
          termLabel: text(60).nullable(),
          reason: text(1000),
          replyNote: text(1000).nullable(),
        }),
      )
      .min(1)
      .max(6),
    facts: z
      .array(
        z.strictObject({
          id: factId,
          code: z.enum(['SAME_GROUP_HELD', 'DEPT_HAS_EQUIVALENT', 'EQUIVALENT_ASSESSED', 'TERM']),
          requestRef,
          label: text(500),
        }),
      )
      .max(24),
    relationTasks: z.array(z.strictObject({ key: relationKey, requestRef, factId })).max(12),
    pairTasks: z.array(z.strictObject({ ref: pairRef, a: requestRef, b: requestRef })).max(6),
    questionSlots: z
      .array(
        z.strictObject({
          slot: questionSlot,
          findingCode: z.enum([
            'DUP_HELD',
            'DUP_HELD_UNUSED',
            'DUP_OPEN',
            'DEPT_HAS_EQUIVALENT',
            'REASON_NO_TASK',
            'REASON_CONTRADICTS_DATA',
          ]),
          requestRef,
        }),
      )
      .max(8),
  })
  .superRefine((context, issues) => {
    const requestRefs = new Set(context.requests.map((request) => request.ref));
    const facts = new Map(context.facts.map((fact) => [fact.id, fact]));
    const invalid =
      requestRefs.size !== context.requests.length ||
      facts.size !== context.facts.length ||
      context.facts.some((fact) => !requestRefs.has(fact.requestRef)) ||
      context.relationTasks.some(
        (task) =>
          facts.get(task.factId)?.requestRef !== task.requestRef || task.key !== `${task.requestRef}_${task.factId}`,
      ) ||
      context.pairTasks.some((task) => task.a === task.b || !requestRefs.has(task.a) || !requestRefs.has(task.b)) ||
      context.questionSlots.some((slot) => !requestRefs.has(slot.requestRef));
    const duplicateTasks = [
      context.relationTasks.map((task) => task.key),
      context.pairTasks.map((task) => task.ref),
      context.questionSlots.map((slot) => slot.slot),
    ].some((keys) => new Set(keys).size !== keys.length);
    if (invalid || duplicateTasks)
      issues.addIssue({ code: 'custom', message: 'references must be unique and belong to this context' });
  });
export type AnalysisContextV2 = z.output<typeof analysisContextV2Schema>;
export const accessRequestAnalysisRequestV2Schema = z.strictObject({
  ...baseRequest,
  context: analysisContextV2Schema,
});
export type AccessRequestAnalysisRequestV2 = z.output<typeof accessRequestAnalysisRequestV2Schema>;

export const analysisParsedV2Schema = z.strictObject({
  readings: z.record(requestRef, z.strictObject({ purpose: z.enum(['STATES_TASK', 'NO_TASK']), quote })),
  relations: z.record(
    relationKey,
    z.strictObject({ relation: z.enum(['CONTRADICTS', 'CONSISTENT', 'SILENT']), quote }),
  ),
  pairs: z.record(
    pairRef,
    z.strictObject({ relation: z.enum(['DISTINCT', 'SAME', 'ONE_MISSING']), quoteA: quote, quoteB: quote }),
  ),
  questions: z.record(questionSlot, text(200, 1)),
});
export type AnalysisParsedV2 = z.output<typeof analysisParsedV2Schema>;

const responseFields = {
  contractVersion: z.literal('2'),
  invocationId: z.uuid(),
  modelId: z.string(),
  modelRevision: z.string(),
  promptVersion: z.string(),
  promptText: z.string(),
  rawResponse: z.string(),
  parseStatus: z.enum(['OK', 'INVALID_JSON', 'SCHEMA_MISMATCH']),
  usage: z.strictObject({ promptTokens: count, completionTokens: count }),
  latencyMs: count,
};
const parsedMatchesStatus = (answer: { parseStatus: string; parsed: unknown }) =>
  (answer.parseStatus === 'OK') === (answer.parsed !== null);
export const accessRequestAnalysisResponseV2Schema = z
  .strictObject({
    ...responseFields,
    schemaVersion: z.literal('ara-schema-v1'),
    parsed: analysisParsedV2Schema.nullable(),
  })
  .refine(parsedMatchesStatus, { message: 'parsed is present exactly when parseStatus is OK' });
export type AccessRequestAnalysisResponseV2 = z.output<typeof accessRequestAnalysisResponseV2Schema>;

const contentBase64 = z
  .string()
  .max(Math.ceil(INVOICE_MAX_BYTES / 3) * 4)
  .refine((value) => Buffer.from(value, 'base64').toString('base64') === value, {
    message: 'expected canonical base64',
  })
  .refine((value) => Buffer.byteLength(value, 'base64') <= INVOICE_MAX_BYTES, { message: 'Document exceeds 5 MiB' });
export const invoiceExtractionRequestV2Schema = z.strictObject({
  ...baseRequest,
  document: z.strictObject({ mediaType: z.enum(['application/pdf', 'image/png', 'image/jpeg']), contentBase64 }),
});
export type InvoiceExtractionRequestV2 = z.output<typeof invoiceExtractionRequestV2Schema>;
const span = z.strictObject({ text: text(200, 1) }).nullable();
const invoiceHeaderBase = {
  vendorInvoiceNumber: span,
  issuedOn: span,
  sellerName: span,
  currency: span,
  subtotal: span,
  taxTotal: span,
  total: span,
};
export const invoiceTaxLineV2Schema = z.strictObject({
  label: span,
  rate: span,
  amount: span,
});
const invoiceLinesSchema = z
  .array(z.strictObject({ description: span, quantity: span, unitPrice: span, period: span, amount: span }))
  .max(10);
export const invoiceParsedV1Schema = z.strictObject({
  sourceText: text(12000),
  textTruncated: z.boolean(),
  pageCount: z.number().int().min(1).max(3),
  header: z.strictObject(invoiceHeaderBase),
  lines: invoiceLinesSchema,
});
export const invoiceParsedV2BodySchema = z.strictObject({
  sourceText: text(12000),
  textTruncated: z.boolean(),
  pageCount: z.number().int().min(1).max(3),
  header: z.strictObject({
    ...invoiceHeaderBase,
    taxLines: z.array(invoiceTaxLineV2Schema).max(3),
  }),
  lines: invoiceLinesSchema,
});
export const invoiceParsedV2Schema = z.union([invoiceParsedV2BodySchema, invoiceParsedV1Schema]);
export type InvoiceParsedV2 = z.output<typeof invoiceParsedV2Schema>;
export const invoiceTextSourceSchema = z.enum(['PDF_TEXT', 'OCR']);
export type InvoiceTextSource = z.output<typeof invoiceTextSourceSchema>;

export const invoiceExtractionResponseV2Schema = z
  .discriminatedUnion('schemaVersion', [
    z.strictObject({
      ...responseFields,
      schemaVersion: z.literal('inv-schema-v1'),
      textSource: invoiceTextSourceSchema.optional(),
      parsed: invoiceParsedV1Schema.nullable(),
    }),
    z.strictObject({
      ...responseFields,
      schemaVersion: z.literal('inv-schema-v2'),
      textSource: invoiceTextSourceSchema.optional(),
      parsed: invoiceParsedV2BodySchema.nullable(),
    }),
  ])
  .refine(parsedMatchesStatus, { message: 'parsed is present exactly when parseStatus is OK' });
export type InvoiceExtractionResponseV2 = z.output<typeof invoiceExtractionResponseV2Schema>;

export const ceilingDecisionRequestV2Schema = z.strictObject({
  ...baseRequest,
  document: z.strictObject({ mediaType: z.literal('application/pdf'), contentBase64 }),
});
export type CeilingDecisionRequestV2 = z.output<typeof ceilingDecisionRequestV2Schema>;

export const ceilingDecisionParsedV2Schema = z.strictObject({
  year: span,
  ceilingAmount: span,
  signedOn: span,
});
export type CeilingDecisionParsedV2 = z.output<typeof ceilingDecisionParsedV2Schema>;

export const ceilingDecisionResponseV2Schema = z
  .strictObject({
    ...responseFields,
    schemaVersion: z.literal('ceil-schema-v1'),
    textSource: z.literal('PDF_TEXT'),
    sourceText: text(12000),
    parsed: ceilingDecisionParsedV2Schema.nullable(),
  })
  .refine(parsedMatchesStatus, { message: 'parsed is present exactly when parseStatus is OK' });
export type CeilingDecisionResponseV2 = z.output<typeof ceilingDecisionResponseV2Schema>;
