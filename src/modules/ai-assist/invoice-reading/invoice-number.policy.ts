import { Prisma } from '../../../generated/prisma/client';
import { escapeRegExp, fold } from '../invocation/text-fold.policy';

export type InvoiceLocale = 'vi' | 'en';

export const currencyCodePattern = Intl.supportedValuesOf('currency')
  .map((code) => fold(code, true))
  .join('|');

export function numberPattern(text: string): RegExp {
  const escaped = escapeRegExp(fold(text, true));
  return new RegExp(`(?<![\\w.,])${escaped}(?=(?:${currencyCodePattern})(?![\\p{L}\\p{N}_])|(?![\\w]|[.,]\\d))`, 'gu');
}

export interface NumberIndex {
  matchesOf(text: string): readonly { index: number; length: number }[];
}

/** Gập văn bản một lần; mỗi chuỗi số chỉ quét một lần rồi nhớ kết quả trong một lần gọi mapInvoice. */
export function numberIndexOf(sourceText: string): NumberIndex {
  const folded = fold(sourceText, true);
  const cache = new Map<string, readonly { index: number; length: number }[]>();
  return {
    matchesOf(text: string) {
      const key = fold(text, true);
      const cached = cache.get(key);
      if (cached) return cached;
      const matches = [...folded.matchAll(numberPattern(key))].map((m) => ({ index: m.index, length: m[0].length }));
      cache.set(key, matches);
      return matches;
    },
  };
}

export function stripSign(raw: string): { unsigned: string; negative: boolean } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    return { unsigned: trimmed.slice(1, -1).trim(), negative: true };
  }
  if (trimmed.startsWith('-') || trimmed.startsWith('−')) {
    return { unsigned: trimmed.slice(1).trim(), negative: true };
  }
  return { unsigned: trimmed, negative: false };
}

export function hasEquivalentNegative(
  source: string,
  unsigned: string,
  symbols: Iterable<string>,
  numberIndex?: NumberIndex,
): boolean {
  const tight = source
    .replace(/\(\s+/gu, '(')
    .replace(/\s+\)/gu, ')')
    .replace(/\(([$€£₫đ]|vnđ)\s+(?=\d)/gu, '($1');
  const hasTight = tight !== source;
  return ['', ...symbols].some((symbol) =>
    [
      `-${symbol}${unsigned}`,
      `\u2212${symbol}${unsigned}`,
      `(${symbol}${unsigned})`,
      ...(symbol ? [`(${unsigned}${symbol})`, `(${unsigned} ${symbol})`] : []),
    ].some(
      (form) =>
        (numberIndex ? numberIndex.matchesOf(form).length > 0 : numberPattern(form).test(source)) ||
        (hasTight && numberPattern(form).test(tight)),
    ),
  );
}

export function numberOf(value: string, locale: InvoiceLocale, allowNegative: boolean): string | null {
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

export function vndGroupedNumberOf(value: string, sep: '.' | ',', allowNegative: boolean): string | null {
  const { unsigned, negative } = stripSign(value);
  if (negative && !allowNegative) return null;
  const pattern = sep === '.' ? /^\d{1,3}(?:\.\d{3})+$/u : /^\d{1,3}(?:,\d{3})+$/u;
  if (!pattern.test(unsigned)) return null;
  const decimal = new Prisma.Decimal(unsigned.replaceAll(sep, ''));
  return (negative ? decimal.negated() : decimal).toFixed();
}
