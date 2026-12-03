import { z } from 'zod';

export const lineKindSchema = z.enum(['TAX', 'CREDIT', 'DISCOUNT', 'ADJUSTMENT', 'PRORATION', 'USAGE', 'PLAN']);
export type LineKind = z.output<typeof lineKindSchema>;

export const invoiceLayoutSchema = z.enum(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8']);
export type InvoiceLayout = z.output<typeof invoiceLayoutSchema>;

export const prefillFieldSchema = z.enum([
  'link',
  'vendorInvoiceNumber',
  'issuedOn',
  'servicePeriodMonth',
  'quantity',
  'unitPriceOriginal',
  'netAmount',
  'deductibleTax',
  'nonDeductibleTax',
  'paymentSource',
  'exchange',
]);
export type PrefillField = z.output<typeof prefillFieldSchema>;

export const prefillReasonSchema = z.enum([
  'NOT_VERBATIM',
  'AMBIGUOUS',
  'FUTURE_DATE',
  'SUM_MISMATCH',
  'OCR',
  'FROM_DUE_PERIOD',
  'FROM_ISSUE_DATE',
  'MIXED_PERIODS',
  'MIXED_LINES',
  'PRORATION',
  'CREDIT_LINES',
  'USAGE_LINES',
  'LINES_NOT_MATCHED',
  'CURRENCY_UNKNOWN',
  'FX_CONVERTED',
  'EXCHANGE_RATE_MISSING',
  'TAX_NOT_DEDUCTIBLE_DEFAULT',
  'TAX_ARITHMETIC',
  'TAX_NOT_FOUND',
  'TAX_MISMATCH',
  'LEGACY_READING',
  'CREDIT_NOTE',
  'FX_CARD_FEE',
  'LINK_UNKNOWN',
  'DEFAULT_PAYMENT_SOURCE',
]);
export type PrefillReason = z.output<typeof prefillReasonSchema>;

export const prefillOriginSchema = z.enum(['READ', 'DERIVED', 'DEFAULT', 'CONVERTED', 'NONE']);
export type PrefillOrigin = z.output<typeof prefillOriginSchema>;

export const prefillReviewSchema = z.enum(['OK', 'CHECK']);
export type PrefillReview = z.output<typeof prefillReviewSchema>;

export const prefillCellSchema = z.strictObject({
  origin: prefillOriginSchema,
  review: prefillReviewSchema,
  reasons: z.array(prefillReasonSchema).max(12),
});
export type PrefillCell = z.output<typeof prefillCellSchema>;

export const prefillWarningSchema = z.enum([
  'NUMBER_TAKEN',
  'SEAT_PURCHASE_LIKELY',
  'LINE_AMOUNT_MISMATCH',
  'SUBTOTAL_MISMATCH',
  'TOTAL_MISMATCH',
  'FUTURE_ISSUE_DATE',
  'TAX_TOTAL_MISMATCH',
  'TAX_RATE_MISMATCH',
]);
export type PrefillWarning = z.output<typeof prefillWarningSchema>;

export const prefillLineSchema = z.strictObject({
  kind: lineKindSchema,
  description: z.string().nullable(),
  quantity: z.string().nullable(),
  unitPrice: z.string().nullable(),
  amount: z.string().nullable(),
  servicePeriodMonth: z.string().nullable(),
  subscriptionLineId: z.uuid().nullable(),
  review: prefillReviewSchema,
});
export type PrefillLine = z.output<typeof prefillLineSchema>;

export const prefillTaxSchema = z.strictObject({
  label: z.string().nullable(),
  ratePercent: z.string().nullable(),
  amountOriginal: z.string(),
  amountVnd: z.string().nullable(),
  deductible: z.boolean(),
  basis: z.literal('SAFE_DEFAULT'),
  review: prefillReviewSchema,
});
export type PrefillTax = z.output<typeof prefillTaxSchema>;

export const prefillExchangeSchema = z.strictObject({
  currency: z.string(),
  rate: z.string(),
  rateDate: z.string(),
  source: z.literal('RATE_TABLE'),
});
export type PrefillExchange = z.output<typeof prefillExchangeSchema>;

export const invoicePrefillSchema = z.strictObject({
  body: z.record(z.string(), z.unknown()),
  layout: z.array(invoiceLayoutSchema).max(9),
  cells: z.record(prefillFieldSchema, prefillCellSchema),
  missing: z.array(prefillFieldSchema).max(11),
  lines: z.array(prefillLineSchema).max(10),
  taxes: z.array(prefillTaxSchema).max(4),
  exchange: prefillExchangeSchema.nullable(),
  warnings: z.array(prefillWarningSchema).max(10),
});
export type InvoicePrefill = z.output<typeof invoicePrefillSchema>;
