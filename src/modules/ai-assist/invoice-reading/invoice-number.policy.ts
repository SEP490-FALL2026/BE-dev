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
/** Mỗi chỗ in chỉ nhìn chừng này ký tự mỗi bên (SPEC-INV-90 luật 5, _Tốc độ_): mọi biểu thức dưới đây chạy trên cửa sổ này. */
const SIGN_WINDOW = 64;
const PAREN_OPEN_RE = /\(([^()[\]\d]*)$/u;
const PAREN_CLOSE_RE = /^([^()[\]\d]*)\)/u;
const BRACKET_OPEN_RE = /\[[^()[\]\d]*$/u;
const BRACKET_CLOSE_RE = /^[^()[\]\d]*\]/u;
const WORD_CHAR_RE = /[\p{L}\p{N}]/u;
const DASH_END_RE = /[\p{Pd}\u2212]$/u;
const AI_DASH_END_RE = /[-\u2212]$/u;
const TRAILING_DASH_RE = /^[\p{Pd}\u2212]/u;
const TRAILING_CR_RE = /^ ?\(?CR\)?(?![\p{L}\p{N}_-])/iu;
/** Cụm tiền: ký hiệu (kèm tối đa ba chữ hoa dính liền hoặc `US ` đứng trước), `đ`/`vnđ`/`đồng`, mã ISO đứng riêng. */
const SYMBOL_END_RE = /(?:(?<![\p{L}\p{N}])(?:[A-Z]{1,3}|US )\p{Sc}|\p{Sc})$/u;
const SYMBOL_START_RE = /^ ?(?:[A-Z]{1,3}|US )?\p{Sc}/u;
const WORD_END_RE = /(?<![\p{L}\p{N}])(?:vnđ|đồng|đ|[a-z]{3})$/iu;
const WORD_START_RE = /^ ?(?:vnđ|đồng|đ|[a-z]{3})(?![\p{L}\p{N}])/iu;
const VIETNAMESE_MONEY_WORD_RE = /^(?:vnđ|đồng|đ)$/iu;
/** Đuôi của một số ghi cách khoảng trắng (`300 000`) và các nhóm đứng trước nó trong số đầy đủ (`3 `). */
const SPACE_GROUPED_TAIL_RE = /^\d{3}(?:\s\d{3})*(?:[.,]\d{1,2})?$/u;
const GROUP_HEAD_RE = /(?<![\d.,])\d{1,3}(?: \d{3}){0,5} $/u;
const ISO_CODES = new Set(Intl.supportedValuesOf('currency').map((code) => code.toLowerCase()));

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

export interface NumberOccurrence {
  /** Chữ trong ngoặc tròn quanh số khi trong ngoặc không có số nào khác; `null` khi không nằm trong ngoặc như vậy. */
  paren: { innerLeft: string; innerRight: string } | null;
  line: string;
  lineBefore: string;
  lineAfter: string;
}

function caseInsensitiveNumberPattern(text: string): RegExp {
  const escaped = escapeRegExp(fold(text, true)).replace(/ /gu, `${H_SPACE_CLASS}+`);
  return new RegExp(`(?<![\\w.,])${escaped}(?=(?:${currencyCodePattern})(?![\\p{L}\\p{N}_])|(?![\\w]|[.,]\\d))`, 'giu');
}

/** Xét từng dòng: luật 5 chỉ đổi dấu khi ngoặc mở và đóng trên cùng một dòng. */
export function classifyOccurrencesInNormalized(normalized: string, spanText: string): NumberOccurrence[] {
  const text = spanText.trim();
  if (!text) return [];
  const pattern = caseInsensitiveNumberPattern(text);
  return normalized.split(/\r?\n/u).flatMap((line) =>
    [...line.matchAll(pattern)].map((match) => {
      const end = match.index + match[0].length;
      const lineBefore = line.slice(Math.max(0, match.index - SIGN_WINDOW), match.index);
      const lineAfter = line.slice(end, end + SIGN_WINDOW);
      const open = PAREN_OPEN_RE.exec(lineBefore);
      const close = PAREN_CLOSE_RE.exec(lineAfter);
      const paren = open && close ? { innerLeft: open[1], innerRight: close[1] } : null;
      return { paren, line, lineBefore, lineAfter };
    }),
  );
}

function isMoneyWord(token: string): boolean {
  const word = token.trim();
  return VIETNAMESE_MONEY_WORD_RE.test(word) || ISO_CODES.has(word.toLowerCase());
}

/** `before` đã cắt khoảng trắng cuối; trả phần đứng trước cụm tiền cuối cùng, `null` khi không có cụm tiền. */
function beforeMoneyToken(before: string): string | null {
  const word = WORD_END_RE.exec(before);
  const match = SYMBOL_END_RE.exec(before) ?? (word && isMoneyWord(word[0]) ? word : null);
  return match ? before.slice(0, match.index) : null;
}

function afterMoneyToken(after: string): string {
  const word = WORD_START_RE.exec(after);
  const match = SYMBOL_START_RE.exec(after) ?? (word && isMoneyWord(word[0]) ? word : null);
  return match ? after.slice(match[0].length) : after;
}

