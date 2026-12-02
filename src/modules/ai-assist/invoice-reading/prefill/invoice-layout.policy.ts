import { Prisma } from '../../../../generated/prisma/client';
import { fold } from '../../invocation/text-fold.policy';
import type { invoiceFieldsSchema } from '../invoice-span.policy';
import type { InvoiceLayout, LineKind, PrefillReason, PrefillWarning } from './invoice-prefill.types';

type ReadingLine = ReturnType<typeof invoiceFieldsSchema.parse>['lines'][number];

export interface LineClassificationContext {
  subtotal: string | null;
  taxTotal: string | null;
  total: string | null;
  taxLineAmounts: readonly string[];
  primaryPeriod: string | null;
  cycleMonths: number | null;
}

export interface LayoutTargetContext {
  kind: 'REQUEST' | 'SUBSCRIPTION' | 'LICENSE_LOT';
  targetPlanName?: string | null;
}

export interface LayoutResult {
  layout: InvoiceLayout[];
  classified: Array<{ line: ReadingLine; kind: LineKind }>;
  quantity?: number;
  unitPrice?: { amount: string; currency: string; derived: boolean };
  reasons: PrefillReason[];
  warnings: PrefillWarning[];
}

// Word boundary using Unicode letter/number classes so Vietnamese diacritics are preserved (R2-C1).
const WORD_START = '(?<![\\p{L}\\p{N}])';
const WORD_END = '(?![\\p{L}\\p{N}])';
const wordRegex = (terms: readonly string[]) => new RegExp(`${WORD_START}(?:${terms.join('|')})${WORD_END}`, 'u');

const TAX_TERMS = wordRegex(['thuế', 'gtgt', 'vat', 'gst', 'pst', 'tax', 'sales\\s+tax']);
const CREDIT_TERMS = wordRegex(['credit', 'refund', 'hoàn\\s+tiền', 'unused\\s+time']);
const DISCOUNT_TERMS = wordRegex(['discount', 'promo', 'coupon', 'giảm\\s+giá', 'chiết\\s+khấu']);
const PRORATION_TERMS = wordRegex(['prorat\\p{L}*', 'remaining\\s+time', 'partial\\s+month', 'tính\\s+theo\\s+ngày']);
const USAGE_TERMS = wordRegex(['minutes', 'storage', 'metered', 'usage', 'gib']);
const USAGE_GB = /\d+\s*gb(?![\p{L}\p{N}])/u;

function parseDecimal(value: string | null): Prisma.Decimal | null {
  if (value === null) return null;
  try {
    return new Prisma.Decimal(value);
  } catch {
    return null;
  }
}

function positiveIntOf(value: string | null): number | undefined {
  const dec = parseDecimal(value);
  return dec !== null && dec.isInteger() && dec.greaterThan(0) ? Number(dec.toFixed(0)) : undefined;
}

function isTaxArithmeticMatch(line: ReadingLine, ctx: LineClassificationContext): boolean {
  if (line.quantity.value !== null || line.unitPrice.value !== null) return false;
  const amount = parseDecimal(line.amount.value);
  if (amount === null || amount.lessThanOrEqualTo(0)) return false;
  if (ctx.taxLineAmounts.some((a) => parseDecimal(a)?.equals(amount))) return true;
  if (ctx.taxTotal !== null && parseDecimal(ctx.taxTotal)?.equals(amount)) return true;
  const sub = parseDecimal(ctx.subtotal);
  const tot = parseDecimal(ctx.total);
  return sub !== null && tot !== null && sub.plus(amount).equals(tot);
}

function isUsageLine(line: ReadingLine, desc: string): boolean {
  const qty = parseDecimal(line.quantity.value);
  if (qty !== null && !qty.isInteger()) return true;
  return desc !== '' && (USAGE_TERMS.test(desc) || USAGE_GB.test(desc));
}

function isCreditLine(line: ReadingLine, desc: string): boolean {
  const amount = parseDecimal(line.amount.value);
  return (amount !== null && amount.lessThan(0)) || (desc !== '' && CREDIT_TERMS.test(desc));
}

const isEarlierPeriod = (period: string | null, primary: string | null) =>
  primary !== null && period !== null && period < primary;

/** Classifies a single extracted invoice line in SPEC §3.7.2 priority order (preserving Vietnamese diacritics). */
export function classifyLine(line: ReadingLine, ctx: LineClassificationContext): LineKind {
  const desc = line.description.value ? fold(line.description.value, true) : '';
  if (desc && TAX_TERMS.test(desc) && isTaxArithmeticMatch(line, ctx)) return 'TAX';
  if (isCreditLine(line, desc)) return 'CREDIT';
  if (desc && DISCOUNT_TERMS.test(desc)) return 'DISCOUNT';
  if (isEarlierPeriod(line.period.value, ctx.primaryPeriod)) return 'ADJUSTMENT';
  if (desc && PRORATION_TERMS.test(desc)) return 'PRORATION';
  if (isUsageLine(line, desc)) return 'USAGE';
  return 'PLAN';
}

