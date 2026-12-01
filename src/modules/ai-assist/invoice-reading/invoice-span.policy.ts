import type { InvoiceTextSource } from '../ai-service/ai-contract-v2.types';
import type { BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { invoiceParsedV2Schema } from '../ai-service/ai-contract-v2.types';
import { z } from 'zod';
import { fold, stripMarks } from '../invocation/text-fold.policy';

type Parsed = z.output<typeof invoiceParsedV2Schema>;
type Kind = 'text' | 'date' | 'number' | 'currency' | 'period';
export type InvoiceLocale = 'vi' | 'en';

export const fieldSchema = z.strictObject({
  status: z.enum(['VERIFIED', 'NEEDS_CHECK', 'NOT_FOUND', 'MANUAL_ONLY']),
  value: z.string().nullable(),
});
type Field = z.output<typeof fieldSchema>;
const missing: Field = { status: 'NOT_FOUND', value: null };
const manual: Field = { status: 'MANUAL_ONLY', value: null };
const needsCheck: Field = { status: 'NEEDS_CHECK', value: null };
const currencyCodes = new Set(Intl.supportedValuesOf('currency'));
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

function numberOf(value: string, locale: InvoiceLocale): string | null {
  const compact = value.replace(/[\u00a0\u202f]/gu, ' ');
  const match = /^(\d{1,3})([., ])(\d{3})$/u.exec(compact);
  if (match && match[2] !== ' ') return null;
  const english = /^(?:\d+|\d{1,3}(?:[, ]\d{3})+)(?:\.\d+)?$/u;
  const vietnamese = /^(?:\d+|\d{1,3}(?:[. ]\d{3})+)(?:,\d+)?$/u;
  const grammar = locale === 'vi' ? vietnamese : english;
  if (!grammar.test(compact)) return null;
  const canonical = locale === 'vi' ? compact.replace(/[. ]/gu, '').replace(',', '.') : compact.replace(/[, ]/gu, '');
  return new Prisma.Decimal(canonical).toFixed();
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
): string | null => {
  switch (kind) {
    case 'text':
      return value;
    case 'date':
      return dateOf(value);
    case 'number':
      if (vndAmount && value.includes('.')) {
        return /^\d{1,3}(?:\.\d{3})+$/u.test(value) ? new Prisma.Decimal(value.replaceAll('.', '')).toFixed() : null;
      }
      return numberOf(value, locale);
    case 'currency':
      return currencyOf(value, sourceText);
    case 'period':
      return periodOf(value);
  }
};

export function spanToValue(
  span: { text: string } | null,
  kind: Kind,
  locale: InvoiceLocale,
  sourceText: string,
  vndAmount = false,
): Field {
  if (!span) return missing;
  const text = span.text.trim();
  if (text === '' || !fold(sourceText, true).includes(fold(text, true))) return needsCheck;
  const value = parse(text, kind, locale, sourceText, vndAmount);
  return value === null ? needsCheck : { status: 'VERIFIED', value };
}

const checkSchema = z.enum(['LINE_AMOUNT_MISMATCH', 'SUBTOTAL_MISMATCH', 'TOTAL_MISMATCH', 'FUTURE_ISSUE_DATE']);
const lineSchema = z.strictObject({
  description: fieldSchema,
  quantity: fieldSchema,
  unitPrice: fieldSchema,
  amount: fieldSchema,
  period: fieldSchema,
  subscriptionLineId: z.uuid().optional(),
});
export const invoiceFieldsSchema = z.strictObject({
  fields: z.strictObject({
    vendorInvoiceNumber: fieldSchema,
    issuedOn: fieldSchema,
    servicePeriodMonth: fieldSchema,
    quantity: fieldSchema,
    unitPriceOriginal: fieldSchema,
    currency: fieldSchema,
    netAmount: fieldSchema,
    deductibleTax: fieldSchema,
    nonDeductibleTax: fieldSchema,
    paymentSource: fieldSchema,
  }),
  lines: z.array(lineSchema).max(10),
  checks: z.array(checkSchema).max(4),
  textTruncated: z.boolean(),
});
type Line = z.output<typeof lineSchema>;
type Fields = z.output<typeof invoiceFieldsSchema>;
type Check = z.output<typeof checkSchema>;
type Money = { subtotal: Field; tax: Field; total: Field };

function lineMismatch(line: Line): boolean {
  const { quantity, unitPrice, amount } = line;
  return (
    quantity.value !== null &&
    unitPrice.value !== null &&
    amount.value !== null &&
    !new Prisma.Decimal(quantity.value).times(unitPrice.value).equals(amount.value)
  );
}

function checksOf(lines: Line[], { subtotal, tax, total }: Money, issuedOn: Field, today: string): Check[] {
  const result: Check[] = [];
  if (lines.some(lineMismatch)) result.push('LINE_AMOUNT_MISMATCH');
  const amounts = lines.flatMap((line) => (line.amount.value === null ? [] : [line.amount.value]));
  if (subtotal.value !== null && amounts.length > 0 && amounts.length === lines.length) {
    if (!amounts.reduce((sum, value) => sum.plus(value), new Prisma.Decimal(0)).equals(subtotal.value)) {
      result.push('SUBTOTAL_MISMATCH');
    }
  }
  if (subtotal.value !== null && tax.value !== null && total.value !== null) {
    if (!new Prisma.Decimal(subtotal.value).plus(tax.value).equals(total.value)) result.push('TOTAL_MISMATCH');
  }
  if (issuedOn.value !== null && issuedOn.value > today) result.push('FUTURE_ISSUE_DATE');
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
      deductibleTax: manual,
      nonDeductibleTax: manual,
      paymentSource: manual,
    },
    lines: [],
    checks: [],
    textTruncated: false,
  };
}

