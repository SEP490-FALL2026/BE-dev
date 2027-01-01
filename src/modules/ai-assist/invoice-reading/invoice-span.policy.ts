import type { InvoiceTextSource } from '../ai-service/ai-contract-v2.types';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { invoiceParsedV2Schema } from '../ai-service/ai-contract-v2.types';
import { z } from 'zod';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import {
  hasInvoiceNumberLabelBefore,
  hasMergedDescriptionColumns,
  truncatedDescription,
  verifyVendorInvoiceNumberText,
} from './invoice-description-evidence.policy';
import {
  applyMoneyRoleEvidence,
  hasNegativeOccurrence,
  lineMismatch,
  removeAggregateTaxLine,
  subtotalMismatch,
  taxChecksOf,
  totalLineIncludesTax,
  totalMismatch,
} from './invoice-money-role.policy';
import {
  hasEquivalentNegative,
  numberIndexOf,
  numberOf,
  numberPattern,
  stripSign,
  vndGroupedNumberOf,
  type InvoiceLocale,
  type NumberIndex,
} from './invoice-number.policy';
import { taxLabelOf } from './invoice-tax-label.policy';
import {
  currencyCodes,
  currencyOf,
  currencySymbols,
  dateOf,
  dayFirstDateOf,
  groupedNumberOf,
  groupSeparatorOf,
  hasDateSpan,
  hasDeclaredNonVndCurrency,
  inferredCurrencyOf,
  isVietnameseInvoice,
  partialPeriodInfoOf,
  periodOf,
  repairInvoice,
  shouldDowngradeTaxTotal,
  isPlainCreditPaper,
} from './repair/invoice-repair.policy';
import type { RepairedInvoice } from './repair/invoice-repair.policy';

type Parsed = z.output<typeof invoiceParsedV2Schema>;
type Kind = 'text' | 'date' | 'number' | 'currency' | 'period';
export type { InvoiceLocale };

export const fieldReasonSchema = z.enum([
  'NOT_VERBATIM',
  'AMBIGUOUS',
  'FUTURE_DATE',
  'SUM_MISMATCH',
  'OCR',
  'MULTI_LINE',
  'FOREIGN_CURRENCY',
  'ALWAYS_MANUAL',
]);
export type FieldReason = z.output<typeof fieldReasonSchema>;
export const fieldSchema = z.strictObject({
  status: z.enum(['VERIFIED', 'NEEDS_CHECK', 'NOT_FOUND', 'MANUAL_ONLY']),
  value: z.string().nullable(),
  reason: fieldReasonSchema.optional(),
});
export type Field = z.output<typeof fieldSchema>;
const missing: Field = { status: 'NOT_FOUND', value: null };
const manualOf = (reason: FieldReason): Field => ({ status: 'MANUAL_ONLY', value: null, reason });
const checkOf = (reason: FieldReason, value: string | null = null): Field => ({ status: 'NEEDS_CHECK', value, reason });

const parse = (
  value: string,
  kind: Kind,
  locale: InvoiceLocale,
  sourceText: string,
  vndAmount: boolean,
  allowNegative: boolean,
): string | null => {
  switch (kind) {
    case 'text':
      return value;
    case 'date':
      return dateOf(value);
    case 'number':
      if (vndAmount && value.includes('.')) return vndGroupedNumberOf(value, '.', allowNegative);
      if (vndAmount && value.includes(',')) return vndGroupedNumberOf(value, ',', allowNegative);
      return numberOf(value, locale, allowNegative);
    case 'currency':
      return currencyOf(value, sourceText);
    case 'period':
      return periodOf(value);
  }
};

function isVerbatimSpan(kind: Kind, text: string, source: string, numberIndex?: NumberIndex): boolean {
  if (kind === 'number') return numberIndex ? numberIndex.matchesOf(text).length > 0 : numberPattern(text).test(source);
  if (kind === 'date') return hasDateSpan(source, fold(text, true));
  return source.includes(fold(text, true));
}

export function spanToValue(
  span: { text: string } | null,
  kind: Kind,
  locale: InvoiceLocale,
  sourceText: string,
  vndAmount = false,
  allowNegative = false,
  numberIndex?: NumberIndex,
): Field {
  if (!span) return missing;
  const text = span.text.trim();
  const source = fold(sourceText, true);
  const { unsigned, negative } = stripSign(text);
  const equivalentNegative =
    kind === 'number' &&
    allowNegative &&
    negative &&
    hasEquivalentNegative(sourceText, unsigned, currencySymbols.keys(), numberIndex);
  const verbatim = isVerbatimSpan(kind, text, source, numberIndex);
  if (text === '' || (!verbatim && !equivalentNegative)) return checkOf('NOT_VERBATIM');
  const value = parse(text, kind, locale, sourceText, vndAmount, allowNegative);
  return value === null ? checkOf('AMBIGUOUS') : { status: 'VERIFIED', value };
}

