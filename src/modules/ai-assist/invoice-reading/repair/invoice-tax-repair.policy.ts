import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { fold, stripMarks } from '../../invocation/text-fold.policy';
import { AGGREGATE_TAX_LABEL, numberPattern } from '../invoice-money-role.policy';
import { samePrintedNumber } from './invoice-row.policy';

const CURRENCY_SUFFIX = new Set([
  ...Intl.supportedValuesOf('currency').map((c) => c.toLowerCase()),
  'vnđ',
  'đ',
  '₫',
  '$',
  '€',
  '£',
]);

function stripTrailingTaxAmount(label: string, amountText: string): string | null {
  const trimmed = label.trim();
  const amount = amountText.trim();
  if (!trimmed || !amount) return null;
  const parts = trimmed.split(/\s+/u);
  let end = parts.length;
  while (end > 1 && CURRENCY_SUFFIX.has(fold(parts[end - 1], true))) {
    end -= 1;
  }
  const withoutCurrency = parts.slice(0, end).join(' ');
  const escaped = amount.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const match = new RegExp(`(?:^|[\\s:\\-–—])${escaped}$`, 'u').exec(withoutCurrency);
  if (!match) return null;
  const head = withoutCurrency
    .slice(0, match.index)
    .replace(/[\s:：;,\-–—]+$/u, '')
    .trim();
  return head !== '' && head !== trimmed ? head : null;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

function containsWordTerm(normLine: string, normTerm: string): boolean {
  if (!normTerm) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(normTerm)}(?![\\p{L}\\p{N}])`, 'u').test(normLine);
}

type RawTaxLine = {
  label: { text: string } | null;
  rate: { text: string } | null;
  amount: { text: string } | null;
};

function taxLinesOf(header: InvoiceParsedV2['header']): RawTaxLine[] {
  return 'taxLines' in header && Array.isArray(header.taxLines) ? header.taxLines : [];
}

function isSingleTaxLineOnly(line: string, taxTotalText: string, taxLines: readonly RawTaxLine[]): boolean {
  const foldedLine = fold(line, true);
  if ([...foldedLine.matchAll(numberPattern(taxTotalText))].length !== 1) return false;
  const normLine = stripMarks(foldedLine);
  if (AGGREGATE_TAX_LABEL.test(normLine)) return false;
  const matched = taxLines.filter((t) => {
    const label = t.label?.text.trim();
    return Boolean(label) && containsWordTerm(normLine, stripMarks(fold(label ?? '', true)));
  });
  return matched.length === 1 && samePrintedNumber(matched[0].amount?.text, taxTotalText);
}

function repairTaxLabels(taxLines: RawTaxLine[], repaired: Map<string, string | null>): void {
  for (const [index, line] of taxLines.entries()) {
    const labelText = line.label?.text;
    const amountText = line.amount?.text;
    if (!labelText || !amountText) continue;
    const stripped = stripTrailingTaxAmount(labelText, amountText);
    if (stripped === null) continue;
    repaired.set(`taxLines.${index}.label`, labelText);
    line.label = { text: stripped };
  }
}

export function repairTaxHeader(
  header: InvoiceParsedV2['header'],
  sourceText: string,
  repaired: Map<string, string | null>,
): void {
  const taxLines = taxLinesOf(header);
  repairTaxLabels(taxLines, repaired);
  const taxTotalText = header.taxTotal?.text.trim();
  if (taxLines.length < 2 || !taxTotalText) return;
  const pattern = numberPattern(taxTotalText);
  const matchingLines = sourceText.split(/\r?\n/u).filter((line) => pattern.test(fold(line, true)));
  if (matchingLines.length === 0) return;
  if (matchingLines.every((line) => isSingleTaxLineOnly(line, taxTotalText, taxLines))) {
    repaired.set('taxTotal', header.taxTotal!.text);
    header.taxTotal = null;
  }
}