/** Gạch ở cuối `text` là dấu âm khi trước nó không phải chữ hay số, hoặc là một cụm tiền (`CHF-60.00`). */
const isSignDash = (text: string, dash: RegExp): boolean =>
  dash.test(text) && (!WORD_CHAR_RE.test(text.at(-2) ?? '') || beforeMoneyToken(text.slice(0, -1)) !== null);

function isInNumberlessBrackets(before: string, after: string): boolean {
  return (
    (PAREN_OPEN_RE.test(before) && PAREN_CLOSE_RE.test(after)) ||
    (BRACKET_OPEN_RE.test(before) && BRACKET_CLOSE_RE.test(after))
  );
}

/** Gạch dính sau số là dấu âm khi hết chữ, tới khoảng trắng, hoặc tới một cụm tiền không có số theo sau (`30.00-€60.00` là khoảng giá). */
function isTrailingSignDash(tail: string): boolean {
  if (!TRAILING_DASH_RE.test(tail)) return false;
  const rest = tail.slice(1);
  if (rest === '' || rest.startsWith(' ')) return true;
  const next = afterMoneyToken(rest);
  return next !== rest && !/^\d/u.test(next);
}

/** Chỗ in không sạch theo SPEC-INV-90 luật 5: ngoặc không số khác, gạch đứng trước, gạch hoặc `CR` đứng sau. */
function isUncleanOccurrence(before: string, after: string): boolean {
  if (isInNumberlessBrackets(before, after)) return true;
  let head = before.trimEnd();
  for (let tokens = 0; tokens < 2; tokens += 1) head = beforeMoneyToken(head)?.trimEnd() ?? head;
  if (isSignDash(head, DASH_END_RE)) return true;
  const afterOne = afterMoneyToken(after);
  return [after, afterOne, afterMoneyToken(afterOne)].some(
    (tail) => isTrailingSignDash(tail) || TRAILING_CR_RE.test(tail),
  );
}

/** `300 000` khớp cả vào đuôi của `–3 300 000`: xét dấu của số đầy đủ. */
function isTailOfUncleanNumber(before: string, after: string, spanText: string): boolean {
  if (!SPACE_GROUPED_TAIL_RE.test(spanText.trim())) return false;
  const beforeNumber = before.replace(GROUP_HEAD_RE, '');
  return beforeNumber !== before && isUncleanOccurrence(beforeNumber, after);
}

/** Cửa sổ hai bên mọi chỗ in, trên văn bản đã bỏ ô gạch theo dòng rồi gộp khoảng trắng và xuống dòng. */
function joinedOccurrences(sourceText: string, spanText: string): Array<{ before: string; after: string }> {
  const joined = normalizePreservingCase(sourceText).replace(/\s+/gu, ' ');
  return [...joined.matchAll(caseInsensitiveNumberPattern(spanText))].map((match) => {
    const end = match.index + match[0].length;
    return {
      before: joined.slice(Math.max(0, match.index - SIGN_WINDOW), match.index),
      after: joined.slice(end, end + SIGN_WINDOW),
    };
  });
}

export function everyOccurrenceUnclean(sourceText: string, spanText: string): boolean {
  const occurrences = joinedOccurrences(sourceText, spanText);
  return (
    occurrences.length > 0 &&
    occurrences.every(
      ({ before, after }) => isUncleanOccurrence(before, after) || isTailOfUncleanNumber(before, after, spanText),
    )
  );
}

/** AI trả số có dấu trừ: gạch dính liền số, hoặc dính liền một cụm tiền rồi tới số. */
function hasAttachedDash(before: string): boolean {
  const beforeToken = beforeMoneyToken(before.trimEnd());
  return [before, beforeToken ?? ''].some((head) => isSignDash(head, AI_DASH_END_RE));
}

function matchesEquivalentParen(occ: NumberOccurrence, allowed: ReadonlySet<string>): boolean {
  if (!occ.paren) return false;
  const { innerLeft, innerRight } = occ.paren;
  const beforeOpen = occ.lineBefore.slice(0, occ.lineBefore.length - innerLeft.length - 1);
  const afterClose = occ.lineAfter.slice(innerRight.length + 1);
  if (/[\w.,]$/u.test(beforeOpen) || /^(?:[\w]|[.,]\d)/u.test(afterClose)) return false;
  const left = fold(innerLeft, true).trim();
  const right = fold(innerRight, true).trim();
  if (left === '' && right === '') return true;
  return (left === '' && allowed.has(right)) || (right === '' && allowed.has(left));
}

export function hasEquivalentNegative(
  source: string,
  unsigned: string,
  symbols: Iterable<string>,
  numberIndex?: NumberIndex,
): boolean {
  if (numberIndex && numberIndex.matchesOf(unsigned).length === 0) return false;
  const allowed = new Set([...symbols].map((s) => fold(s, true)).filter(Boolean));
  // Số một mình trong ngoặc được tính cả khi ngoặc ngắt dòng, nên xét trên văn bản đã gộp (`fold`). Vế gạch giữ
  // chữ gốc: `US$` là cụm tiền chỉ khi còn viết hoa.
  const occurrences = classifyOccurrencesInNormalized(normalizePreservingCase(fold(source, true)), unsigned);
  return (
    occurrences.some((occ) => matchesEquivalentParen(occ, allowed)) ||
    joinedOccurrences(source, unsigned).some(({ before }) => hasAttachedDash(before))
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
