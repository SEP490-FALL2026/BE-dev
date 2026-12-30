import type { InvoiceTextSource } from '../ai-service/ai-contract-v2.types';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { invoiceParsedV2Schema } from '../ai-service/ai-contract-v2.types';
import { z } from 'zod';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import {
  hasMergedDescriptionColumns,
  truncatedDescription,
  verifyVendorInvoiceNumberText,
} from './invoice-description-evidence.policy';
import {
  applyMoneyRoleEvidence,
  hasNegativeOccurrence,
  numberPattern,
  removeAggregateTaxLine,
} from './invoice-money-role.policy';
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
  periodOf,
  repairInvoice,
  shouldDowngradeTaxTotal,
} from './repair/invoice-repair.policy';

type Parsed = z.output<typeof invoiceParsedV2Schema>;
type Kind = 'text' | 'date' | 'number' | 'currency' | 'period';
export type InvoiceLocale = 'vi' | 'en';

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

function stripSign(raw: string): { unsigned: string; negative: boolean } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    return { unsigned: trimmed.slice(1, -1).trim(), negative: true };
  }
  if (trimmed.startsWith('-') || trimmed.startsWith('−')) {
    return { unsigned: trimmed.slice(1).trim(), negative: true };
  }
  return { unsigned: trimmed, negative: false };
}

function numberOf(value: string, locale: InvoiceLocale, allowNegative: boolean): string | null {
  const { unsigned, negative } = stripSign(value);
  if (negative && !allowNegative) return null;
  const compact = unsigned.replace(/[\u00a0\u202f]/gu, ' ');
  const match = /^(\d{1,3})([., ])(\d{3})$/u.exec(compact);
  if (match && match[2] !== ' ') return null;
  const english = /^(?:\d+|\d{1,3}(?:[, ]\d{3})+)(?:\.\d+)?$/u;
  const vietnamese = /^(?:\d+|\d{1,3}(?:[. ]\d{3})+)(?:,\d+)?$/u;
  const grammar = locale === 'vi' ? vietnamese : english;
  if (!grammar.test(compact)) return null;
  const canonical = locale === 'vi' ? compact.replace(/[. ]/gu, '').replace(',', '.') : compact.replace(/[, ]/gu, '');
  const decimal = new Prisma.Decimal(canonical);
  return (negative ? decimal.negated() : decimal).toFixed();
}

function vndGroupedNumberOf(value: string, sep: '.' | ',', allowNegative: boolean): string | null {
  const { unsigned, negative } = stripSign(value);
  if (negative && !allowNegative) return null;
  const pattern = sep === '.' ? /^\d{1,3}(?:\.\d{3})+$/u : /^\d{1,3}(?:,\d{3})+$/u;
  if (!pattern.test(unsigned)) return null;
  const decimal = new Prisma.Decimal(unsigned.replaceAll(sep, ''));
  return (negative ? decimal.negated() : decimal).toFixed();
}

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

function isVerbatimSpan(kind: Kind, text: string, source: string): boolean {
  if (kind === 'number') return numberPattern(text).test(source);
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
): Field {
  if (!span) return missing;
  const text = span.text.trim();
  const source = fold(sourceText, true);
  const { unsigned, negative } = stripSign(text);
  const equivalentNegative =
    kind === 'number' &&
    allowNegative &&
    negative &&
    ['', ...currencySymbols.keys()].some((symbol) =>
      [
        `-${symbol}${unsigned}`,
        `\u2212${symbol}${unsigned}`,
        `(${symbol}${unsigned})`,
        ...(symbol ? [`(${unsigned}${symbol})`, `(${unsigned} ${symbol})`] : []),
      ].some((form) => numberPattern(form).test(source)),
    );
  const verbatim = isVerbatimSpan(kind, text, source);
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
const lineSchema = z.strictObject({
  description: fieldSchema,
  quantity: fieldSchema,
  unitPrice: fieldSchema,
  amount: fieldSchema,
  period: fieldSchema,
  subscriptionLineId: z.uuid().optional(),
});
const taxLineSchema = z.strictObject({
  label: fieldSchema,
  rate: fieldSchema,
  amount: fieldSchema,
});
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
  repairs?: Array<{ path: string; text: string | null }>;
};
type Check = z.output<typeof checkSchema>;
type Money = { subtotal: Field; tax: Field; total: Field };

function minorStepOf(currency: string | null): Prisma.Decimal {
  if (!currency) return new Prisma.Decimal('0.01');
  try {
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
    return new Prisma.Decimal(10).pow(-(digits ?? 2));
  } catch {
    return new Prisma.Decimal('0.01');
  }
}