const checkSchema = z.enum([
  'LINE_AMOUNT_MISMATCH',
  'SUBTOTAL_MISMATCH',
  'TOTAL_MISMATCH',
  'FUTURE_ISSUE_DATE',
  'TAX_TOTAL_MISMATCH',
  'TAX_RATE_MISMATCH',
]);
const PARTIAL_MONTH_SCHEMA = z.string().refine((value) => /^\d{4}-\d{2}$/.test(value));
const lineSchema = z.strictObject({
  description: fieldSchema,
  quantity: fieldSchema,
  unitPrice: fieldSchema,
  amount: fieldSchema,
  period: fieldSchema,
  partialPeriod: z.literal(true).optional(),
  partialPeriodMonth: PARTIAL_MONTH_SCHEMA.optional(),
  subscriptionLineId: z.uuid().optional(),
});
const taxLineSchema = z.strictObject({ label: fieldSchema, rate: fieldSchema, amount: fieldSchema });
export const invoiceFieldsSchema = z.strictObject({
  fields: z.strictObject({
    vendorInvoiceNumber: fieldSchema,
    sellerName: fieldSchema.optional(),
    issuedOn: fieldSchema,
    servicePeriodMonth: fieldSchema,
    quantity: fieldSchema,
    unitPriceOriginal: fieldSchema,
    currency: fieldSchema,
    subtotal: fieldSchema.optional(),
    total: fieldSchema.optional(),
    netAmount: fieldSchema,
    taxTotal: fieldSchema.optional(),
    deductibleTax: fieldSchema,
    nonDeductibleTax: fieldSchema,
    paymentSource: fieldSchema,
  }),
  lines: z.array(lineSchema).max(10),
  taxLines: z.array(taxLineSchema).max(3).optional(),
  checks: z.array(checkSchema).max(6),
  textTruncated: z.boolean(),
});
type Line = z.output<typeof lineSchema>;
type TaxLine = z.output<typeof taxLineSchema>;
type Fields = z.output<typeof invoiceFieldsSchema>;
export type MappedInvoice = Fields & {
  signConflict?: true;
  /** Giấy hoàn tiền in số trơn (SPEC-INV-90 1.9): biểu mẫu không tự điền tiền và thuế. */
  creditPaper?: true;
  repairs?: Array<{ path: string; text: string | null }>;
};
type Check = z.output<typeof checkSchema>;
type Money = { subtotal: Field; tax: Field; total: Field };

function checksOf(
  lines: Line[],
  taxLines: TaxLine[],
  { subtotal, tax, total }: Money,
  issuedOn: Field,
  today: string,
  currency: string | null,
  totalIncludesTax = false,
): Check[] {
  const result: Check[] = [];
  if (lines.some(lineMismatch)) result.push('LINE_AMOUNT_MISMATCH');
  if (subtotalMismatch(lines, subtotal)) result.push('SUBTOTAL_MISMATCH');
  if (totalMismatch(subtotal, tax, taxLines, total, totalIncludesTax)) result.push('TOTAL_MISMATCH');
  if (issuedOn.value !== null && issuedOn.value > today) result.push('FUTURE_ISSUE_DATE');
  result.push(...taxChecksOf(taxLines, subtotal, tax, lines.length, currency));
  return result;
}

export function emptyInvoice(): Fields {
  return {
    fields: {
      vendorInvoiceNumber: missing,
      issuedOn: missing,
      servicePeriodMonth: missing,
      quantity: missing,
      unitPriceOriginal: missing,
      currency: missing,
      netAmount: missing,
      taxTotal: missing,
      deductibleTax: manualOf('ALWAYS_MANUAL'),
      nonDeductibleTax: manualOf('ALWAYS_MANUAL'),
      paymentSource: manualOf('ALWAYS_MANUAL'),
    },
    lines: [],
    taxLines: [],
    checks: [],
    textTruncated: false,
  };
}

