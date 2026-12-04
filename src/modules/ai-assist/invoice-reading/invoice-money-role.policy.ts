import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { fold } from '../invocation/text-fold.policy';

type Reading = { status: string; value: string | null; reason?: string };
type MoneyLine = { quantity: Reading; unitPrice: Reading; amount: Reading };
const ambiguous = (reading: Reading): Reading => ({ ...reading, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });

function moneyMatches(source: string, text: string | undefined, numberPattern: (text: string) => RegExp) {
  if (!text) return [];
  const negative = /^(?:-|−)(.*)$|^\((.*)\)$/u.exec(text);
  const unsigned = (negative?.[1] ?? negative?.[2])?.trim();
  const forms = unsigned ? [`-${unsigned}`, `−${unsigned}`, `(${unsigned})`] : [text];
  return forms.flatMap((form) => [...source.matchAll(numberPattern(form))]);
}

function moneyRows(raw: InvoiceParsedV2['lines'][number], sourceText: string, numberPattern: (text: string) => RegExp) {
  const description = fold(raw.description?.text.trim() ?? '', true);
  return sourceText.split(/\r?\n/u).flatMap((sourceLine) => {
    const source = fold(sourceLine, true);
    const start = source.indexOf(description);
    if (start < 0) return [];
    const after = start + description.length;
    const matches = (text: string | undefined) =>
      moneyMatches(source, text, numberPattern).filter((m) => m.index >= after);
    const prices = matches(raw.unitPrice?.text.trim());
    const amounts = matches(raw.amount?.text.trim());
    // shortcut: wrapped rows have no same-line money evidence; keep their existing review behavior.
    return prices.length || amounts.length ? [{ prices, amounts }] : [];
  });
}

export function applyMoneyRoleEvidence(
  raw: InvoiceParsedV2['lines'][number],
  line: MoneyLine,
  sourceText: string,
  numberPattern: (text: string) => RegExp,
): void {
  const description = fold(raw.description?.text.trim() ?? '', true);
  const price = raw.unitPrice?.text.trim();
  const amount = raw.amount?.text.trim();
  if (line.unitPrice.status !== 'VERIFIED' || !description || !price || price === amount) return;
  const rows = moneyRows(raw, sourceText, numberPattern);
  if (rows.length === 0) return;
  if (!amount && line.quantity.status === 'VERIFIED' && line.quantity.value === '1') return;
  if (rows.some(({ prices, amounts }) => prices.some((p) => amounts.some((a) => p.index + p[0].length <= a.index))))
    return;
  line.unitPrice = ambiguous(line.unitPrice);
  if (amount && line.amount.status === 'VERIFIED' && rows.every(({ amounts }) => amounts.length === 0))
    line.amount = ambiguous(line.amount);
}