function taxSumOf(taxLines: TaxLine[]): Prisma.Decimal | null {
  if (taxLines.length === 0 || taxLines.some((t) => t.amount.value === null)) return null;
  return taxLines.reduce((sum, t) => sum.plus(t.amount.value!), new Prisma.Decimal(0));
}

function taxChecksOf(
  taxLines: TaxLine[],
  subtotal: Field,
  taxTotal: Field,
  lineCount: number,
  currency: string | null,
): Check[] {
  const result: Check[] = [];
  const sum = taxSumOf(taxLines);
  if (sum !== null && taxTotal.value !== null && !sum.equals(taxTotal.value)) {
    result.push('TAX_TOTAL_MISMATCH');
  }
  if (taxLines.length === 1 && subtotal.value !== null) {
    const [only] = taxLines;
    if (only.rate.value !== null && only.amount.value !== null) {
      const expected = new Prisma.Decimal(subtotal.value).times(only.rate.value).div(100);
      const tolerance = minorStepOf(currency).times(Math.max(1, lineCount));
      if (expected.minus(only.amount.value).abs().greaterThan(tolerance)) {
        result.push('TAX_RATE_MISMATCH');
      }
    }
  }
  return result;
}

function lineMismatch(line: Line): boolean {
  const { quantity, unitPrice, amount } = line;
  return (
    quantity.value !== null &&
    unitPrice.value !== null &&
    amount.value !== null &&
    !new Prisma.Decimal(quantity.value).times(unitPrice.value).equals(amount.value)
  );
}

function subtotalMismatch(lines: Line[], subtotal: Field): boolean {
  if (subtotal.value === null || lines.length === 0) return false;
  const amounts = lines.flatMap((line) => (line.amount.value === null ? [] : [line.amount.value]));
  if (amounts.length !== lines.length) return false;
  return !amounts.reduce((sum, value) => sum.plus(value), new Prisma.Decimal(0)).equals(subtotal.value);
}

function totalMismatch(subtotal: Field, tax: Field, taxLines: TaxLine[], total: Field): boolean {
  const effectiveTax = tax.value ?? taxSumOf(taxLines)?.toFixed() ?? null;
  if (subtotal.value === null || effectiveTax === null || total.value === null) return false;
  return !new Prisma.Decimal(subtotal.value).plus(effectiveTax).equals(total.value);
}