function netAmountOf(currency: Field, subtotal: Field, checks: Check[]): Field {
  if (currency.value === null) return currency;
  if (currency.value !== 'VND') return manualOf('FOREIGN_CURRENCY');
  if (checks.includes('SUBTOTAL_MISMATCH') || checks.includes('LINE_AMOUNT_MISMATCH')) {
    return subtotal.value !== null
      ? checkOf('SUM_MISMATCH', subtotal.value)
      : checkOf(subtotal.reason ?? 'SUM_MISMATCH');
  }
  return subtotal;
}

const singleLineField = (lines: Line[], pick: (line: Line) => Field): Field =>
  lines.length === 1 ? pick(lines[0]) : lines.length > 1 ? manualOf('MULTI_LINE') : missing;

function applySingleLineEvidence(
  line: Line,
  rawLine: Parsed['lines'][number],
  sourceText: string,
  moneySpans: Array<{ text: string } | null>,
): void {
  if (line.description.value !== null && hasMergedDescriptionColumns(rawLine, sourceText)) {
    line.description = checkOf(line.description.reason === 'OCR' ? 'OCR' : 'AMBIGUOUS', line.description.value);
  }
  if (line.description.value !== null && truncatedDescription(rawLine, sourceText, line.period, currencyOf)) {
    line.description = checkOf('AMBIGUOUS', line.description.value);
  }
  applyMoneyRoleEvidence(rawLine, line, sourceText);
  const text = rawLine.unitPrice?.text.trim();
  if (line.unitPrice.status !== 'VERIFIED' || !text || text !== rawLine.amount?.text.trim()) return;
  const printed = [...fold(sourceText, true).matchAll(numberPattern(text))].length;
  const others = moneySpans.filter((span) => span?.text.trim() === text).length - 1;
  if (printed <= others) line.unitPrice = checkOf('AMBIGUOUS', line.unitPrice.value);
}

function markPartialPeriod(line: Line, periodText: string | undefined): void {
  const partial = line.period.reason !== 'NOT_VERBATIM' && periodText ? partialPeriodInfoOf(periodText) : null;
  if (partial) line.partialPeriod = true;
  if (partial?.month) line.partialPeriodMonth = partial.month;
}

function mapLines(
  parsed: Parsed,
  read: (span: { text: string } | null, kind: Kind) => Field,
  money: (span: { text: string } | null, allowNegative?: boolean) => Field,
  downgrade: (path: string, field: Field) => Field,
  cleaned: ReadonlyMap<string, string>,
): Line[] {
  const { header } = parsed;
  const rawTaxLines = 'taxLines' in header ? header.taxLines : [];
  const moneySpans = [
    header.subtotal,
    header.taxTotal,
    header.total,
    ...rawTaxLines.map((line) => line.amount),
    ...parsed.lines.flatMap((line) => [line.unitPrice, line.amount]),
  ];
  const lines: Line[] = parsed.lines.map((l) => ({
    description: read(l.description, 'text'),
    quantity: read(l.quantity, 'number'),
    unitPrice: money(l.unitPrice, true),
    amount: money(l.amount, true),
    period: read(l.period, 'period'),
  }));
  for (const [i, line] of lines.entries()) {
    const origDesc = cleaned.get(`lines.${i}.description`);
    const rawLine = origDesc !== undefined ? { ...parsed.lines[i], description: { text: origDesc } } : parsed.lines[i];
    applySingleLineEvidence(line, rawLine, parsed.sourceText, moneySpans);
    for (const key of ['description', 'quantity', 'unitPrice', 'amount', 'period'] as const)
      line[key] = downgrade(`lines.${i}.${key}`, line[key]);
    markPartialPeriod(line, parsed.lines[i].period?.text);
    if (!lineMismatch(line)) continue;
    for (const key of ['quantity', 'unitPrice', 'amount'] as const) line[key] = downgradeLineMismatch(line[key]);
  }
  return lines;
}

function verifyInvoiceNumber(span: { text: string } | null, locale: InvoiceLocale, sourceText: string): Field {
  const raw = spanToValue(span, 'text', locale, sourceText);
  if (raw.status !== 'VERIFIED' || raw.value === null) return raw;
  const v = verifyVendorInvoiceNumberText(raw.value);
  if (v === null) return checkOf('AMBIGUOUS');
  if (/\s/u.test(v) && !hasInvoiceNumberLabelBefore(sourceText, v)) return checkOf('AMBIGUOUS', v);
  return { status: 'VERIFIED', value: v };
}

const downgradeLineMismatch = (f: Field): Field => (f.status === 'VERIFIED' ? checkOf('SUM_MISMATCH', f.value) : f);

