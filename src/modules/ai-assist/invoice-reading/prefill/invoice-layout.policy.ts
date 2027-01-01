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
  quantityNeedsCheck?: boolean;
  unitPrice?: { amount: string; currency: string; derived: boolean; needsCheck?: boolean };
  unitPriceBlank?: boolean;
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

const YEAR_MONTH_RE = /^\d{4}-\d{2}$/;
const ISO_RANGE_RE = /(\d{4}-\d{2}-\d{2})\s*(?:[-–—]|\.\.|to|đến)\s*(\d{4}-\d{2}-\d{2})/i;
const DMY_RANGE_RE =
  /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*(?:[-–—]|\.\.|to|đến(?:\s+ngày)?)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/i;
const MON_RANGE_RE =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?\s*(?:[-–—]|\.\.|to)\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?/i;
const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function inclusiveUtcDays(startUtc: number, endUtc: number): number | null {
  if (!Number.isFinite(startUtc) || !Number.isFinite(endUtc) || endUtc < startUtc) return null;
  return Math.round((endUtc - startUtc) / 86_400_000) + 1;
}

/** Parses a date range in `period` and returns inclusive day count, or null if not a date range. */
export function periodDurationDays(period: string | null): number | null {
  if (!period) return null;
  const iso = ISO_RANGE_RE.exec(period);
  if (iso) return inclusiveUtcDays(Date.parse(`${iso[1]}T00:00:00Z`), Date.parse(`${iso[2]}T00:00:00Z`));

  const dmy = DMY_RANGE_RE.exec(period);
  if (dmy) {
    const year = Number(dmy[6] ?? dmy[3] ?? 2026);
    const startYear = Number(dmy[3] ?? year);
    return inclusiveUtcDays(
      Date.UTC(startYear, Number(dmy[2]) - 1, Number(dmy[1])),
      Date.UTC(year, Number(dmy[5]) - 1, Number(dmy[4])),
    );
  }

  const mon = MON_RANGE_RE.exec(period);
  if (mon) {
    const year = Number(mon[6] ?? mon[3] ?? 2026);
    const startYear = Number(mon[3] ?? year);
    return inclusiveUtcDays(
      Date.UTC(startYear, MONTHS[mon[1].toLowerCase()], Number(mon[2])),
      Date.UTC(year, MONTHS[mon[4].toLowerCase()], Number(mon[5])),
    );
  }
  return null;
}

const isEarlierPeriod = (period: string | null, primary: string | null) =>
  primary !== null && period !== null && YEAR_MONTH_RE.test(period) && YEAR_MONTH_RE.test(primary) && period < primary;

function isShortPeriod(period: string | null): boolean {
  const days = periodDurationDays(period);
  return days !== null && days > 0 && days < 28;
}

function isValidPlanLine(line: ReadingLine): boolean {
  const qty = positiveIntOf(line.quantity.value);
  const amt = parseDecimal(line.amount.value);
  return qty !== undefined && amt !== null && amt.greaterThan(0);
}

const isTaxLine = (line: ReadingLine, desc: string, ctx: LineClassificationContext) =>
  desc !== '' && TAX_TERMS.test(desc) && isTaxArithmeticMatch(line, ctx);

const isProrationLine = (line: ReadingLine, desc: string) =>
  (desc !== '' && PRORATION_TERMS.test(desc)) || isShortPeriod(line.period.value);

