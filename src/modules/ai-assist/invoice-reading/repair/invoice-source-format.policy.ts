import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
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

const FOREIGN_CURRENCY_MARKER = /[$€£]|(?<![\p{L}\p{N}])(?:USD|EUR|GBP|SGD|AUD|JPY)(?![\p{L}\p{N}])/u;
const ANY_CURRENCY_LINE = /[$€£₫đ]|(?<![\p{L}\p{N}])(?:VND|VNĐ|USD|EUR|GBP|SGD|AUD|JPY)(?![\p{L}\p{N}])/iu;
const VND_EXACT_TOKENS = new Set(['VND', 'VNĐ', '₫', 'Đ']);
const CURRENCY_TOKEN = /^(?:[$€£₫đ]|vnd|vnđ|usd|eur|gbp|sgd|aud|jpy)$/iu;
const MONEY_CORE_RE = /^\d+(?:[.,]\d+)*$/u;
const DOT_DEC2_COL = /^\d+(?:,\d{3})*\.\d{2}$/u;
const DOT_THOU_COL = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/u;
const COMMA_DEC2_COL = /^\d+(?:\.\d{3})*,\d{2}$/u;

function isVerifiedVndCurrency(parsed: InvoiceParsedV2): boolean {
  const raw = parsed.header.currency?.text.trim();
  if (!raw || !VND_EXACT_TOKENS.has(raw.toUpperCase())) return false;
  return fold(parsed.sourceText, true).includes(fold(raw, true));
}

function stripMoneyDecorators(token: string): string {
  const trimmed = token.replace(/^[,;:]+|[,;:]+$/gu, '');
  const paren = /^\((.+)\)$/u.exec(trimmed);
  const inner = (paren ? paren[1] : trimmed)
    .replace(/^[-−]/u, '')
    .replace(/^(?:[$€£₫đ]|vnđ|vnd|usd|eur|gbp|sgd|aud|jpy)\s*/iu, '')
    .replace(/\s*(?:[$€£₫đ]|vnđ|vnd|usd|eur|gbp|sgd|aud|jpy)$/iu, '')
    .trim();
  return inner.replace(/^[-−]/u, '').trim();
}

function trailingMoneyNumbersOf(line: string): string[] {
  const tokens = line.replace(/\|/gu, ' ').trim().split(/\s+/u).filter(Boolean);
  const nums: string[] = [];
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    if (CURRENCY_TOKEN.test(tokens[i])) continue;
    const core = stripMoneyDecorators(tokens[i]);
    if (!MONEY_CORE_RE.test(core)) break;
    nums.push(core);
  }
  return nums.length >= 2 || (nums.length === 1 && ANY_CURRENCY_LINE.test(line)) ? nums : [];
}

export function printsEnglishMoney(parsed: InvoiceParsedV2): boolean {
  if (!FOREIGN_CURRENCY_MARKER.test(parsed.sourceText) || isVerifiedVndCurrency(parsed)) return false;
  let dotDec2 = 0;
  let dotThousands = 0;
  let commaDec2 = 0;
  for (const line of parsed.sourceText.split(/\r?\n/u)) {
    for (const num of trailingMoneyNumbersOf(line)) {
      if (COMMA_DEC2_COL.test(num)) commaDec2 += 1;
      else if (DOT_DEC2_COL.test(num)) dotDec2 += 1;
      else if (DOT_THOU_COL.test(num)) dotThousands += 1;
    }
  }
  return dotDec2 >= 2 && dotDec2 > dotThousands && commaDec2 === 0;
}
