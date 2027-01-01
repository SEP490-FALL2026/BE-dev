import type { CeilingDocumentPdf } from '../../budgets/public/budgets.api';
import type { CeilingDecisionParsedV2 } from '../ai-service/ai-contract-v2.types';
import { fold, stripMarks } from '../invocation/text-fold.policy';

const YEAR_RE = /^20[0-9]{2}$/u;
const DMY_RE = /^([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})$/u;
const VN_DATE_RE = /^(?:ngày\s+)?([0-9]{1,2})\s+tháng\s+([0-9]{1,2})\s+năm\s+([0-9]{4})$/iu;
const TY_TRIEU_RE = /^([0-9]+)\s*tỷ\s+([0-9]+)\s*triệu(?:\s*(?:đồng|vnđ|vnd))?$/iu;
const TY_DEC_RE = /^([0-9]+)(?:[.,]([0-9]{1,2}))?\s*tỷ(?:\s*(?:đồng|vnđ|vnd))?$/iu;
const TRIEU_RE = /^([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{1,3}(?:,[0-9]{3}){2,}|[0-9]+)\s*triệu(?:\s*(?:đồng|vnđ|vnd))?$/iu;
const FULL_DOT_RE = /^([0-9]{1,3}(?:\.[0-9]{3})+)(?:\s*(?:đồng|vnđ|vnd))?$/iu;
const FULL_COMMA_RE = /^([0-9]{1,3}(?:,[0-9]{3})+)(?:\s*(?:đồng|vnđ|vnd))?$/iu;
const INVISIBLE_FORMAT_RE = /\u200B|\u200C|\u200D|\u2060|\uFEFF|\u00AD/gu;
const AMOUNT_WINDOW_CHAR_RE = /^[0-9.,()\p{Pd}\p{Sm}\s]$/u;
const AMOUNT_UNIT_WORDS = ['triệu', 'nghìn', 'ngàn', 'đồng', 'vnđ', 'vnd', 'tỷ', 'tỉ'] as const;

/**
 * Trần năm không thể dưới 1 triệu; chặn ca AI cắt mất đơn vị.
 */
export const CEILING_AMOUNT_MIN_MINOR = 1_000_000n;

export function parseCeilingYear(text: string): number | null {
  const s = text.trim();
  return YEAR_RE.test(s) ? Number(s) : null;
}

export function parseCeilingAmount(text: string): string | null {
  const s = text.trim();

  const tyTrieu = TY_TRIEU_RE.exec(s);
  if (tyTrieu) {
    const minor = BigInt(tyTrieu[1]) * 1_000_000_000n + BigInt(tyTrieu[2]) * 1_000_000n;
    return minor.toString();
  }

  const tyDec = TY_DEC_RE.exec(s);
  if (tyDec) {
    const frac = tyDec[2] ?? '';
    const minor = BigInt(tyDec[1]) * 1_000_000_000n + BigInt(frac.padEnd(9, '0'));
    return minor.toString();
  }

  const trieu = TRIEU_RE.exec(s);
  if (trieu) {
    const digits = trieu[1].replace(/[.,]/gu, '');
    return (BigInt(digits) * 1_000_000n).toString();
  }

  const fullDot = FULL_DOT_RE.exec(s);
  if (fullDot) return BigInt(fullDot[1].replace(/\./gu, '')).toString();

  const fullComma = FULL_COMMA_RE.exec(s);
  if (fullComma) return BigInt(fullComma[1].replace(/,/gu, '')).toString();

  return null;
}

export function parseCeilingSignedOn(text: string): string | null {
  const s = text.trim();
  const match = DMY_RE.exec(s) ?? VN_DATE_RE.exec(s);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

type VerifiedField<T> = { value: T | null; status: 'VERIFIED' | 'NEEDS_CHECK' | 'NOT_FOUND' };

const DATE_PHRASE_RE =
  /(?<![0-9])(?:[0-9]{1,2}\/[0-9]{1,2}\/[0-9]{4}|ngày\s+[0-9]{1,2}\s+tháng\s+[0-9]{1,2}\s+năm\s+[0-9]{4})(?![0-9])/giu;
const DOCUMENT_NUMBER_RE =
  /(?<![0-9])[0-9]+\s*\/\s*(?:20[0-9]{2}(?:\s*\/\s*|-)\p{L}|(?=[\p{N}-]*\p{L})[\p{L}\p{N}-]+\s*\/\s*20[0-9]{2}(?![0-9]))/gu;
const STANDALONE_YEAR_RE = /(?<![0-9])20[0-9]{2}(?![0-9])/gu;
const YEAR_ANCHOR_RE = /\b(?:tran|ngan sach|nam tai chinh|cho nam|ceiling|budget|fiscal year)\b/u;
const SIGN_HEAD_RE = /^\s*(?:[a-z]+\s+){0,4}[a-z]+,\s*ngay\b/u;
// Bốn mẫu dưới không có `\b` ở cuối: `prefixMatcher` tự xét ranh giới cuối, vì phần đứng trước ngày có thể kết thúc ngay đó.
const SIGN_LABEL_RE = /\b(?:ngay ky|signed on|date signed)/gu;
const REF_WORD_RE = /\b(?:can cu|theo|cong van)/gu;
const NUMBER_WORD_RE = /\bso/gu;
const DAY_WORD_RE = /\bngay/gu;

/**
 * Trả hàm hỏi "trong `text.slice(0, end)` có từ khóa đứng trọn từ không", tính sẵn bằng một lượt quét: một dòng có hàng
 * trăm ngày thì không phải quét lại phần đứng trước cho từng ngày. `from`: chỉ nhận từ khóa bắt đầu từ vị trí này.
 */
function prefixMatcher(text: string, pattern: RegExp, from = 0): (end: number) => boolean {
  let firstWholeWordEnd = Infinity;
  const ends = new Set<number>();
  for (const match of text.matchAll(pattern)) {
    if (match.index < from) continue;
    const end = match.index + match[0].length;
    ends.add(end);
    if (firstWholeWordEnd === Infinity && !/^\w/u.test(text.slice(end, end + 1))) firstWholeWordEnd = end;
  }
  return (end) => firstWholeWordEnd <= end || ends.has(end);
}

/** Dẫn chiếu: có "căn cứ", "theo", "công văn", hoặc có "số" rồi tới "ngày", trong phần đứng trước ngày. */
function referencePrefixMatcher(text: string): (end: number) => boolean {
  const hasRefWord = prefixMatcher(text, REF_WORD_RE);
  const numberWord = [...text.matchAll(NUMBER_WORD_RE)].find((match) => !/^\w/u.test(text.slice(match.index + 2)));
  const hasDayAfterNumber = numberWord ? prefixMatcher(text, DAY_WORD_RE, numberWord.index + 2) : () => false;
  return (end) => hasRefWord(end) || hasDayAfterNumber(end);
}

function findDatePhrases(text: string): Array<{ start: number; end: number; raw: string; iso: string }> {
  const result: Array<{ start: number; end: number; raw: string; iso: string }> = [];
  for (const match of text.matchAll(DATE_PHRASE_RE)) {
    const iso = parseCeilingSignedOn(match[0]);
    if (iso !== null) {
      result.push({ start: match.index, end: match.index + match[0].length, raw: match[0], iso });
    }
  }
  return result;
}

/** Khoảng của số hiệu dạng số/năm/chữ: `05/2027/QĐ-TC`, `12/2026/TT-BTC`. */
export function documentNumberSpans(sentence: string): Array<{ start: number; end: number }> {
  return [...sentence.matchAll(DOCUMENT_NUMBER_RE)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function verifyCeilingYear(span: { text: string } | null | undefined, sourceText: string): VerifiedField<number> {
  if (!span) return { value: null, status: 'NOT_FOUND' };
  if (!sourceText.includes(span.text)) return { value: null, status: 'NEEDS_CHECK' };
  const parsed = parseCeilingYear(span.text);
  if (parsed === null) return { value: null, status: 'NEEDS_CHECK' };

  const anchored = new Set<number>();
  const outsideDate = new Set<number>();
  for (const sentence of sourceText.split(/(?<!\d)\.(?!\d)|[\r\n]+/u)) {
    const excluded = [...findDatePhrases(sentence), ...documentNumberSpans(sentence)];
    const hasAnchor = YEAR_ANCHOR_RE.test(stripMarks(fold(sentence, true)));
    for (const match of sentence.matchAll(STANDALONE_YEAR_RE)) {
      const start = match.index;
      const end = start + match[0].length;
      if (excluded.some((d) => start < d.end && d.start < end)) continue;
      const year = Number(match[0]);
      outsideDate.add(year);
      if (hasAnchor) anchored.add(year);
    }
  }

  const verified =
    anchored.size > 0 ? anchored.size === 1 && anchored.has(parsed) : outsideDate.size === 1 && outsideDate.has(parsed);
  return { value: parsed, status: verified ? 'VERIFIED' : 'NEEDS_CHECK' };
}

/**
 * Chuẩn hóa một dòng đúng một lần (tới hết ngày cuối), kèm vị trí đầu của từng ngày trong bản đã chuẩn hóa. Cắt ở
 * ranh giới ngày không đổi kết quả: ngày bắt đầu bằng chữ số hoặc "n", kết thúc bằng chữ số, không ghép với ký tự bên cạnh.
 */
function foldLineAroundDates(line: string, dates: ReadonlyArray<{ start: number; end: number; raw: string }>) {
  const foldPart = (part: string) => stripMarks(fold(part, true));
  const starts: number[] = [];
  let folded = '';
  let from = 0;
  for (const date of dates) {
    folded += foldPart(line.slice(from, date.start));
    starts.push(folded.length);
    folded += foldPart(date.raw);
    from = date.end;
  }
  return { folded, starts };
}

function collectSignedOnDates(sourceText: string) {
  const signingDates = new Set<string>();
  const allDates = new Set<string>();
  const refDates = new Set<string>();
  for (const line of sourceText.split(/\r?\n/u)) {
    const dates = findDatePhrases(line);
    if (dates.length === 0) continue;
    const { folded, starts } = foldLineAroundDates(line, dates);
    // Mẫu này chỉ gồm chữ từ đầu dòng tới "ngày", nên đã khớp thì nằm trước mọi ngày của dòng.
    const hasSignHead = SIGN_HEAD_RE.test(folded);
    const hasSignLabel = prefixMatcher(folded, SIGN_LABEL_RE);
    const isReference = referencePrefixMatcher(folded);
    dates.forEach((date, i) => {
      const start = starts[i];
      allDates.add(date.iso);
      if (hasSignHead || hasSignLabel(start)) signingDates.add(date.iso);
      // "ngày" mở đầu cụm ngày cũng tính là chữ "ngày" đứng sau "số".
      if (isReference(/^ngày\b/iu.test(date.raw) ? start + 'ngay'.length : start)) refDates.add(date.iso);
    });
  }
  return { signingDates, allDates, refDates };
}

function verifyCeilingSignedOn(span: { text: string } | null | undefined, sourceText: string): VerifiedField<string> {
  if (!span) return { value: null, status: 'NOT_FOUND' };
  if (!sourceText.includes(span.text)) return { value: null, status: 'NEEDS_CHECK' };
  const parsed = parseCeilingSignedOn(span.text);
  if (parsed === null) return { value: null, status: 'NEEDS_CHECK' };
  const { signingDates, allDates, refDates } = collectSignedOnDates(sourceText);
  const verified =
    signingDates.size > 0
      ? signingDates.size === 1 && signingDates.has(parsed)
      : allDates.size === 1 && allDates.has(parsed) && !refDates.has(parsed);
  return { value: parsed, status: verified ? 'VERIFIED' : 'NEEDS_CHECK' };
}

function canonicalizeForMatch(text: string): string {
  return text.normalize('NFKC').replace(INVISIBLE_FORMAT_RE, '');
}

function expandLeft(source: string, index: number): number {
  let l = index;
  while (l > 0) {
    if (AMOUNT_WINDOW_CHAR_RE.test(source[l - 1])) {
      l -= 1;
      continue;
    }
    const unit = AMOUNT_UNIT_WORDS.find(
      (word) => l >= word.length && source.slice(l - word.length, l).toLowerCase() === word,
    );
    if (!unit) break;
    l -= unit.length;
  }
  return l;
}

function expandRight(source: string, index: number): number {
  let r = index;
  while (r < source.length) {
    if (AMOUNT_WINDOW_CHAR_RE.test(source[r])) {
      r += 1;
      continue;
    }
    const unit = AMOUNT_UNIT_WORDS.find((word) => source.slice(r, r + word.length).toLowerCase() === word);
    if (!unit) break;
    r += unit.length;
  }
  return r;
}

function normalizeAmountWindow(text: string): string {
  let cur = text
    .replace(/[\r\n]\s*\($/u, '')
    .replace(/\s+/gu, ' ')
    .trim();
  while (true) {
    let next = cur;
    if (next.startsWith('(')) next = next.slice(1);
    if (/[).,;:]$/u.test(next)) next = next.slice(0, -1);
    next = next.replace(/(?:đồng|vnđ|vnd)$/iu, '').trim();
    if (next === cur) return cur;
    cur = next;
  }
}

function verifyCeilingAmount(span: { text: string } | null | undefined, sourceText: string): VerifiedField<string> {
  if (!span) return { value: null, status: 'NOT_FOUND' };
  const S = canonicalizeForMatch(sourceText);
  const P = canonicalizeForMatch(span.text);
  if (P.length === 0) return { value: null, status: 'NEEDS_CHECK' };

  const normP = normalizeAmountWindow(P);
  let matched = false;
  let seen = { l: 0, r: 0 };
  for (let i = S.indexOf(P); i !== -1; i = S.indexOf(P, i + 1)) {
    if (i >= seen.l && i + P.length <= seen.r) continue;
    const l = expandLeft(S, i);
    const r = expandRight(S, i + P.length);
    seen = { l, r };
    if (normalizeAmountWindow(S.slice(l, r)) === normP) {
      matched = true;
      break;
    }
  }
  if (!matched) return { value: null, status: 'NEEDS_CHECK' };

  const parsed = parseCeilingAmount(span.text);
  if (parsed === null || BigInt(parsed) < CEILING_AMOUNT_MIN_MINOR) {
    return { value: null, status: 'NEEDS_CHECK' };
  }
  return { value: parsed, status: 'VERIFIED' };
}

export type VerifiedCeilingFields = Pick<
  Extract<CeilingDocumentPdf, { unreadable: false }>,
  'year' | 'ceilingAmountMinor' | 'signedOn'
>;

/**
 * Xác minh các span do AI trích từ văn bản Trần ngân sách.
 *
 * Giới hạn đã chấp nhận: Y1 chỉ xác minh span là trọn một cụm số tiền có trong văn bản;
 * không xác minh AI chọn đúng cụm (vd. văn bản có cả "Dự phòng: 200 tỷ" và "Trần: 12.200 tỷ",
 * span "200 tỷ" vẫn VERIFIED 200 tỷ). Việc chọn đúng cụm do eval đo; `CEILING_AI_TRUSTED` giữ OFF.
 * Ca nghi ngờ được phép ra `NEEDS_CHECK` thừa (an toàn), không được ra `VERIFIED` sai.
 */
export function verifyCeilingSpans(parsed: CeilingDecisionParsedV2 | null, sourceText: string): VerifiedCeilingFields {
  const year = verifyCeilingYear(parsed?.year, sourceText);
  const ceilingAmountMinor = verifyCeilingAmount(parsed?.ceilingAmount, sourceText);
  const rawSignedOn = verifyCeilingSignedOn(parsed?.signedOn, sourceText);
  const signedOn =
    year.status === 'NOT_FOUND' && ceilingAmountMinor.status === 'NOT_FOUND'
      ? { value: null, status: 'NOT_FOUND' as const }
      : rawSignedOn;
  return { year, ceilingAmountMinor, signedOn };
}