function mapTaxLines(
  header: Parsed['header'],
  locale: InvoiceLocale,
  taxTotal: string | null,
  read: (span: { text: string } | null, kind: Kind) => Field,
  money: (span: { text: string } | null, allowNegative?: boolean) => Field,
  downgrade: (path: string, field: Field) => Field,
): TaxLine[] {
  const taxLines = ('taxLines' in header ? header.taxLines : []).map((t, i) => ({
    label: downgrade(`taxLines.${i}.label`, read(t.label, 'text')),
    rate: read(t.rate, 'number'),
    amount: money(t.amount, true),
  }));
  removeAggregateTaxLine(taxLines, taxTotal);
  for (const line of taxLines) line.label = taxLabelOf(line.label, line.rate, (v) => numberOf(v, locale, false));
  return taxLines;
}

function resolveCurrency(
  span: { text: string } | null,
  locale: InvoiceLocale,
  sourceText: string,
): { field: Field; verifiedVnd: boolean } {
  const raw = spanToValue(span, 'currency', locale, sourceText);
  if (raw.status === 'VERIFIED') return { field: raw, verifiedVnd: raw.value === 'VND' };
  if (span && raw.reason === 'NOT_VERBATIM') {
    const inferred = inferredCurrencyOf(span.text, sourceText, currencyCodes);
    if (inferred !== null) return { field: checkOf('NOT_VERBATIM', inferred), verifiedVnd: false };
  }
  return { field: raw, verifiedVnd: false };
}

function resolveDate(span: { text: string } | null, locale: InvoiceLocale, sourceText: string): Field {
  const raw = spanToValue(span, 'date', locale, sourceText);
  if (!span || raw.value !== null || !isVietnameseInvoice(sourceText)) return raw;
  const text = span.text.trim();
  if (raw.reason === 'AMBIGUOUS') {
    const dmy = dayFirstDateOf(text);
    return dmy !== null ? checkOf('AMBIGUOUS', dmy) : raw;
  }
  if (raw.reason === 'NOT_VERBATIM' && text !== '') {
    const unique = hasDateSpan(stripMarks(fold(sourceText, true)), stripMarks(fold(text, true))) ? dateOf(text) : null;
    return unique !== null ? checkOf('NOT_VERBATIM', unique) : raw;
  }
  return raw;
}

function buildMoneyReader(
  sourceText: string,
  locale: InvoiceLocale,
  verifiedVnd: boolean,
  allowGrouped: boolean,
): (text: string) => string | null {
  const groupSep = allowGrouped ? groupSeparatorOf(sourceText) : null;
  return (text: string) => {
    const trimmed = text.trim();
    const direct = parse(trimmed, 'number', locale, sourceText, verifiedVnd, true);
    if (direct !== null) return direct;
    return groupSep !== null ? groupedNumberOf(trimmed, groupSep, true) : null;
  };
}

function createMoneyReader(
  sourceText: string,
  locale: InvoiceLocale,
  verifiedVnd: boolean,
  allowGrouped: boolean,
  review: (f: Field) => Field,
  onSignConflict: () => void,
  numberIndex: NumberIndex,
) {
  const groupSep = allowGrouped ? groupSeparatorOf(sourceText) : null;
  return (span: { text: string } | null, allowNegative = false): Field => {
    const raw = spanToValue(span, 'number', locale, sourceText, verifiedVnd, allowNegative, numberIndex);
    const grouped =
      span && raw.value === null && raw.reason === 'AMBIGUOUS' && groupSep !== null
        ? groupedNumberOf(span.text, groupSep, allowNegative)
        : null;
    const f = grouped !== null ? checkOf('AMBIGUOUS', grouped) : raw;
    if (
      span &&
      f.value !== null &&
      new Prisma.Decimal(f.value).greaterThan(0) &&
      hasNegativeOccurrence(span.text, sourceText, numberIndex)
    ) {
      onSignConflict();
      return checkOf('AMBIGUOUS');
    }
    return review(f);
  };
}

function downgradeField(path: string, field: Field, marks: RepairedInvoice): Field {
  if (field.value === null || marks.signed.has(path)) return field;
  if (marks.doubted.has(path) || (marks.repaired.has(path) && !marks.cleaned.has(path))) {
    return checkOf('AMBIGUOUS', field.value);
  }
  if (marks.cleaned.has(path) && field.status === 'VERIFIED') return { status: 'NEEDS_CHECK', value: field.value };
  return field;
}

