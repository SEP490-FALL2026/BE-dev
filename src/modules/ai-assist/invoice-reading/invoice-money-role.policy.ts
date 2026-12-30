import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { Prisma } from '../../../generated/prisma/client';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import { numberIndexOf, numberPattern, type NumberIndex } from './invoice-number.policy';

const SIGN_STRIP_TAIL = /(?:\s|đ|₫|vnđ|vnd|\$|€)+$/gu;
const PAREN_OPEN_TAIL = /\((?:\s|đ|₫|vnđ|vnd|\$|€)*$/u;
const PAREN_CLOSE_HEAD = /^(?:\s|đ|₫|vnđ|vnd|\$|€)*\)/u;
const ISO_CODES = new Set(Intl.supportedValuesOf('currency'));
const PAREN_DECORATOR_OPEN = /\(([^()\d]*)$/u;
const PAREN_DECORATOR_CLOSE = /^([^()\d]*)\)/u;
const PAREN_CURRENCY_SYMBOL_RE = /US\$|[$€£₫¥]/gu;
const SIGN_WINDOW = 64;

function isAllInIsoParens(text: string, sourceText: string, numberIndex?: NumberIndex): boolean {
  const raw = sourceText
    .normalize('NFKC')
    .replace(/[\uFE00-\uFE0F]/gu, '')
    .replace(/\p{Cf}/gu, ' ')
    .replace(/\s+/gu, ' ');
  const folded = fold(raw, true);
  if (raw.length !== folded.length) return false;
  const matches = (numberIndex ?? numberIndexOf(sourceText)).matchesOf(text);
  if (matches.length === 0) return false;
  return matches.every((match) => {
    const end = match.index + match.length;
    const open = PAREN_DECORATOR_OPEN.exec(raw.slice(Math.max(0, match.index - SIGN_WINDOW), match.index));
    const close = PAREN_DECORATOR_CLOSE.exec(raw.slice(end, Math.min(raw.length, end + SIGN_WINDOW)));
    if (!open || !close) return false;
    const around = `${open[1]} ${close[1]}`;
    if (around.trim() === '') return false;
    const tokens = around.replace(PAREN_CURRENCY_SYMBOL_RE, ' ').trim().split(/\s+/u).filter(Boolean);
    return tokens.length === 0 || (tokens.length === 1 && ISO_CODES.has(tokens[0]));
  });
}

const DASH_RULE_RE = /[-−]{3,}/gu;
const DASH_CELL_RE = /(?<=^|\|)([ \t]*)[-−]([ \t]*)(?=\||$)/gu;

/** Thay bằng khoảng trắng: chuỗi từ ba gạch trở lên; gạch đứng một mình giữa hai dấu `|`, hoặc giữa `|` và đầu, cuối dòng. Tab và khoảng trắng KHÔNG phải mốc ô. */
export function withoutDashCells(sourceText: string): string {
  return sourceText
    .split(/(\r?\n)/u)
    .map((part, idx) =>
      idx % 2 === 1 ? part : part.replace(DASH_RULE_RE, (m) => ' '.repeat(m.length)).replace(DASH_CELL_RE, '$1 $2'),
    )
    .join('');
}

export function hasNegativeOccurrence(spanText: string, sourceText: string, numberIndex?: NumberIndex): boolean {
  const text = spanText.trim();
  if (!text) return false;
  const cleanedSource = withoutDashCells(sourceText);
  const effectiveIndex = cleanedSource === sourceText ? numberIndex : undefined;
  const source = fold(cleanedSource, true);
  const matches = (effectiveIndex ?? numberIndexOf(cleanedSource)).matchesOf(text);
  for (const match of matches) {
    const end = match.index + match.length;
    const before = source.slice(Math.max(0, match.index - SIGN_WINDOW), match.index);
    const after = source.slice(end, Math.min(source.length, end + SIGN_WINDOW));
    const stripped = before.replace(SIGN_STRIP_TAIL, '');
    const last = stripped.at(-1);
    if ((last === '-' || last === '−') && !/[\p{L}\p{N}]/u.test(stripped.at(-2) ?? '')) return true;
    if (PAREN_OPEN_TAIL.test(before) && PAREN_CLOSE_HEAD.test(after)) return true;
  }
  return isAllInIsoParens(text, cleanedSource, effectiveIndex);
}

