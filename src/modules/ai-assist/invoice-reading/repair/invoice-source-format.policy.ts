import { Prisma } from '../../../../generated/prisma/client';
import { fold, stripMarks } from '../../invocation/text-fold.policy';

const VI_INVOICE = /(?<![\p{L}\p{N}])(?:hoa don(?![\p{L}\p{N}])|ngay\s+(?:(?:lap|xuat|ky)(?![\p{L}\p{N}])|\d))/u;
const MULTI_DOT = /(?<![\d.,])[1-9]\d{0,2}(?:\.\d{3}){2,}(?![\d.])/u;
const MULTI_COMMA = /(?<![\d.,])[1-9]\d{0,2}(?:,\d{3}){2,}(?![\d,])/u;
const DEC2_DOT = /(?<![\d.,])\d+(?:,\d{3})*\.\d{2}(?![\d.,])/u;
const DEC2_COMMA = /(?<![\d.,])\d+(?:\.\d{3})*,\d{2}(?![\d.,])/u;
const SINGLE_SYMBOL_CODES: ReadonlyArray<[string, string]> = [
  ['$', 'USD'],
  ['€', 'EUR'],
  ['£', 'GBP'],
  ['₫', 'VND'],
];

export function isVietnameseInvoice(sourceText: string): boolean {
  return VI_INVOICE.test(stripMarks(fold(sourceText, true)));
}

export function groupSeparatorOf(sourceText: string): '.' | ',' | null {
  const dot = MULTI_DOT.test(sourceText);
  const comma = MULTI_COMMA.test(sourceText);
  if (dot && !comma && !DEC2_DOT.test(sourceText)) return '.';
  if (comma && !dot && !DEC2_COMMA.test(sourceText)) return ',';
  return null;
}

export function inferredCurrencyOf(
  text: string,
  sourceText: string,
  currencyCodes: ReadonlySet<string>,
): string | null {
  const code = text.trim().toUpperCase();
  const present = SINGLE_SYMBOL_CODES.filter(([symbol]) => sourceText.includes(symbol));
  if (present.length !== 1 || present[0][1] !== code) return null;
  const hasOtherCode = (sourceText.match(/\b[A-Z]{3}\b/gu) ?? []).some(
    (other) => other !== code && currencyCodes.has(other),
  );
  return hasOtherCode ? null : code;
}

export function groupedNumberOf(value: string, sep: '.' | ',', allowNegative: boolean): string | null {
  const trimmed = value.trim();
  const negative =
    (trimmed.startsWith('(') && trimmed.endsWith(')')) || trimmed.startsWith('-') || trimmed.startsWith('−');
  if (negative && !allowNegative) return null;
  const unsigned = trimmed.startsWith('(') ? trimmed.slice(1, -1).trim() : negative ? trimmed.slice(1).trim() : trimmed;
  const pattern = sep === '.' ? /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/u : /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/u;
  if (!pattern.test(unsigned)) return null;
  const canonical = sep === '.' ? unsigned.replaceAll('.', '').replace(',', '.') : unsigned.replaceAll(',', '');
  const decimal = new Prisma.Decimal(canonical);
  return (negative ? decimal.negated() : decimal).toFixed();
}