function buildMappedFields(
  lines: Line[],
  currency: Field,
  amounts: Money,
  date: Field,
  checks: Check[],
  vendorInvoiceNumber: Field,
): Fields['fields'] {
  return {
    ...emptyInvoice().fields,
    vendorInvoiceNumber,
    issuedOn: checks.includes('FUTURE_ISSUE_DATE') ? checkOf('FUTURE_DATE', date.value) : date,
    servicePeriodMonth: lines.length === 1 ? lines[0].period : missing,
    quantity: singleLineField(lines, (l) => l.quantity),
    unitPriceOriginal: singleLineField(lines, (l) => l.unitPrice),
    currency,
    subtotal: amounts.subtotal,
    total: amounts.total,
    netAmount: netAmountOf(currency, amounts.subtotal, checks),
    taxTotal: amounts.tax,
  };
}

function mapCoreAmounts(
  parsed: Parsed,
  locale: InvoiceLocale,
  verifiedVnd: boolean,
  allowGrouped: boolean,
  review: (f: Field) => Field,
  downgrade: (path: string, field: Field) => Field,
  cleaned: ReadonlyMap<string, string>,
) {
  const { header } = parsed;
  const numIndex = numberIndexOf(parsed.sourceText);
  const read = (span: { text: string } | null, kind: Kind) =>
    review(spanToValue(span, kind, locale, parsed.sourceText, false, false, numIndex));
  let signConflict = false;
  const money = createMoneyReader(
    parsed.sourceText,
    locale,
    verifiedVnd,
    allowGrouped,
    review,
    () => {
      signConflict = true;
    },
    numIndex,
  );
  const amounts = {
    subtotal: money(header.subtotal, true),
    tax: money(header.taxTotal, true),
    total: money(header.total, true),
  };
  const lines = mapLines(parsed, read, money, downgrade, cleaned);
  const taxLines = mapTaxLines(header, locale, amounts.tax.value, read, money, downgrade);
  if (
    amounts.tax.status === 'VERIFIED' &&
    amounts.tax.value !== null &&
    shouldDowngradeTaxTotal(amounts.tax.value, taxLines, parsed.sourceText, header)
  ) {
    amounts.tax = checkOf('AMBIGUOUS', amounts.tax.value);
  }
  return { amounts, lines, taxLines, signConflict };
}

export function mapInvoice(
  input: Parsed,
  locale: InvoiceLocale,
  businessDate: BusinessDate,
  textSource: InvoiceTextSource = 'PDF_TEXT',
): MappedInvoice {
  const { field: rawCurrency, verifiedVnd } = resolveCurrency(input.header.currency, locale, input.sourceText);
  const allowGrouped =
    (rawCurrency.value === null || rawCurrency.value === 'VND') &&
    !hasDeclaredNonVndCurrency(input.sourceText, currencyCodes);
  const repairResult = repairInvoice(input, buildMoneyReader(input.sourceText, locale, verifiedVnd, allowGrouped));
  const { parsed, repaired, cleaned } = repairResult;
  const { header } = parsed;
  const review = (f: Field): Field =>
    textSource === 'OCR' && f.status === 'VERIFIED' ? { ...f, status: 'NEEDS_CHECK', reason: 'OCR' } : f;
  const downgrade = (path: string, field: Field): Field => downgradeField(path, field, repairResult);
  const currency = review(rawCurrency);
  const { amounts, lines, taxLines, signConflict } = mapCoreAmounts(
    parsed,
    locale,
    verifiedVnd,
    allowGrouped,
    review,
    downgrade,
    cleaned,
  );
  const date = review(resolveDate(header.issuedOn, locale, parsed.sourceText));
  const includesTax = totalLineIncludesTax(parsed.sourceText, header.total?.text);
  const checks = checksOf(lines, taxLines, amounts, date, businessDate, currency.value, includesTax);
  const repairs = [...repaired.entries()].map(([path, text]) => ({ path, text }));
  const vendorNo = review(verifyInvoiceNumber(header.vendorInvoiceNumber, locale, parsed.sourceText));
  const creditPaper = isPlainCreditPaper(parsed.sourceText, amounts, taxLines, lines);
  return {
    fields: buildMappedFields(lines, currency, amounts, date, checks, vendorNo),
    checks,
    lines,
    taxLines,
    textTruncated: parsed.textTruncated,
    ...(signConflict ? { signConflict: true as const } : {}),
    ...(creditPaper ? { creditPaper: true as const } : {}),
    ...(repairs.length > 0 ? { repairs } : {}),
  };
}
