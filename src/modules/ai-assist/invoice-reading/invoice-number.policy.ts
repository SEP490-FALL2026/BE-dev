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

const DASH_RULE_RE = /[\p{Pd}\u2212]{3,}/gu;
const DASH_CELL_RE = /(?<=^|\|)([ \t]*)[-−]([ \t]*)(?=\||$)/gu;
const H_SPACE_CLASS = '[ \\t\\u00a0\\u202f]';
const TRAILING_H_SPACE_RE = new RegExp(`${H_SPACE_CLASS}+$`, 'u');
const LEADING_SYMBOL_RE = /[^\s\d\p{Ll}\p{Pd}\u2212()[\]|,:;]{1,4}$/u;
const PAREN_OPEN_RE = /\(([^()[\]\d]*)$/u;
const PAREN_CLOSE_RE = /^([^()[\]\d]*)\)/u;
const BRACKET_OPEN_RE = /\[([^()[\]\d]*)$/u;
const BRACKET_CLOSE_RE = /^([^()[\]\d]*)\]/u;
const DASH_CHAR_RE = /[\p{Pd}\u2212]/u;
const WORD_CHAR_RE = /[\p{L}\p{N}]/u;
const TRAILING_DASH_RE = /^(?:[\p{Pd}\u2212])(?=$|\s)/u;
const TRAILING_CR_RE = new RegExp(`^${H_SPACE_CLASS}*CR(?![\\p{L}\\p{N}_])`, 'u');

/** Thay bằng khoảng trắng: chuỗi từ ba gạch trở lên; gạch đứng một mình giữa hai dấu `|`, hoặc giữa `|` và đầu, cuối dòng. Tab và khoảng trắng KHÔNG phải mốc ô. */
export function withoutDashCells(sourceText: string): string {
  return sourceText
    .split(/(\r?\n)/u)
    .map((part, idx) =>
      idx % 2 === 1 ? part : part.replace(DASH_RULE_RE, (m) => ' '.repeat(m.length)).replace(DASH_CELL_RE, '$1 $2'),
    )
    .join('');
}

export function normalizePreservingCase(sourceText: string): string {
  return withoutDashCells(
    sourceText
      .normalize('NFKC')
      .replace(/[\uFE00-\uFE0F]/gu, '')
      .replace(/\p{Cf}/gu, ' '),
  );
}

export type NumberOccurrenceKind = 'CLEAN' | 'PAREN' | 'BRACKET' | 'LEADING_DASH' | 'TRAILING_SIGN';

export interface NumberOccurrence {
  kind: NumberOccurrenceKind;
  start: number;
  end: number;
  line: string;
  lineBefore: string;
  lineAfter: string;
  innerLeft: string;
  innerRight: string;
}

function caseInsensitiveNumberPattern(text: string): RegExp {
  const escaped = escapeRegExp(fold(text, true)).replace(/ /gu, `${H_SPACE_CLASS}+`);
  return new RegExp(`(?<![\\w.,])${escaped}(?=(?:${currencyCodePattern})(?![\\p{L}\\p{N}_])|(?![\\w]|[.,]\\d))`, 'giu');
}

function hasLeadingDash(lineBefore: string): boolean {
  const beforeSymbol = lineBefore.replace(TRAILING_H_SPACE_RE, '');
  const withoutSymbol = beforeSymbol.replace(LEADING_SYMBOL_RE, '');
  const candidate = withoutSymbol.replace(TRAILING_H_SPACE_RE, '');
  const dash = candidate.at(-1);
  return dash !== undefined && DASH_CHAR_RE.test(dash) && !WORD_CHAR_RE.test(candidate.at(-2) ?? '');
}

