import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { fold } from '../invocation/text-fold.policy';

type Reading = { status: string; value: string | null; reason?: string };
type MoneyLine = { quantity: Reading; unitPrice: Reading; amount: Reading };
const ambiguous = (reading: Reading): Reading => ({ ...reading, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });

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
  for (const sourceLine of sourceText.split(/\r?\n/u)) {
    const source = fold(sourceLine, true);
    const start = source.indexOf(description);
    if (start < 0) continue;
    const after = start + description.length;
    const matches = (text: string | undefined) =>
      text ? [...source.matchAll(numberPattern(text))].filter((match) => match.index >= after) : [];
    const prices = matches(price);
    const amounts = matches(amount);
    // shortcut: wrapped rows have no same-line money evidence; keep their existing review behavior.
    if (prices.length === 0 && amounts.length === 0) continue;
    if (!amount) {
      if (line.quantity.status !== 'VERIFIED' || line.quantity.value !== '1')
        line.unitPrice = ambiguous(line.unitPrice);
    } else if (!prices.some((p) => amounts.some((a) => p.index + p[0].length <= a.index))) {
      line.unitPrice = ambiguous(line.unitPrice);
      if (line.amount.status === 'VERIFIED' && amounts.length === 0) line.amount = ambiguous(line.amount);
    }
  }
}
