import type { InvoiceTextSource } from '../ai-service/ai-contract-v2.types';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { invoiceParsedV2Schema } from '../ai-service/ai-contract-v2.types';
import { z } from 'zod';
import { fold, stripMarks } from '../invocation/text-fold.policy';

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
type Field = z.output<typeof fieldSchema>;
const missing: Field = { status: 'NOT_FOUND', value: null };
const manualOf = (reason: FieldReason): Field => ({ status: 'MANUAL_ONLY', value: null, reason });
const checkOf = (reason: FieldReason, value: string | null = null): Field => ({ status: 'NEEDS_CHECK', value, reason });
const currencyCodes = new Set(Intl.supportedValuesOf('currency'));
const currencyCodePattern = [...currencyCodes].map((code) => fold(code, true)).join('|');
const currencySymbols = new Map([
  ['€', 'EUR'],
  ['$', 'USD'],
  ['£', 'GBP'],
  ['₫', 'VND'],
  ['Đ', 'VND'],
  ['VNĐ', 'VND'],
]);
const monthNames = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const monthByName = new Map(
  monthNames.flatMap((month, index) => [
    [month, String(index + 1)],
    [month.slice(0, 3), String(index + 1)],
  ]),
);
monthByName.set('sept', '9');

function strictDate(year: string, month: string, day: string): string | null {
  const value = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

function namedDateOf(value: string): string | null {
  const normalized = stripMarks(fold(value, true));
  const vietnamese = /^(?:ngay )?(\d{1,2}) thang (\d{1,2})(?: nam |, )(\d{4})$/u.exec(normalized);
  if (vietnamese) return strictDate(vietnamese[3], vietnamese[2], vietnamese[1]);
  const english = /^(?:(\d{1,2}) ([a-z]+) |([a-z]+) (\d{1,2}),? )(\d{4})$/u.exec(normalized);
  if (!english) return null;
  const month = monthByName.get(english[2] ?? english[3]);
  return month ? strictDate(english[5], month, english[1] ?? english[4]) : null;
}

function dateOf(value: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (iso) return strictDate(iso[1], iso[2], iso[3]);
  const local = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/u.exec(value);
  if (!local) return namedDateOf(value);
  const left = strictDate(local[3], local[1], local[2]);
  const right = strictDate(local[3], local[2], local[1]);
  return left && right && left !== right ? null : (left ?? right);
}

function numericRangeMonthOf(first: RegExpExecArray, last: RegExpExecArray): string | null {
  const starts = new Set<string>();
  for (const [day, month] of [
    [1, 2],
    [2, 1],
  ]) {
    const from = strictDate(first[3], first[month], first[day]);
    const through = strictDate(last[3], last[month], last[day]);
    if (from && through && from <= through) starts.add(from);
  }
  const [from] = starts;
  return starts.size === 1 && from.endsWith('-01') ? from.slice(0, 7) : null;
}

function rangeMonthOf(start: string, end: string): string | null {
  const numericDate = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/u;
  const first = numericDate.exec(start);
  const last = numericDate.exec(end);
  if (first && last) return numericRangeMonthOf(first, last);
  const through = dateOf(end);
  if (!through) return null;
  const from = dateOf(start) ?? namedDateOf(`${start}, ${through.slice(0, 4)}`);
  return from?.endsWith('-01') && from <= through ? from.slice(0, 7) : null;
}

const monthOnly = (year: string, month: string) => strictDate(year, month, '1')?.slice(0, 7) ?? null;

function periodOf(value: string): string | null {
  const endpoints = value.split(/\s*[–—]\s*|\s+-\s+/u);
  if (endpoints.length === 2) return rangeMonthOf(endpoints[0], endpoints[1]);
  const iso = /^(\d{4})-(\d{2})$/u.exec(value);
  if (iso) return monthOnly(iso[1], iso[2]);
  const normalized = stripMarks(fold(value, true));
  const local = /^(?:thang |t)?(\d{1,2})(?:\/| nam )(\d{4})$/u.exec(normalized);
  if (local) return monthOnly(local[2], local[1]);
  const named = /^([a-z]+) (\d{4})$/u.exec(normalized);
  const month = named ? monthByName.get(named[1]) : undefined;
  return month && named ? monthOnly(named[2], month) : null;
}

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

function vndDotNumberOf(value: string, allowNegative: boolean): string | null {
  const { unsigned, negative } = stripSign(value);
  if (negative && !allowNegative) return null;
  if (!/^\d{1,3}(?:\.\d{3})+$/u.test(unsigned)) return null;
  const decimal = new Prisma.Decimal(unsigned.replaceAll('.', ''));
  return (negative ? decimal.negated() : decimal).toFixed();
}

function currencyOf(value: string, sourceText: string): string | null {
  const upper = value.toUpperCase();
  const code = currencySymbols.get(upper) ?? upper;
  if (
    value === '$' &&
    (sourceText.match(/\b[A-Z]{3}\b/gu) ?? []).some((other) => other !== code && currencyCodes.has(other))
  ) {
    return null;
  }
  return currencyCodes.has(code) ? code : null;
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
      if (vndAmount && value.includes('.')) return vndDotNumberOf(value, allowNegative);
      return numberOf(value, locale, allowNegative);
    case 'currency':
      return currencyOf(value, sourceText);
    case 'period':
      return periodOf(value);
  }
};