function classifyOccurrence(line: string, lineOffset: number, relStart: number, relEnd: number): NumberOccurrence {
  const lineBefore = line.slice(0, relStart);
  const lineAfter = line.slice(relEnd);
  const base = { start: lineOffset + relStart, end: lineOffset + relEnd, line, lineBefore, lineAfter };
  const parenOpen = PAREN_OPEN_RE.exec(lineBefore);
  const parenClose = PAREN_CLOSE_RE.exec(lineAfter);
  if (parenOpen && parenClose) {
    return { ...base, kind: 'PAREN', innerLeft: parenOpen[1], innerRight: parenClose[1] };
  }
  const bracketOpen = BRACKET_OPEN_RE.exec(lineBefore);
  const bracketClose = BRACKET_CLOSE_RE.exec(lineAfter);
  if (bracketOpen && bracketClose) {
    return { ...base, kind: 'BRACKET', innerLeft: bracketOpen[1], innerRight: bracketClose[1] };
  }
  if (hasLeadingDash(lineBefore)) return { ...base, kind: 'LEADING_DASH', innerLeft: '', innerRight: '' };
  if (TRAILING_DASH_RE.test(lineAfter) || TRAILING_CR_RE.test(lineAfter)) {
    return { ...base, kind: 'TRAILING_SIGN', innerLeft: '', innerRight: '' };
  }
  return { ...base, kind: 'CLEAN', innerLeft: '', innerRight: '' };
}

export function classifyOccurrencesInNormalized(normalized: string, spanText: string): NumberOccurrence[] {
  const text = spanText.trim();
  if (!text) return [];
  const pattern = caseInsensitiveNumberPattern(text);
  const parts = normalized.split(/(\r?\n)/u);
  const results: NumberOccurrence[] = [];
  let lineOffset = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const line = parts[i];
    if (i % 2 === 0 && line) {
      for (const match of line.matchAll(pattern)) {
        results.push(classifyOccurrence(line, lineOffset, match.index, match.index + match[0].length));
      }
    }
    lineOffset += line.length;
  }
  return results;
}

export function classifyNumberOccurrences(sourceText: string, spanText: string): NumberOccurrence[] {
  return classifyOccurrencesInNormalized(normalizePreservingCase(sourceText), spanText);
}

function matchesEquivalentParen(occ: NumberOccurrence, allowed: ReadonlySet<string>): boolean {
  const beforeOpen = occ.lineBefore.slice(0, occ.lineBefore.length - occ.innerLeft.length - 1);
  const afterClose = occ.lineAfter.slice(occ.innerRight.length + 1);
  if (/[\w.,]$/u.test(beforeOpen) || /^(?:[\w]|[.,]\d)/u.test(afterClose)) return false;
  const left = fold(occ.innerLeft, true).trim();
  const right = fold(occ.innerRight, true).trim();
  if (left === '' && right === '') return true;
  return (left === '' && allowed.has(right)) || (right === '' && allowed.has(left));
}

function matchesEquivalentLeadingDash(occ: NumberOccurrence, allowed: ReadonlySet<string>): boolean {
  let before = occ.lineBefore.replace(TRAILING_H_SPACE_RE, '');
  const beforeLower = fold(before, true);
  for (const sym of allowed) {
    if (beforeLower.endsWith(sym)) {
      before = before.slice(0, before.length - sym.length).replace(TRAILING_H_SPACE_RE, '');
      break;
    }
  }
  const dash = before.at(-1);
  return (dash === '-' || dash === '−') && !WORD_CHAR_RE.test(before.at(-2) ?? '');
}

export function hasEquivalentNegative(
  source: string,
  unsigned: string,
  symbols: Iterable<string>,
  numberIndex?: NumberIndex,
): boolean {
  if (numberIndex && numberIndex.matchesOf(unsigned).length === 0) return false;
  const allowed = new Set([...symbols].map((s) => fold(s, true)).filter(Boolean));
  return classifyNumberOccurrences(source, unsigned).some(
    (occ) =>
      (occ.kind === 'PAREN' && matchesEquivalentParen(occ, allowed)) ||
      (occ.kind === 'LEADING_DASH' && matchesEquivalentLeadingDash(occ, allowed)),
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