function checksOf(
  lines: Line[],
  taxLines: TaxLine[],
  { subtotal, tax, total }: Money,
  issuedOn: Field,
  today: string,
  currency: string | null,
): Check[] {
  const result: Check[] = [];
  if (lines.some(lineMismatch)) result.push('LINE_AMOUNT_MISMATCH');
  if (subtotalMismatch(lines, subtotal)) result.push('SUBTOTAL_MISMATCH');
  if (totalMismatch(subtotal, tax, taxLines, total)) result.push('TOTAL_MISMATCH');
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

function mapLines(
  parsed: Parsed,
  read: (span: { text: string } | null, kind: Kind) => Field,
  money: (span: { text: string } | null, allowNegative?: boolean) => Field,
  downgrade: (path: string, field: Field) => Field,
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
  const lines = parsed.lines.map((l) => ({
    description: read(l.description, 'text'),
    quantity: read(l.quantity, 'number'),
    unitPrice: money(l.unitPrice, true),
    amount: money(l.amount, true),
    period: read(l.period, 'period'),
  }));
  for (const [i, line] of lines.entries()) {
    applySingleLineEvidence(line, parsed.lines[i], parsed.sourceText, moneySpans);
    line.description = downgrade(`lines.${i}.description`, line.description);
    line.quantity = downgrade(`lines.${i}.quantity`, line.quantity);
    line.unitPrice = downgrade(`lines.${i}.unitPrice`, line.unitPrice);
    line.amount = downgrade(`lines.${i}.amount`, line.amount);
    line.period = downgrade(`lines.${i}.period`, line.period);
    if (!lineMismatch(line)) continue;
    line.quantity = downgradeLineMismatch(line.quantity);
    line.unitPrice = downgradeLineMismatch(line.unitPrice);
    line.amount = downgradeLineMismatch(line.amount);
  }
  return lines;
}

function verifyInvoiceNumber(span: { text: string } | null, locale: InvoiceLocale, sourceText: string): Field {
  const raw = spanToValue(span, 'text', locale, sourceText);
  if (raw.status !== 'VERIFIED' || raw.value === null) return raw;
  const v = verifyVendorInvoiceNumberText(raw.value);
  return v === null ? checkOf('AMBIGUOUS') : { status: 'VERIFIED', value: v };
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

function createMoneyReader(
  sourceText: string,
  locale: InvoiceLocale,
  verifiedVnd: boolean,
  allowGrouped: boolean,
  review: (f: Field) => Field,
  onSignConflict: () => void,
) {
  const groupSep = allowGrouped ? groupSeparatorOf(sourceText) : null;
  return (span: { text: string } | null, allowNegative = false): Field => {
    const raw = spanToValue(span, 'number', locale, sourceText, verifiedVnd, allowNegative);
    const grouped =
      span && raw.value === null && raw.reason === 'AMBIGUOUS' && groupSep !== null
        ? groupedNumberOf(span.text, groupSep, allowNegative)
        : null;
    const f = grouped !== null ? checkOf('AMBIGUOUS', grouped) : raw;
    if (
      span &&
      f.value !== null &&
      new Prisma.Decimal(f.value).greaterThan(0) &&
      hasNegativeOccurrence(span.text, sourceText)
    ) {
      onSignConflict();
      return checkOf('AMBIGUOUS');
    }
    return review(f);
  };
}

export function mapInvoice(
  input: Parsed,
  locale: InvoiceLocale,
  businessDate: BusinessDate,
  textSource: InvoiceTextSource = 'PDF_TEXT',
): MappedInvoice {
  const { parsed, repaired, doubted } = repairInvoice(input);
  const review = (f: Field): Field =>
    textSource === 'OCR' && f.status === 'VERIFIED' ? { ...f, status: 'NEEDS_CHECK', reason: 'OCR' } : f;
  const downgrade = (path: string, field: Field): Field =>
    (repaired.has(path) || doubted.has(path)) && field.value !== null ? checkOf('AMBIGUOUS', field.value) : field;
  const read = (span: { text: string } | null, kind: Kind) =>
    review(spanToValue(span, kind, locale, parsed.sourceText));
  const { header } = parsed;
  const { field: rawCurrency, verifiedVnd } = resolveCurrency(header.currency, locale, parsed.sourceText);
  const currency = review(rawCurrency);
  let signConflict = false;
  const allowGrouped =
    (currency.value === null || currency.value === 'VND') &&
    !hasDeclaredNonVndCurrency(parsed.sourceText, currencyCodes);
  const money = createMoneyReader(parsed.sourceText, locale, verifiedVnd, allowGrouped, review, () => {
    signConflict = true;
  });
  const amounts = {
    subtotal: money(header.subtotal, true),
    tax: money(header.taxTotal, true),
    total: money(header.total, true),
  };
  const lines = mapLines(parsed, read, money, downgrade);
  const taxLines = mapTaxLines(header, locale, amounts.tax.value, read, money, downgrade);
  if (amounts.tax.status === 'VERIFIED' && amounts.tax.value !== null) {
    if (shouldDowngradeTaxTotal(amounts.tax.value, taxLines, parsed.sourceText, header)) {
      amounts.tax = checkOf('AMBIGUOUS', amounts.tax.value);
    }
  }
  const date = review(resolveDate(header.issuedOn, locale, parsed.sourceText));
  const checks = checksOf(lines, taxLines, amounts, date, businessDate, currency.value);
  const repairs = [...repaired.entries()].map(([path, text]) => ({ path, text }));
  return {
    fields: {
      ...emptyInvoice().fields,
      vendorInvoiceNumber: review(verifyInvoiceNumber(header.vendorInvoiceNumber, locale, parsed.sourceText)),
      issuedOn: checks.includes('FUTURE_ISSUE_DATE') ? checkOf('FUTURE_DATE', date.value) : date,
      servicePeriodMonth: lines.length === 1 ? lines[0].period : missing,
      quantity: singleLineField(lines, (l) => l.quantity),
      unitPriceOriginal: singleLineField(lines, (l) => l.unitPrice),
      currency,
      subtotal: amounts.subtotal,
      total: amounts.total,
      netAmount: netAmountOf(currency, amounts.subtotal, checks),
      taxTotal: amounts.tax,
    },
    checks,
    lines,
    taxLines,
    textTruncated: parsed.textTruncated,
    ...(signConflict ? { signConflict: true as const } : {}),
    ...(repairs.length > 0 ? { repairs } : {}),
  };
}