function minorScaleOf(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

function deriveUnitPrice(
  line: ReadingLine,
  currency: string,
): { amount: string; currency: string; derived: boolean } | undefined {
  if (line.unitPrice.value !== null) return { amount: line.unitPrice.value, currency, derived: false };
  const qty = parseDecimal(line.quantity.value);
  const amt = parseDecimal(line.amount.value);
  if (qty === null || amt === null || qty.lessThanOrEqualTo(0)) return undefined;
  const unit = amt.div(qty);
  const rounded = unit.toDecimalPlaces(minorScaleOf(currency), Prisma.Decimal.ROUND_HALF_UP);
  return unit.equals(rounded) ? { amount: rounded.toFixed(), currency, derived: true } : undefined;
}

function primaryPeriodOf(lines: readonly ReadingLine[]): string | null {
  const periods = lines.map((l) => l.period.value).filter((p): p is string => p !== null);
  return periods.sort().at(-1) ?? null;
}

function resolveSubscriptionD2(planLines: readonly ReadingLine[], currency: string | null) {
  if (!currency || planLines.some((l) => l.subscriptionLineId === undefined)) return { mixed: true };
  const prices = planLines.map((l) => deriveUnitPrice(l, currency));
  const firstPrice = prices[0];
  if (!firstPrice || prices.some((p) => !p || !new Prisma.Decimal(p.amount).equals(firstPrice.amount))) {
    return { mixed: true };
  }
  const qtys = planLines.map((l) => positiveIntOf(l.quantity.value));
  if (qtys.some((q) => q === undefined)) return { mixed: true };
  const sum = qtys.reduce<number>((acc, q) => acc + (q ?? 0), 0);
  return { quantity: sum, unitPrice: firstPrice, mixed: false };
}

function resolveTargetD2(
  planLines: readonly ReadingLine[],
  targetPlanName: string | null | undefined,
  currency: string | null,
) {
  if (!targetPlanName) return { mixed: true };
  const foldedTarget = fold(targetPlanName, true);
  const matches = planLines.filter((l) => {
    const d = l.description.value ? fold(l.description.value, true) : '';
    return d !== '' && (d.includes(foldedTarget) || foldedTarget.includes(d));
  });
  if (matches.length !== 1) return { mixed: true };
  const [only] = matches;
  return {
    quantity: positiveIntOf(only.quantity.value),
    unitPrice: currency ? deriveUnitPrice(only, currency) : undefined,
    mixed: false,
  };
}

function addIf<T>(list: T[], item: T): void {
  if (!list.includes(item)) list.push(item);
}

function collectLayoutTags(
  classified: ReadonlyArray<{ line: ReadingLine; kind: LineKind }>,
  currency: string | null,
  hasHeaderTax: boolean,
): { layout: InvoiceLayout[]; reasons: PrefillReason[] } {
  const layout: InvoiceLayout[] = [];
  const reasons: PrefillReason[] = [];
  const countOf = (kind: LineKind) => classified.filter((c) => c.kind === kind).length;
  const rules: Array<[boolean, InvoiceLayout, PrefillReason?]> = [
    [classified.length === 0, 'D0'],
    [countOf('PLAN') === 1, 'D1'],
    [countOf('PLAN') >= 2, 'D2'],
    [countOf('PRORATION') > 0, 'D3', 'PRORATION'],
    [countOf('CREDIT') > 0 || countOf('ADJUSTMENT') > 0, 'D4', 'CREDIT_LINES'],
    [countOf('DISCOUNT') > 0, 'D5', 'CREDIT_LINES'],
    [hasHeaderTax || countOf('TAX') > 0, 'D6'],
    [countOf('USAGE') > 0, 'D7', 'USAGE_LINES'],
    [currency !== null && currency !== 'VND', 'D8'],
  ];
  for (const [cond, tag, reason] of rules) {
    if (!cond) continue;
    addIf(layout, tag);
    if (reason) addIf(reasons, reason);
  }
  return { layout, reasons };
}

function resolveQuantityAndPrice(
  planLines: readonly ReadingLine[],
  prorationLines: readonly ReadingLine[],
  target: LayoutTargetContext,
  currency: string | null,
  reasons: PrefillReason[],
  warnings: PrefillWarning[],
): { quantity?: number; unitPrice?: { amount: string; currency: string; derived: boolean } } {
  if (planLines.length === 1) {
    const [only] = planLines;
    return {
      quantity: positiveIntOf(only.quantity.value),
      unitPrice: currency ? deriveUnitPrice(only, currency) : undefined,
    };
  }
  if (planLines.length >= 2) {
    const d2 =
      target.kind === 'SUBSCRIPTION'
        ? resolveSubscriptionD2(planLines, currency)
        : resolveTargetD2(planLines, target.targetPlanName, currency);
    if (d2.mixed) addIf(reasons, 'MIXED_LINES');
    return { quantity: d2.quantity, unitPrice: d2.unitPrice };
  }
  if (prorationLines.length > 0) {
    const [first] = prorationLines;
    if (target.kind === 'SUBSCRIPTION') addIf(warnings, 'SEAT_PURCHASE_LIKELY');
    return {
      quantity: positiveIntOf(first.quantity.value),
      unitPrice:
        currency && first.unitPrice.value !== null
          ? { amount: first.unitPrice.value, currency, derived: false }
          : undefined,
    };
  }
  return {};
}

/** Determines invoice layout set (D0-D8), quantity/unitPrice suggestion, reasons, and warnings (SPEC §3.7.2). */
export function layoutOf(
  lines: readonly ReadingLine[],
  target: LayoutTargetContext,
  ctx: Omit<LineClassificationContext, 'primaryPeriod'> & { currency: string | null; hasTax: boolean },
): LayoutResult {
  const primaryPeriod = primaryPeriodOf(lines);
  const classified = lines.map((line) => ({ line, kind: classifyLine(line, { ...ctx, primaryPeriod }) }));
  const { layout, reasons } = collectLayoutTags(classified, ctx.currency, ctx.hasTax);
  const warnings: PrefillWarning[] = [];
  const planLines = classified.filter((c) => c.kind === 'PLAN').map((c) => c.line);
  const prorationLines = classified.filter((c) => c.kind === 'PRORATION').map((c) => c.line);
  const { quantity, unitPrice } = resolveQuantityAndPrice(
    planLines,
    prorationLines,
    target,
    ctx.currency,
    reasons,
    warnings,
  );
  return { layout, classified, quantity, unitPrice, reasons, warnings };
}