type Reading = { status: string; value: string | null; reason?: string };
type MoneyLine = { quantity: Reading; unitPrice: Reading; amount: Reading };
const ambiguous = (reading: Reading): Reading => ({ ...reading, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });

const NEGATIVE_SYMBOLS = ['€', '$', '£', '₫', 'đ', 'vnđ'] as const;

function moneyMatches(source: string, text: string | undefined) {
  if (!text) return [];
  const negative = /^(?:-|−)(.*)$|^\((.*)\)$/u.exec(text);
  const unsigned = (negative?.[1] ?? negative?.[2])?.trim();
  const forms = unsigned
    ? [
        `-${unsigned}`,
        `−${unsigned}`,
        `(${unsigned})`,
        ...NEGATIVE_SYMBOLS.flatMap((symbol) => [`(${unsigned}${symbol})`, `(${unsigned} ${symbol})`]),
      ]
    : [text];
  return forms.flatMap((form) => [...source.matchAll(numberPattern(form))]);
}

const PLAIN_INT_1_TO_5 = /^\d{1,5}$/u;

function moneyRows(raw: InvoiceParsedV2['lines'][number], sourceText: string) {
  const description = fold(raw.description?.text.trim() ?? '', true);
  return sourceText.split(/\r?\n/u).flatMap((sourceLine) => {
    const source = fold(sourceLine, true);
    const start = source.indexOf(description);
    if (start < 0) return [];
    const after = start + description.length;
    const allPrices = moneyMatches(source, raw.unitPrice?.text.trim());
    const allAmounts = moneyMatches(source, raw.amount?.text.trim());
    const prices = allPrices.filter((m) => m.index >= after);
    const amounts = allAmounts.filter((m) => m.index >= after);
    const quantities = raw.quantity?.text.trim() ? [...source.matchAll(numberPattern(raw.quantity.text.trim()))] : [];
    // shortcut: wrapped rows have no same-line money evidence; keep their existing review behavior.
    return prices.length || amounts.length ? [{ prices, amounts, allPrices, allAmounts, quantities }] : [];
  });
}

const verifiedValue = (r: Reading): string | null => (r.status === 'VERIFIED' ? r.value : null);

function hasMultiplicationProof(
  raw: InvoiceParsedV2['lines'][number],
  line: MoneyLine,
  rows: ReadonlyArray<{ allPrices: unknown[]; allAmounts: unknown[]; quantities: unknown[] }>,
): boolean {
  const qty = verifiedValue(line.quantity);
  const price = verifiedValue(line.unitPrice);
  const amount = verifiedValue(line.amount);
  if (qty === null || price === null || amount === null) return false;
  const rawQty = raw.quantity?.text.trim() ?? '';
  const rawPrice = raw.unitPrice?.text.trim() ?? '';
  if (!PLAIN_INT_1_TO_5.test(rawQty) || PLAIN_INT_1_TO_5.test(rawPrice)) return false;
  if (!new Prisma.Decimal(qty).times(price).equals(amount)) return false;
  return rows.some((row) => row.quantities.length > 0 && row.allPrices.length > 0 && row.allAmounts.length > 0);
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
  if (hasMultiplicationProof(raw, line, rows)) return;
  line.unitPrice = ambiguous(line.unitPrice);
  if (amount && line.amount.status === 'VERIFIED' && rows.every(({ amounts }) => amounts.length === 0))
    line.amount = ambiguous(line.amount);
}

export const AGGREGATE_TAX_LABEL =
  /(?<![\p{L}\p{N}])(?:tong thue|tong tien thue|cong tien thue|tong cong thue|total tax|tax total|vat total|total vat)(?![\p{L}\p{N}])/u;

export function minorStepOf(currency: string | null): Prisma.Decimal {
  if (!currency) return new Prisma.Decimal('0.01');
  try {
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
    return new Prisma.Decimal(10).pow(-(digits ?? 2));
  } catch {
    return new Prisma.Decimal('0.01');
  }
}

export function taxSumOf(taxLines: ReadonlyArray<{ amount: { value: string | null } }>): Prisma.Decimal | null {
  if (taxLines.length === 0 || taxLines.some((t) => t.amount.value === null)) return null;
  return taxLines.reduce((sum, t) => sum.plus(t.amount.value!), new Prisma.Decimal(0));
}

