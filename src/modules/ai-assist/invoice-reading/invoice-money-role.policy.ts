import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { fold } from '../invocation/text-fold.policy';

const currencyCodePattern = Intl.supportedValuesOf('currency')
  .map((code) => fold(code, true))
  .join('|');
export function numberPattern(text: string): RegExp {
  const escaped = fold(text, true).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`(?<![\\w.,])${escaped}(?=(?:${currencyCodePattern})(?![\\p{L}\\p{N}_])|(?![\\w]|[.,]\\d))`, 'gu');
}

const SIGN_STRIP_TAIL = /(?:\s|đ|₫|vnđ|vnd|\$|€)+$/gu;
const PAREN_OPEN_TAIL = /\((?:\s|đ|₫|vnđ|vnd|\$|€)*$/u;
const PAREN_CLOSE_HEAD = /^(?:\s|đ|₫|vnđ|vnd|\$|€)*\)/u;

export function hasNegativeOccurrence(spanText: string, sourceText: string): boolean {
  const text = spanText.trim();
  if (!text) return false;
  const source = fold(sourceText, true);
  for (const match of source.matchAll(numberPattern(text))) {
    const before = source.slice(0, match.index);
    const after = source.slice(match.index + match[0].length);
    const stripped = before.replace(SIGN_STRIP_TAIL, '');
    const last = stripped.at(-1);
    if ((last === '-' || last === '−') && !/[\p{L}\p{N}]/u.test(stripped.at(-2) ?? '')) return true;
    if (PAREN_OPEN_TAIL.test(before) && PAREN_CLOSE_HEAD.test(after)) return true;
  }
  return false;
}

type Reading = { status: string; value: string | null; reason?: string };
type MoneyLine = { quantity: Reading; unitPrice: Reading; amount: Reading };
const ambiguous = (reading: Reading): Reading => ({ ...reading, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });

function moneyMatches(source: string, text: string | undefined) {
  if (!text) return [];
  const negative = /^(?:-|−)(.*)$|^\((.*)\)$/u.exec(text);
  const unsigned = (negative?.[1] ?? negative?.[2])?.trim();
  const forms = unsigned ? [`-${unsigned}`, `−${unsigned}`, `(${unsigned})`] : [text];
  return forms.flatMap((form) => [...source.matchAll(numberPattern(form))]);
}

function moneyRows(raw: InvoiceParsedV2['lines'][number], sourceText: string) {
  const description = fold(raw.description?.text.trim() ?? '', true);
  return sourceText.split(/\r?\n/u).flatMap((sourceLine) => {
    const source = fold(sourceLine, true);
    const start = source.indexOf(description);
    if (start < 0) return [];
    const after = start + description.length;
    const matches = (text: string | undefined) => moneyMatches(source, text).filter((m) => m.index >= after);
    const prices = matches(raw.unitPrice?.text.trim());
    const amounts = matches(raw.amount?.text.trim());
    // shortcut: wrapped rows have no same-line money evidence; keep their existing review behavior.
    return prices.length || amounts.length ? [{ prices, amounts }] : [];
  });
}

function canReviewMoney(raw: InvoiceParsedV2['lines'][number], line: MoneyLine): boolean {
  return (
    line.unitPrice.status === 'VERIFIED' &&
    Boolean(raw.description?.text.trim()) &&
    Boolean(raw.unitPrice?.text.trim()) &&
    raw.unitPrice?.text.trim() !== raw.amount?.text.trim()
  );
}

export function applyMoneyRoleEvidence(
  raw: InvoiceParsedV2['lines'][number],
  line: MoneyLine,
  sourceText: string,
): void {
  if (!canReviewMoney(raw, line)) return;
  const amount = raw.amount?.text.trim();
  const rows = moneyRows(raw, sourceText);
  if (rows.length === 0) return;
  if (!amount && line.quantity.status === 'VERIFIED' && line.quantity.value === '1') return;
  if (rows.some(({ prices, amounts }) => prices.some((p) => amounts.some((a) => p.index + p[0].length <= a.index))))
    return;
  line.unitPrice = ambiguous(line.unitPrice);
  if (amount && line.amount.status === 'VERIFIED' && rows.every(({ amounts }) => amounts.length === 0))
    line.amount = ambiguous(line.amount);
}
