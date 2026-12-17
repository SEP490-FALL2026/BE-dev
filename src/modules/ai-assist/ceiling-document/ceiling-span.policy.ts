import type { CeilingDocumentPdf } from '../../budgets/public/budgets.api';
import type { CeilingDecisionParsedV2 } from '../ai-service/ai-contract-v2.types';

const YEAR_RE = /^20[0-9]{2}$/u;
const DMY_RE = /^([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})$/u;
const VN_DATE_RE = /^ngày\s+([0-9]{1,2})\s+tháng\s+([0-9]{1,2})\s+năm\s+([0-9]{4})$/iu;
const TY_TRIEU_RE = /^([0-9]+)\s*tỷ\s+([0-9]+)\s*triệu$/iu;
const TY_DEC_RE = /^([0-9]+)(?:[.,]([0-9]+))?\s*tỷ$/iu;
const TRIEU_RE = /^([0-9]{1,3}(?:[.,][0-9]{3})*|[0-9]+)\s*triệu$/iu;
const FULL_DOT_RE = /^([0-9]{1,3}(?:\.[0-9]{3})+)(?:\s*đồng)?$/iu;
const FULL_COMMA_RE = /^([0-9]{1,3}(?:,[0-9]{3})+)(?:\s*đồng)?$/iu;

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
    if (frac.length > 9) return null;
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

export type VerifiedCeilingFields = Pick<
  Extract<CeilingDocumentPdf, { unreadable: false }>,
  'year' | 'ceilingAmountMinor' | 'signedOn'
>;

export function verifyCeilingSpans(parsed: CeilingDecisionParsedV2 | null, sourceText: string): VerifiedCeilingFields {
  return {
    year: verifyField(parsed?.year, sourceText, parseCeilingYear),
    ceilingAmountMinor: verifyField(parsed?.ceilingAmount, sourceText, parseCeilingAmount),
    signedOn: verifyField(parsed?.signedOn, sourceText, parseCeilingSignedOn),
  };
}