export function taxChecksOf(
  taxLines: ReadonlyArray<{ rate: { value: string | null }; amount: { value: string | null } }>,
  subtotal: { value: string | null },
  taxTotal: { value: string | null },
  lineCount: number,
  currency: string | null,
): Array<'TAX_TOTAL_MISMATCH' | 'TAX_RATE_MISMATCH'> {
  const result: Array<'TAX_TOTAL_MISMATCH' | 'TAX_RATE_MISMATCH'> = [];
  const sum = taxSumOf(taxLines);
  if (sum !== null && taxTotal.value !== null && !sum.equals(taxTotal.value)) result.push('TAX_TOTAL_MISMATCH');
  if (taxLines.length === 1 && subtotal.value !== null) {
    const [only] = taxLines;
    if (only.rate.value !== null && only.amount.value !== null) {
      const expected = new Prisma.Decimal(subtotal.value).times(only.rate.value).div(100);
      const tolerance = minorStepOf(currency).times(Math.max(1, lineCount));
      if (expected.minus(only.amount.value).abs().greaterThan(tolerance)) result.push('TAX_RATE_MISMATCH');
    }
  }
  return result;
}

type ArithmeticLine = {
  quantity: { value: string | null };
  unitPrice: { value: string | null };
  amount: { value: string | null };
};

export function lineMismatch(line: ArithmeticLine): boolean {
  const { quantity, unitPrice, amount } = line;
  return (
    quantity.value !== null &&
    unitPrice.value !== null &&
    amount.value !== null &&
    !new Prisma.Decimal(quantity.value).times(unitPrice.value).equals(amount.value)
  );
}

export function subtotalMismatch(lines: ReadonlyArray<ArithmeticLine>, subtotal: { value: string | null }): boolean {
  if (subtotal.value === null || lines.length === 0) return false;
  const amounts = lines.flatMap((line) => (line.amount.value === null ? [] : [line.amount.value]));
  if (amounts.length !== lines.length) return false;
  return !amounts.reduce((sum, value) => sum.plus(value), new Prisma.Decimal(0)).equals(subtotal.value);
}

const TOTAL_INCLUDES_TAX = /(?<!\bnot )\b(?:incl\.|including) gst\b/u;

export function totalLineIncludesTax(sourceText: string, totalText: string | null | undefined): boolean {
  const trimmed = totalText?.trim();
  if (!trimmed) return false;
  const pattern = numberPattern(trimmed);
  return sourceText.split(/\r?\n/u).some((line) => {
    const folded = fold(line, true);
    return TOTAL_INCLUDES_TAX.test(folded) && pattern.test(folded);
  });
}

export function totalMismatch(
  subtotal: { value: string | null },
  tax: { value: string | null },
  taxLines: ReadonlyArray<{ amount: { value: string | null } }>,
  total: { value: string | null },
  totalIncludesTax = false,
): boolean {
  const effectiveTax = tax.value ?? taxSumOf(taxLines)?.toFixed() ?? null;
  if (subtotal.value === null || effectiveTax === null || total.value === null) return false;
  if (totalIncludesTax && new Prisma.Decimal(subtotal.value).equals(total.value)) return false;
  return !new Prisma.Decimal(subtotal.value).plus(effectiveTax).equals(total.value);
}

export function removeAggregateTaxLine<T extends { label: { value: string | null }; amount: { value: string | null } }>(
  taxLines: T[],
  taxTotal: string | null,
): void {
  if (taxLines.length < 3 || taxLines.some((t) => t.amount.value === null)) return;
  const sum = taxLines.reduce((acc, t) => acc.plus(t.amount.value!), new Prisma.Decimal(0));
  const matches = taxLines.flatMap((line, index) => {
    const label = line.label.value ? stripMarks(fold(line.label.value, true)) : '';
    const amount = new Prisma.Decimal(line.amount.value!);
    return AGGREGATE_TAX_LABEL.test(label) &&
      amount.greaterThan(0) &&
      (taxTotal === null || amount.equals(taxTotal)) &&
      amount.times(2).equals(sum)
      ? [index]
      : [];
  });
  if (matches.length === 1) taxLines.splice(matches[0], 1);
}