/** Classifies a single extracted invoice line in SPEC §3.7.2 priority order (preserving Vietnamese diacritics). */
export function classifyLine(line: ReadingLine, ctx: LineClassificationContext): LineKind {
  const desc = line.description.value ? fold(line.description.value, true) : '';
  if (isTaxLine(line, desc, ctx)) return 'TAX';
  if (desc !== '' && DISCOUNT_TERMS.test(desc)) return 'DISCOUNT';
  if (isCreditLine(line, desc)) return 'CREDIT';
  if (isEarlierPeriod(line.period.value, ctx.primaryPeriod)) return 'ADJUSTMENT';
  if (isProrationLine(line, desc)) return 'PRORATION';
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

function deriveUnitPrice(line: ReadingLine, currency: string): LayoutResult['unitPrice'] {
  if (line.unitPrice.value !== null)
    return {
      amount: line.unitPrice.value,
      currency,
      derived: false,
      needsCheck: line.unitPrice.status === 'NEEDS_CHECK',
    };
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
  if (!currency || planLines.some((l) => l.subscriptionLineId === undefined || !isValidPlanLine(l))) {
    return { mixed: true };
  }
  const prices = planLines.map((l) => deriveUnitPrice(l, currency));
  const firstPrice = prices[0];
  if (!firstPrice || prices.some((p) => !p)) {
    return { mixed: true };
  }
  const qtys = planLines.map((l) => positiveIntOf(l.quantity.value));
  if (qtys.some((q) => q === undefined)) return { mixed: true };
  const sum = qtys.reduce<number>((acc, q) => acc + (q ?? 0), 0);
  const quantityNeedsCheck = planLines.some((l) => l.quantity.status === 'NEEDS_CHECK');
  if (prices.some((p) => !p || !new Prisma.Decimal(p.amount).equals(firstPrice.amount))) {
    return { quantity: sum, quantityNeedsCheck, unitPriceBlank: true, mixed: true };
  }
  return {
    quantity: sum,
    quantityNeedsCheck,
    unitPrice: { ...firstPrice, needsCheck: prices.some((p) => p?.needsCheck) },
    mixed: false,
  };
}

function resolveTargetD2(
  planLines: readonly ReadingLine[],
  targetPlanName: string | null | undefined,
  currency: string | null,
) {
  if (!targetPlanName) return { mixed: true };
  const foldedTarget = fold(targetPlanName, true);
  const matches = planLines.filter((l) => {
    if (l.description.reason === 'AMBIGUOUS') return false;
    const d = l.description.value ? fold(l.description.value, true) : '';
    return d !== '' && (d.includes(foldedTarget) || foldedTarget.includes(d));
  });
  if (matches.length !== 1) return { mixed: true };
  const [only] = matches;
  if (!isValidPlanLine(only)) return { mixed: false };
  return {
    quantity: positiveIntOf(only.quantity.value),
    quantityNeedsCheck: only.quantity.status === 'NEEDS_CHECK',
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
): Pick<LayoutResult, 'quantity' | 'quantityNeedsCheck' | 'unitPrice' | 'unitPriceBlank'> {
  if (planLines.length === 1) {
    const [only] = planLines;
    if (!isValidPlanLine(only)) return {};
    return {
      quantity: positiveIntOf(only.quantity.value),
      quantityNeedsCheck: only.quantity.status === 'NEEDS_CHECK',
      unitPrice: currency ? deriveUnitPrice(only, currency) : undefined,
    };
  }
  if (planLines.length >= 2) {
    const d2: {
      quantity?: number;
      quantityNeedsCheck?: boolean;
      unitPrice?: LayoutResult['unitPrice'];
      unitPriceBlank?: boolean;
      mixed: boolean;
    } =
      target.kind === 'SUBSCRIPTION'
        ? resolveSubscriptionD2(planLines, currency)
        : resolveTargetD2(planLines, target.targetPlanName, currency);
    if (d2.mixed) addIf(reasons, 'MIXED_LINES');
    return {
      quantity: d2.quantity,
      quantityNeedsCheck: d2.quantityNeedsCheck,
      unitPrice: d2.unitPrice,
      unitPriceBlank: d2.unitPriceBlank,
    };
  }
  if (prorationLines.length > 0) {
    const [first] = prorationLines;
    if (target.kind === 'SUBSCRIPTION') addIf(warnings, 'SEAT_PURCHASE_LIKELY');
    return {
      quantity: positiveIntOf(first.quantity.value),
      quantityNeedsCheck: first.quantity.status === 'NEEDS_CHECK',
      unitPrice:
        currency && first.unitPrice.value !== null
          ? {
              amount: first.unitPrice.value,
              currency,
              derived: false,
              needsCheck: first.unitPrice.status === 'NEEDS_CHECK',
            }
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
  const { quantity, quantityNeedsCheck, unitPrice, unitPriceBlank } = resolveQuantityAndPrice(
    planLines,
    prorationLines,
    target,
    ctx.currency,
    reasons,
    warnings,
  );
  return { layout, classified, quantity, quantityNeedsCheck, unitPrice, unitPriceBlank, reasons, warnings };
}