function netAmountOf(currency: Field, subtotal: Field, checks: Check[]): Field {
  if (currency.value === null) return currency;
  if (currency.value !== 'VND') return manual;
  if (checks.includes('SUBTOTAL_MISMATCH') || checks.includes('LINE_AMOUNT_MISMATCH')) return needsCheck;
  return subtotal;
}

export function mapInvoice(
  parsed: Parsed,
  locale: InvoiceLocale,
  businessDate: BusinessDate,
  textSource: InvoiceTextSource = 'PDF_TEXT',
): Fields {
  const review = (field: Field): Field =>
    textSource === 'OCR' && field.status === 'VERIFIED' ? { ...field, status: 'NEEDS_CHECK' } : field;
  const read = (span: { text: string } | null, kind: Kind) =>
    review(spanToValue(span, kind, locale, parsed.sourceText));
  const { header } = parsed;
  const currency = read(header.currency, 'currency');
  const money = (span: { text: string } | null) =>
    review(spanToValue(span, 'number', locale, parsed.sourceText, currency.value === 'VND'));
  const amounts = {
    subtotal: money(header.subtotal),
    tax: money(header.taxTotal),
    total: money(header.total),
  };
  const lines = parsed.lines.map((line) => ({
    description: read(line.description, 'text'),
    quantity: read(line.quantity, 'number'),
    unitPrice: money(line.unitPrice),
    amount: money(line.amount),
    period: read(line.period, 'period'),
  }));
  const single = lines.length === 1 ? lines[0] : null;
  const date = read(header.issuedOn, 'date');
  const checks = checksOf(lines, amounts, date, businessDate);
  return {
    fields: {
      ...emptyInvoice().fields,
      vendorInvoiceNumber: read(header.vendorInvoiceNumber, 'text'),
      issuedOn: checks.includes('FUTURE_ISSUE_DATE') ? needsCheck : date,
      servicePeriodMonth: single?.period ?? missing,
      quantity: single?.quantity ?? (lines.length > 1 ? manual : missing),
      unitPriceOriginal: single?.unitPrice ?? (lines.length > 1 ? manual : missing),
      currency,
      netAmount: netAmountOf(currency, amounts.subtotal, checks),
    },
    checks,
    lines,
    textTruncated: parsed.textTruncated,
  };
}
