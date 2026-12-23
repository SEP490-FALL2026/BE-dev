import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { Prisma } from '../../../../generated/prisma/client';
import { fold, stripMarks } from '../../invocation/text-fold.policy';

const VI_INVOICE = /(?<![\p{L}\p{N}])(?:hoa don(?![\p{L}\p{N}])|ngay\s+(?:(?:lap|xuat|ky)(?![\p{L}\p{N}])|\d))/u;
const ID_LINE =
  /(?<![\p{L}\p{N}])(?:tai khoan|so tk|stk|account|iban|mst|ma so thue|tax code|dien thoai|hotline|phone|tel|fax)(?![\p{L}\p{N}])/u;
const CURRENCY_DECLARATION_LINE =
  /(?<![\p{L}\p{N}])(?:currency|đơn\s+vị\s+tiền(?:\s+tệ)?|don\s+vi\s+tien(?:\s+te)?|đồng\s+tiền(?:\s+thanh\s+toán)?|dong\s+tien(?:\s+thanh\s+toan)?|loại\s+tiền|loai\s+tien|tiền\s+tệ|tien\s+te)(?![\p{L}\p{N}])/iu;
const MULTI_DOT = /(?<![\p{L}\p{N}.,])[1-9]\d{0,2}(?:\.\d{3}){2,}(?![\p{L}\p{N}]|\.\d)/u;
const MULTI_COMMA = /(?<![\p{L}\p{N}.,])[1-9]\d{0,2}(?:,\d{3}){2,}(?![\p{L}\p{N}]|,\d)/u;
const DEC2_DOT = /(?<![\p{L}\p{N}.,])\d+(?:,\d{3})*\.\d{2}(?![\p{L}\p{N}]|[.,]\d)/u;
const DEC2_COMMA = /(?<![\p{L}\p{N}.,])\d+(?:\.\d{3})*,\d{2}(?![\p{L}\p{N}]|[.,]\d)/u;
const USD_DOLLAR = /(?<!\p{L})(?:US)?\$/u;
const FOREIGN_DOLLAR = /(?<!\p{L})(?!US\$)\p{L}+\$/iu;
const SINGLE_SYMBOL_CODES: ReadonlyArray<[string, string]> = [
  ['$', 'USD'],
  ['€', 'EUR'],
  ['£', 'GBP'],
  ['₫', 'VND'],
];

export function isVietnameseInvoice(sourceText: string): boolean {
  return VI_INVOICE.test(stripMarks(fold(sourceText, true)));
}

export const currencyCodes = new Set(Intl.supportedValuesOf('currency'));
const ISO_CURRENCY_ALT = [...currencyCodes].join('|');
const GLUED_CURRENCY_PREFIX = new RegExp(`(?<![\\p{L}\\p{N}])(?:${ISO_CURRENCY_ALT}|[vV][nN][dđĐ]|[đĐ])(?=\\d)`, 'gu');
const GLUED_CURRENCY_SUFFIX = new RegExp(`(?<=\\d)(?:${ISO_CURRENCY_ALT}|[vV][nN][dđĐ]|[đĐ])(?![\\p{L}\\p{N}])`, 'gu');
export const currencySymbols = new Map([
  ['€', 'EUR'],
  ['$', 'USD'],
  ['£', 'GBP'],
  ['₫', 'VND'],
  ['Đ', 'VND'],
  ['VNĐ', 'VND'],
]);

export function currencyOf(value: string, sourceText: string): string | null {
  const upper = value.toUpperCase();
  const code = currencySymbols.get(upper) ?? upper;
  if (
    value === '$' &&
    (!isUsdDollarSource(sourceText) ||
      (sourceText.match(/\b[A-Z]{3}\b/gu) ?? []).some((other) => other !== code && currencyCodes.has(other)))
  ) {
    return null;
  }
  return currencyCodes.has(code) ? code : null;
}

export function isUsdDollarSource(sourceText: string): boolean {
  return USD_DOLLAR.test(sourceText) && !FOREIGN_DOLLAR.test(sourceText);
}

export function hasDeclaredNonVndCurrency(sourceText: string, currencyCodes: ReadonlySet<string>): boolean {
  const codes = new Set<string>();
  for (const line of sourceText.split(/\r?\n/u)) {
    const cleaned = line.normalize('NFC').replace(/\p{Cf}/gu, ' ');
    const match = CURRENCY_DECLARATION_LINE.exec(cleaned);
    if (!match) continue;
    const after = cleaned.slice(match.index + match[0].length).replace(/VNĐ/gu, 'VND');
    for (const token of after.match(/\b[A-Z]{3}\b/gu) ?? []) {
      if (currencyCodes.has(token)) {
        codes.add(token);
        break;
      }
    }
  }
  return codes.size === 1 && !codes.has('VND');
}

export function groupSeparatorOf(sourceText: string): '.' | ',' | null {
  const filtered = sourceText
    .split(/\r?\n/u)
    .filter((line) => !ID_LINE.test(stripMarks(fold(line, true))))
    .join('\n')
    .replace(GLUED_CURRENCY_PREFIX, ' ')
    .replace(GLUED_CURRENCY_SUFFIX, ' ');
  const dot = MULTI_DOT.test(filtered);
  const comma = MULTI_COMMA.test(filtered);
  if (dot && !comma && !DEC2_DOT.test(filtered)) return '.';
  if (comma && !dot && !DEC2_COMMA.test(filtered)) return ',';
  return null;
}

export function inferredCurrencyOf(
  text: string,
  sourceText: string,
  currencyCodes: ReadonlySet<string>,
): string | null {
  const code = text.trim().toUpperCase();
  const present = SINGLE_SYMBOL_CODES.filter(([symbol]) =>
    symbol === '$' ? isUsdDollarSource(sourceText) : sourceText.includes(symbol),
  );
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
