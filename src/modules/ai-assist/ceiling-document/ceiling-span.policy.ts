import type { CeilingDocumentPdf } from '../../budgets/public/budgets.api';
import type { CeilingDecisionParsedV2 } from '../ai-service/ai-contract-v2.types';

const YEAR_RE = /^20[0-9]{2}$/u;
const DMY_RE = /^([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})$/u;
const VN_DATE_RE = /^ngày\s+([0-9]{1,2})\s+tháng\s+([0-9]{1,2})\s+năm\s+([0-9]{4})$/iu;
const TY_TRIEU_RE = /^([0-9]+)\s*tỷ\s+([0-9]+)\s*triệu$/iu;
const TY_DEC_RE = /^([0-9]+)(?:[.,]([0-9]{1,2}))?\s*tỷ$/iu;
const TRIEU_RE = /^([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{1,3}(?:,[0-9]{3}){2,}|[0-9]+)\s*triệu$/iu;
const FULL_DOT_RE = /^([0-9]{1,3}(?:\.[0-9]{3})+)(?:\s*đồng)?$/iu;
const FULL_COMMA_RE = /^([0-9]{1,3}(?:,[0-9]{3})+)(?:\s*đồng)?$/iu;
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

function verifyField<T>(
  span: { text: string } | null | undefined,
  sourceText: string,
  parser: (text: string) => T | null,
): VerifiedField<T> {
  if (!span) return { value: null, status: 'NOT_FOUND' };
  if (!sourceText.includes(span.text)) return { value: null, status: 'NEEDS_CHECK' };
  const parsed = parser(span.text);
  return parsed === null ? { value: null, status: 'NEEDS_CHECK' } : { value: parsed, status: 'VERIFIED' };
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
  let cur = text.replace(/\s+/gu, ' ').trim();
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
  for (let i = S.indexOf(P); i !== -1; i = S.indexOf(P, i + 1)) {
    const l = expandLeft(S, i);
    const r = expandRight(S, i + P.length);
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
  return {
    year: verifyField(parsed?.year, sourceText, parseCeilingYear),
    ceilingAmountMinor: verifyCeilingAmount(parsed?.ceilingAmount, sourceText),
    signedOn: verifyField(parsed?.signedOn, sourceText, parseCeilingSignedOn),
  };
}