function numberPattern(text: string): RegExp {
  const escaped = fold(text, true).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`(?<![\\w.,])${escaped}(?=(?:${currencyCodePattern})(?![\\p{L}\\p{N}_])|(?![\\w]|[.,]\\d))`, 'gu');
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
    [`-${unsigned}`, `\u2212${unsigned}`, `(${unsigned})`].some((form) => numberPattern(form).test(source));
  const verbatim = kind === 'number' ? numberPattern(text).test(source) : source.includes(fold(text, true));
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

function taxLabelOf(label: Field, rate: Field, locale: InvoiceLocale): Field {
  if (label.value === null || rate.value === null) return label;
  const suffix = /(?:\s+\(?|\()\s*(\d+(?:[.,]\d+)?)\s*%?\)?$/u.exec(label.value);
  if (!suffix || numberOf(suffix[1], locale, false) !== rate.value) return label;
  return { ...label, value: label.value.slice(0, suffix.index).trimEnd() };
}

const contentTokens = (text: string, sourceLine: string): string[] =>
  text
    .trim()
    .split(/\s+/u)
    .filter(
      (token) =>
        token &&
        !/^[\p{P}\p{S}]+$/u.test(token) &&
        (currencyOf(token, '') === null ||
          (/^[a-z]{3}$/u.test(token) &&
            !new RegExp(`(?<![\\p{L}\\p{N}_])${token.toUpperCase()}(?![\\p{L}\\p{N}_])`, 'u').test(sourceLine))),
    );

function firstLineMoney(
  line: Parsed['lines'][number],
  source: string,
  after: number,
  sourceLine: string,
): number | undefined {
  const matches = (span: { text: string } | null) =>
    span?.text.trim()
      ? [...source.matchAll(numberPattern(span.text.trim()))].filter((match) => match.index >= after)
      : [];
  const amounts = matches(line.amount);
  const prices = matches(line.unitPrice);
  for (const amount of [...amounts].reverse()) {
    const price = prices.filter((match) => match.index + match[0].length <= amount.index).at(-1);
    if (price && contentTokens(source.slice(price.index + price[0].length, amount.index), sourceLine).length === 0)
      return price.index;
  }
  // shortcut: one money column cannot disambiguate numeric names; upgrade with reliable column coordinates.
  return amounts[0]?.index ?? prices[0]?.index;
}

const INVOICE_UNIT_PHRASES = [
  'người dùng',
  'tháng',
  'năm',
  'gói',
  'bộ',
  'cái',
  'tài khoản',
  'giấy phép',
  'user',
  'users',
  'seat',
  'seats',
  'license',
  'licenses',
  'month',
  'months',
  'year',
  'years',
  'hr',
  'hrs',
].map((phrase) => stripMarks(fold(phrase, true)).split(' '));

function truncatedDescription(line: Parsed['lines'][number], sourceText: string, period: Field): boolean {
  if (!line.description) return false;
  const description = fold(line.description.text.trim(), true);
  if (!description) return false;
  return sourceText.split(/\r?\n/u).some((sourceLine) => {
    const source = fold(sourceLine, true);
    const start = source.indexOf(description);
    if (start < 0) return false;
    const end = start + description.length;
    const firstMoney = firstLineMoney(line, source, end, sourceLine);
    if (firstMoney === undefined) return false;
    if (/[\p{L}\p{N}_]/u.test(source[start - 1] ?? '') || /[\p{L}\p{N}_]/u.test(source[end] ?? '')) return true;
    const gap = source.slice(end, firstMoney);
    const tokens = contentTokens(gap, sourceLine);
    const quantity = line.quantity ? tokens.indexOf(fold(line.quantity.text.trim(), true)) : -1;
    const periodText = period.status === 'VERIFIED' && line.period ? fold(line.period.text.trim(), true) : '';
    const isPeriod = (remaining: string[]) => remaining.join(' ') === periodText && gap.includes(periodText);
    if (quantity >= 0) {
      const multiplication = quantity === tokens.length - 2 && tokens.at(-1) === 'x';
      tokens.splice(quantity, multiplication ? 2 : 1);
    }
    if (tokens.length > 0) {
      if (isPeriod(tokens)) return false;
      if (
        quantity >= 0 &&
        INVOICE_UNIT_PHRASES.some((phrase) =>
          [quantity - phrase.length, quantity].some(
            (start) =>
              start >= 0 &&
              phrase.every((word, offset) => stripMarks(tokens[start + offset] ?? '') === word) &&
              isPeriod([...tokens.slice(0, start), ...tokens.slice(start + phrase.length)]),
          ),
        )
      )
        return false;
    }
    return tokens.length > 0;
  });
}

function applyLineEvidence(lines: Line[], parsed: Parsed): void {
  const { header } = parsed;
  const rawTaxLines = 'taxLines' in header ? header.taxLines : [];
  const moneySpans = [
    header.subtotal,
    header.taxTotal,
    header.total,
    ...rawTaxLines.map((line) => line.amount),
    ...parsed.lines.flatMap((line) => [line.unitPrice, line.amount]),
  ];
  for (const [index, line] of lines.entries()) {
    if (line.description.value !== null && truncatedDescription(parsed.lines[index], parsed.sourceText, line.period)) {
      line.description = checkOf('AMBIGUOUS', line.description.value);
    }
    const text = parsed.lines[index].unitPrice?.text.trim();
    if (line.unitPrice.status !== 'VERIFIED' || !text || text !== parsed.lines[index].amount?.text.trim()) continue;
    const printed = [...fold(parsed.sourceText, true).matchAll(numberPattern(text))].length;
    const others = moneySpans.filter((span) => span?.text.trim() === text).length - 1;
    if (printed <= others) line.unitPrice = checkOf('AMBIGUOUS', line.unitPrice.value);
  }
}

function removeAggregateTaxLine(taxLines: TaxLine[], taxTotal: string | null): void {
  if (taxLines.length >= 3) {
    const sum = taxSumOf(taxLines);
    const aggregate =
      sum === null
        ? -1
        : taxLines.findIndex((line) => {
            const amount = new Prisma.Decimal(line.amount.value!);
            return (
              amount.greaterThan(0) && (taxTotal === null || amount.equals(taxTotal)) && amount.times(2).equals(sum)
            );
          });
    if (aggregate >= 0) taxLines.splice(aggregate, 1);
  }
}

export function mapInvoice(
  parsed: Parsed,
  locale: InvoiceLocale,
  businessDate: BusinessDate,
  textSource: InvoiceTextSource = 'PDF_TEXT',
): Fields {
  const review = (field: Field): Field =>
    textSource === 'OCR' && field.status === 'VERIFIED' ? { ...field, status: 'NEEDS_CHECK', reason: 'OCR' } : field;
  const read = (span: { text: string } | null, kind: Kind) =>
    review(spanToValue(span, kind, locale, parsed.sourceText));
  const { header } = parsed;
  const currency = read(header.currency, 'currency');
  const money = (span: { text: string } | null, allowNegative = false) =>
    review(spanToValue(span, 'number', locale, parsed.sourceText, currency.value === 'VND', allowNegative));
  const amounts = {
    subtotal: money(header.subtotal, true),
    tax: money(header.taxTotal, false),
    total: money(header.total, true),
  };
  const rawTaxLines = 'taxLines' in header ? header.taxLines : [];
  const lines = parsed.lines.map((line) => ({
    description: read(line.description, 'text'),
    quantity: read(line.quantity, 'number'),
    unitPrice: money(line.unitPrice, true),
    amount: money(line.amount, true),
    period: read(line.period, 'period'),
  }));
  applyLineEvidence(lines, parsed);
  const taxLines = rawTaxLines.map((t) => ({
    label: read(t.label, 'text'),
    rate: read(t.rate, 'number'),
    amount: money(t.amount, false),
  }));
  removeAggregateTaxLine(taxLines, amounts.tax.value);
  for (const line of taxLines) line.label = taxLabelOf(line.label, line.rate, locale);
  const date = read(header.issuedOn, 'date');
  const checks = checksOf(lines, taxLines, amounts, date, businessDate, currency.value);
  return {
    fields: {
      ...emptyInvoice().fields,
      vendorInvoiceNumber: read(header.vendorInvoiceNumber, 'text'),
      issuedOn: checks.includes('FUTURE_ISSUE_DATE') ? checkOf('FUTURE_DATE', date.value) : date,
      servicePeriodMonth: lines.length === 1 ? lines[0].period : missing,
      quantity: singleLineField(lines, (line) => line.quantity),
      unitPriceOriginal: singleLineField(lines, (line) => line.unitPrice),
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
  };
}
