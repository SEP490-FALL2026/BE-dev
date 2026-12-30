import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold } from '../../invocation/text-fold.policy';

/** Phần ngoặc tròn của một dòng chữ. */
export const PAREN_GROUP_RE = /\([^()]*\)/gu;
export const PCT_RE = /\d+(?:[.,]\d+)?\s*%/gu;
const PCT_SIGN_RE = /\s*%$/u;
const TWO_LETTERS_RE = /\p{L}[^\p{L}]*\p{L}/u;
const BRACKET_RE = /\(/u;

const wordPattern = (folded: string): RegExp =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${escapeRegExp(folded)})(?![\\p{L}\\p{N}])`, 'u');

/** `flags` mặc định bỏ mọi chỗ in; `'u'` chỉ bỏ một chỗ (số lượng, thuế suất, từ của mô tả ngắt dòng). */
export function stripTerm(text: string, term: string | undefined, flags: 'u' | 'gu' = 'gu'): string {
  const trimmed = term?.trim() ?? '';
  if (!trimmed) return text;
  return text.replace(new RegExp(wordPattern(fold(trimmed, true)).source, flags), ' ');
}

/** Cách nhận ra và bỏ mô tả của một dòng hàng trên một dòng chữ; dựng một lần cho cả văn bản. */
export interface ItemTerms {
  line: InvoiceParsedV2['lines'][number];
  /** Không dòng chữ nào chứa trọn mô tả. */
  wrapped: boolean;
  /** Mô tả trọn vẹn, hoặc từng từ của nó khi bị ngắt dòng; phần ngoặc đã bỏ như ở dòng chữ. */
  terms: string[];
  matches: (row: string, outside: string) => boolean;
}

function itemTermsFor(line: ItemTerms['line'], description: string, rows: readonly string[]): ItemTerms {
  const whole = wordPattern(description);
  const outsideWhole = description.replace(PAREN_GROUP_RE, ' ').trim();
  if (rows.some((row) => whole.test(row))) {
    // Mô tả có ngoặc thì chỉ còn thấy trọn trên cả dòng; không thì phải in ngoài ngoặc.
    const inBrackets = BRACKET_RE.test(description);
    return {
      line,
      wrapped: false,
      terms: [outsideWhole],
      matches: (row, outside) => whole.test(inBrackets ? row : outside),
    };
  }
  const words = outsideWhole.split(' ').filter(Boolean);
  const lettered = words.filter((word) => TWO_LETTERS_RE.test(word)).map(wordPattern);
  const quantity = line.quantity?.text.trim() ?? '';
  const hasQuantity = quantity ? wordPattern(fold(quantity, true)) : null;
  return {
    line,
    wrapped: true,
    terms: words,
    matches: (_row, outside) => !!hasQuantity?.test(outside) && lettered.some((word) => word.test(outside)),
  };
}

export function itemTermsOf(normalizedSource: string, rawLines: InvoiceParsedV2['lines']): ItemTerms[] {
  const rows = normalizedSource.split(/\r?\n/u).map((row) => fold(row, true));
  return rawLines.flatMap((line) => {
    const description = fold(line.description?.text.trim() ?? '', true).trim();
    return description ? [itemTermsFor(line, description, rows)] : [];
  });
}

/** Các dòng hàng in trên dòng chữ này (`row` đã `fold`, `outside` là `row` bỏ ngoặc). */
export const itemsPrintedOn = (row: string, outside: string, items: readonly ItemTerms[]): ItemTerms[] =>
  items.filter((item) => item.matches(row, outside));

/** Bỏ phần trăm, mô tả, kỳ, số thứ tự và MỘT chỗ in số lượng của các dòng hàng in ở đây. */
function withoutItemTerms(outside: string, items: readonly ItemTerms[]): string {
  let cleaned = outside.replace(PCT_RE, ' ');
  for (const { line, terms, wrapped } of items) {
    const first = terms.map(escapeRegExp).join('|');
    if (first) cleaned = cleaned.replace(new RegExp(`^\\s*\\d{1,3}(?=\\s+(?:${first}))`, 'u'), ' ');
    for (const term of terms) cleaned = stripTerm(cleaned, term, wrapped ? 'u' : 'gu');
    cleaned = stripTerm(cleaned, line.period?.text);
    cleaned = stripTerm(cleaned, line.quantity?.text, 'u');
  }
  return cleaned;
}

/** Bỏ một chỗ in của mỗi thuế suất. Đã in dạng phần trăm trên dòng thì đó là chỗ in ấy, không bỏ thêm số trần. */
function withoutTaxRates(cleaned: string, outside: string, taxRates: ReadonlySet<string>): string {
  const printed = new Set((outside.match(PCT_RE) ?? []).map((pct) => pct.replace(PCT_SIGN_RE, '')));
  let rest = cleaned;
  for (const rate of taxRates) {
    const bare = rate.replace(PCT_SIGN_RE, '');
    if (!printed.has(bare)) rest = stripTerm(rest, bare, 'u');
  }
  return rest;
}

/** Phần còn lại của một dòng hàng sau khi bỏ mọi thứ không thể là tiền gốc (trừ ngày). */
export const withoutRowTerms = (outside: string, items: readonly ItemTerms[], taxRates: ReadonlySet<string>): string =>
  withoutTaxRates(withoutItemTerms(outside, items), outside, taxRates);
