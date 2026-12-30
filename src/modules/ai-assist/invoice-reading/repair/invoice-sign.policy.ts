import { Prisma } from '../../../../generated/prisma/client';
import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold } from '../../invocation/text-fold.policy';
import { classifyOccurrencesInNormalized, normalizePreservingCase, stripSign } from '../invoice-number.policy';
import type { MoneyText, RepairMarks } from './invoice-repair.types';
import { currencyCodes, currencySymbols } from './invoice-source-format.policy';

const PAREN_GROUP_RE = /\([^()]*\)/gu;
const PCT_RE = /\d+(?:[.,]\d+)?\s*%/gu;
const DATE_RE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/gu;
const VI_DATE_RE = /ngày\s+\d{1,2}\s+tháng\s+\d{1,2}(?:\s+năm\s+\d{4})?/giu;
const LINE_SEQUENCE_RE = /^\s*\d{1,3}(?=\s+\p{L})/u;
const MONEY_NUM_SHAPE_RE = /\d{1,3}(?:[.,]\d{3})+|\d+[.,]\d{2}(?!\d)/u;
const RAW_MONEY_NUM_RE = /\d+(?:[.,]\d+)*/gu;
const LEFT_CURRENCY_SYMBOL_RE = /(?:[$€£₫¥]|(?<!\p{L})(?:vnđ|vnd|đ))\s*$/iu;
const RIGHT_CURRENCY_SYMBOL_RE = /^\s*(?:[$€£₫¥]|(?:vnđ|vnd|đ)(?!\p{L}))/iu;
const SPACE_GROUP_SEP_RE = /^[\u0020\u00a0\u202f]$/u;
const TARGET_AMOUNT_PATH_RE = /^(?:total|lines\.\d+\.amount)$/u;
const MAX_NUMBER_GROUPS = 6;
const SYMBOL_WINDOW = 64;
const PURE_DIGITS_RE = /^\d+$/u;
const THREE_DIGITS_RE = /^\d{3}$/u;
const THREE_DIGITS_DEC_RE = /^\d{3}[.,]\d{1,2}$/u;
const DOT_THOUSANDS_RE = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/u;
const COMMA_THOUSANDS_RE = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/u;
const SHORT_DECIMAL_RE = /^\d+[.,]\d{1,2}$/u;
const TWIN_TOLERANCE_RATE = new Prisma.Decimal('0.0005');
const ALLOWED_PAREN_SYMBOLS = new Set([...currencySymbols.keys()].map((k) => fold(k, true)));
const ISO_LOWER = new Set([...currencyCodes].map((c) => c.toLowerCase()));
const LOWER_WORDS_RE = /\p{L}{2,}/gu;

interface MoneySlot {
  path: string;
  get: () => { text: string } | null;
  set: (span: { text: string }) => void;
}

function taxLinesOf(header: InvoiceParsedV2['header']) {
  return 'taxLines' in header && Array.isArray(header.taxLines) ? header.taxLines : [];
}

function collectSlots(parsed: InvoiceParsedV2): MoneySlot[] {
  const { header, lines } = parsed;
  const taxLines = taxLinesOf(header);
  return [
    { path: 'subtotal', get: () => header.subtotal, set: (v) => (header.subtotal = v) },
    { path: 'taxTotal', get: () => header.taxTotal, set: (v) => (header.taxTotal = v) },
    { path: 'total', get: () => header.total, set: (v) => (header.total = v) },
    ...taxLines.map((t, i) => ({
      path: `taxLines.${i}.amount`,
      get: () => t.amount,
      set: (v: { text: string }) => (t.amount = v),
    })),
    ...lines.flatMap((l, i) => [
      { path: `lines.${i}.unitPrice`, get: () => l.unitPrice, set: (v: { text: string }) => (l.unitPrice = v) },
      { path: `lines.${i}.amount`, get: () => l.amount, set: (v: { text: string }) => (l.amount = v) },
    ]),
  ];
}

/** `flags` mặc định bỏ mọi chỗ in; `'u'` chỉ bỏ một chỗ (số lượng, thuế suất). */
function stripTerm(text: string, term: string | undefined, flags: 'u' | 'gu' = 'gu'): string {
  const trimmed = term?.trim() ?? '';
  if (!trimmed) return text;
  const escaped = escapeRegExp(fold(trimmed, true));
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, flags), ' ');
}

/** Các dòng hàng có mô tả in trên dòng chữ này (`outside` đã bỏ ngoặc). */
function itemsPrintedOn(outside: string, rawLines: InvoiceParsedV2['lines']): InvoiceParsedV2['lines'] {
  return rawLines.filter((line) => {
    const desc = line.description?.text.trim();
    if (!desc) return false;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(fold(desc, true))}(?![\\p{L}\\p{N}])`, 'u');
    return re.test(outside);
  });
}

/** Bỏ phần trăm, mô tả, kỳ, số thứ tự và MỘT chỗ in số lượng của các dòng hàng in ở đây. */
function withoutItemTerms(outside: string, items: InvoiceParsedV2['lines']): string {
  let cleaned = outside.replace(PCT_RE, ' ');
  for (const line of items) {
    const desc = line.description?.text.trim();
    if (desc) {
      const seqRe = new RegExp(`^\\s*\\d{1,3}(?=\\s+${escapeRegExp(fold(desc, true))})`, 'u');
      cleaned = cleaned.replace(seqRe, ' ');
    }
    cleaned = stripTerm(cleaned, desc);
    cleaned = stripTerm(cleaned, line.period?.text);
    cleaned = stripTerm(cleaned, line.quantity?.text, 'u');
  }
  return cleaned;
}

function isCleanCreditRow(
  foldedRow: string,
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
): boolean {
  const outside = foldedRow.replace(PAREN_GROUP_RE, ' ');
  const descMatches = itemsPrintedOn(outside, rawLines);
  const hasWordLabel = (outside.match(LOWER_WORDS_RE) ?? []).some(
    (word) => !ISO_LOWER.has(word) && word !== 'vnd' && word !== 'vnđ' && word !== 'dong',
  );
  if (descMatches.length === 0 && !hasWordLabel) return false;

  let cleaned = withoutItemTerms(outside, descMatches);
  for (const rate of taxRates) cleaned = stripTerm(cleaned, rate, 'u');
  return !/\d/u.test(cleaned);
}

function isAllowedParenDecorator(innerLeft: string, innerRight: string): boolean {
  const left = innerLeft.trim();
  const right = innerRight.trim();
  if (left && right) return false;
  if (left && !ALLOWED_PAREN_SYMBOLS.has(fold(left, true))) return false;
  if (right && !ALLOWED_PAREN_SYMBOLS.has(fold(right, true))) return false;
  return true;
}

function checkParenSlot(
  rawText: string,
  normalizedSource: string,
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
): 'PAREN' | 'SKIP' | 'DIRTY' {
  const text = rawText.trim();
  if (!text || stripSign(text).negative) return 'SKIP';
  let parenHits = 0;
  let hasBad = false;
  const cleanRows = new Map<string, boolean>();
  const isClean = (line: string): boolean => {
    const known = cleanRows.get(line) ?? isCleanCreditRow(fold(line, true), rawLines, taxRates);
    cleanRows.set(line, known);
    return known;
  };
  for (const { paren, line } of classifyOccurrencesInNormalized(normalizedSource, text)) {
    if (paren) {
      parenHits += 1;
      hasBad ||= !isAllowedParenDecorator(paren.innerLeft, paren.innerRight) || !isClean(line);
    } else {
      hasBad = true;
    }
  }
  if (parenHits === 0) return 'SKIP';
  return hasBad ? 'DIRTY' : 'PAREN';
}

function hasStandaloneIsoNearby(raw: string, start: number, end: number): boolean {
  const left = raw.slice(Math.max(0, start - 6), start);
  const right = raw.slice(end, Math.min(raw.length, end + 6));
  const leftCode = /(?<![\p{L}\p{N}])([A-Z]{3})\s*$/u.exec(left);
  const rightCode = /^\s*([A-Z]{3})(?![\p{L}\p{N}])/u.exec(right);
  return (
    (leftCode !== null && currencyCodes.has(leftCode[1])) || (rightCode !== null && currencyCodes.has(rightCode[1]))
  );
}

/** Ngày và phần trăm không phải số tiền. */
function withoutDatesAndRates(text: string): string {
  return text.replace(VI_DATE_RE, ' ').replace(DATE_RE, ' ').replace(PCT_RE, ' ');
}

function hasPositiveMoneyOutsideBrackets(sourceText: string): boolean {
  for (const rawLine of sourceText.split(/\r?\n/u)) {
    const cleaned = withoutDatesAndRates(rawLine.replace(PAREN_GROUP_RE, ' '));
    for (const match of cleaned.matchAll(RAW_MONEY_NUM_RE)) {
      const value = match[0];
      if (!/[1-9]/u.test(value)) continue;
      const start = match.index;
      const end = start + value.length;
      if (MONEY_NUM_SHAPE_RE.test(value)) return true;
      const left = cleaned.slice(Math.max(0, start - SYMBOL_WINDOW), start);
      if (LEFT_CURRENCY_SYMBOL_RE.test(left) || RIGHT_CURRENCY_SYMBOL_RE.test(cleaned.slice(end))) {
        return true;
      }
      if (hasStandaloneIsoNearby(cleaned, start, end)) return true;
    }
  }
  return false;
}

interface OutsideNumber {
  num: number;
  canonical: string;
}

interface TwinTarget {
  abs: Prisma.Decimal;
  unitStep: Prisma.Decimal;
}

function normalizePositiveCanonical(raw: string): string | null {
  if (!/[1-9]/u.test(raw)) return null;
  const trimmed = raw.replace(/^0+(?=\d)/u, '');
  const dot = trimmed.indexOf('.');
  if (dot < 0) return trimmed;
  const frac = trimmed.slice(dot + 1).replace(/0+$/u, '');
  return frac ? `${trimmed.slice(0, dot)}.${frac}` : trimmed.slice(0, dot);
}

function parseOutsideToken(raw: string, readMoney: MoneyText): string | null {
  if (PURE_DIGITS_RE.test(raw)) return normalizePositiveCanonical(raw);
  if (raw.split(/[.,]/u).length > MAX_NUMBER_GROUPS) return null;
  const direct = readMoney(raw);
  if (direct !== null) return direct.startsWith('-') ? null : normalizePositiveCanonical(direct);
  if (DOT_THOUSANDS_RE.test(raw)) return normalizePositiveCanonical(raw.replaceAll('.', '').replace(',', '.'));
  if (COMMA_THOUSANDS_RE.test(raw)) return normalizePositiveCanonical(raw.replaceAll(',', ''));
  if (SHORT_DECIMAL_RE.test(raw)) return normalizePositiveCanonical(raw.replace(',', '.'));
  return null;
}

function addOutsideValue(seen: Set<string>, out: OutsideNumber[], canonical: string | null): void {
  if (!canonical || canonical === '0' || seen.has(canonical)) return;
  const num = Number(canonical);
  if (!Number.isFinite(num) || num <= 0) return;
  seen.add(canonical);
  out.push({ num, canonical });
}

/** Mọi giá trị dương đọc được trên một dòng, kể cả số ghép từ các nhóm cách nhau bằng khoảng trắng. */
function addLineValues(line: string, readMoney: MoneyText, seen: Set<string>, out: OutsideNumber[]): void {
  const tokens = [...line.matchAll(RAW_MONEY_NUM_RE)].map((m) => ({
    raw: m[0],
    start: m.index,
    end: m.index + m[0].length,
  }));
  for (let i = 0; i < tokens.length; i += 1) {
    addOutsideValue(seen, out, parseOutsideToken(tokens[i].raw, readMoney));
    if (!/^\d{1,3}$/u.test(tokens[i].raw)) continue;
    let grouped = tokens[i].raw;
    for (let j = i + 1; j < tokens.length && j - i < MAX_NUMBER_GROUPS; j += 1) {
      if (!SPACE_GROUP_SEP_RE.test(line.slice(tokens[j - 1].end, tokens[j].start))) break;
      const nextRaw = tokens[j].raw;
      if (THREE_DIGITS_RE.test(nextRaw)) {
        grouped += nextRaw;
        addOutsideValue(seen, out, normalizePositiveCanonical(grouped));
        continue;
      }
      if (THREE_DIGITS_DEC_RE.test(nextRaw)) {
        addOutsideValue(seen, out, parseOutsideToken(`${grouped}${nextRaw}`, readMoney));
      }
      break;
    }
  }
}

const outsideLines = (sourceText: string): string[] =>
  withoutDatesAndRates(sourceText.replace(PAREN_GROUP_RE, ' ')).split(/\r?\n/u);

function extractOutsidePositiveValues(sourceText: string, readMoney: MoneyText): OutsideNumber[] {
  const seen = new Set<string>();
  const out: OutsideNumber[] = [];
  for (const line of outsideLines(sourceText)) addLineValues(line, readMoney, seen, out);
  out.sort((a, b) => a.num - b.num);
  return out;
}

/** Một dòng chữ ngoài ngoặc, sau khi bỏ những số không thể là tiền gốc. */
interface AmountRow {
  rest: string;
  hasItem: boolean;
  /** Dòng hàng: có cả mô tả và số lượng của một dòng hàng. */
  isItemRow: boolean;
}

function amountRowOf(rawRow: string, rawLines: InvoiceParsedV2['lines']): AmountRow {
  const outside = fold(rawRow, true).replace(PAREN_GROUP_RE, ' ');
  // Tìm mô tả TRƯỚC khi bỏ ngày và phần trăm: mô tả có thể chứa chúng.
  const items = itemsPrintedOn(outside, rawLines);
  if (items.length === 0) {
    const rest = withoutDatesAndRates(outside).replace(LINE_SEQUENCE_RE, ' ');
    return { rest, hasItem: false, isItemRow: false };
  }
  const undated = withoutDatesAndRates(outside);
  const isItemRow = items.some(({ quantity }) => stripTerm(undated, quantity?.text) !== undated);
  return { rest: withoutDatesAndRates(withoutItemTerms(outside, items)), hasItem: true, isItemRow };
}

/** Các dòng từ dòng hàng đầu tiên (không có thì từ dòng đầu có mô tả, rồi cả văn bản) tới hết. */
function amountBlockOf(normalizedSource: string, rawLines: InvoiceParsedV2['lines']): AmountRow[] {
  const rows = normalizedSource.split(/\r?\n/u).map((row) => amountRowOf(row, rawLines));
  const firstItemRow = rows.findIndex((row) => row.isItemRow);
  const start = firstItemRow >= 0 ? firstItemRow : rows.findIndex((row) => row.hasItem);
  return rows.slice(Math.max(0, start));
}

/** Số tiền gốc in cạnh bản quy đổi: một dòng hàng còn số khác 0 ngoài mô tả, kỳ, số lượng, số thứ tự. */
const hasAmountOnItemRow = (block: readonly AmountRow[]): boolean =>
  block.some((row) => row.isItemRow && /[1-9]/u.test(row.rest));

/** Chỉ có một giá trị thì không có tỷ lệ để so: một số khác in ngoài ngoặc ở hai dòng của khối số tiền. */
function hasRepeatedOutsideNumber(block: readonly AmountRow[], readMoney: MoneyText): boolean {
  const earlier = new Set<string>();
  for (const { rest } of block) {
    const values: OutsideNumber[] = [];
    addLineValues(rest, readMoney, new Set(), values);
    if (values.some(({ canonical }) => earlier.has(canonical))) return true;
    for (const { canonical } of values) earlier.add(canonical);
  }
  return false;
}

function lowerBound(items: readonly OutsideNumber[], target: number): number {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (items[mid].num < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function unitStepOf(rawText: string, abs: Prisma.Decimal): Prisma.Decimal {
  const parsedDp = abs.decimalPlaces();
  const unsigned = stripSign(rawText).unsigned.replace(/[\s)$€£₫đvnđ]+$/giu, '');
  const rawMatch = /[.,](\d{1,2})$/u.exec(unsigned);
  const dp = Math.max(parsedDp, rawMatch ? rawMatch[1].length : 0);
  return dp > 0 ? new Prisma.Decimal(10).pow(-dp) : new Prisma.Decimal(1);
}

function hasConvertedTwin(
  sourceText: string,
  rawTargets: readonly TwinTarget[],
  readMoney: MoneyText,
  block: readonly AmountRow[],
): boolean {
  const unique = new Map<string, TwinTarget>();
  for (const target of rawTargets) {
    const key = target.abs.toString();
    const prev = unique.get(key);
    if (!prev || target.unitStep.lessThan(prev.unitStep)) unique.set(key, target);
  }
  if (unique.size === 0) return false;
  if (unique.size === 1) return hasRepeatedOutsideNumber(block, readMoney);
  const outside = extractOutsidePositiveValues(sourceText, readMoney);
  if (outside.length === 0) return false;

  const [first, ...rest] = [...unique.values()];
  const checks = rest.map((target) => {
    const tolerance = Prisma.Decimal.max(target.unitStep, target.abs.times(TWIN_TOLERANCE_RATE));
    return {
      abs: target.abs,
      tolerance,
      loRatio: target.abs.minus(tolerance).div(first.abs).toNumber(),
      hiRatio: target.abs.plus(tolerance).div(first.abs).toNumber(),
    };
  });

  for (const nFirst of outside) {
    let nFirstDec: Prisma.Decimal | null = null;
    const allMatch = checks.every((check) => {
      const minNum = nFirst.num * check.loRatio * (1 - 1e-9);
      const maxNum = nFirst.num * check.hiRatio * (1 + 1e-9);
      for (let k = lowerBound(outside, minNum); k < outside.length && outside[k].num <= maxNum; k += 1) {
        nFirstDec ??= new Prisma.Decimal(nFirst.canonical);
        const diff = check.abs.minus(new Prisma.Decimal(outside[k].canonical).times(first.abs).div(nFirstDec)).abs();
        if (diff.lessThanOrEqualTo(check.tolerance)) return true;
      }
      return false;
    });
    if (allMatch) return true;
  }
  return false;
}

function linesMatchSubtotal(
  lines: InvoiceParsedV2['lines'],
  values: ReadonlyMap<string, Prisma.Decimal>,
  subtotal: Prisma.Decimal,
  readMoney: MoneyText,
): boolean {
  let lineSum = new Prisma.Decimal(0);
  for (const [i, line] of lines.entries()) {
    const qtyRaw = line.quantity?.text ? readMoney(line.quantity.text) : null;
    const price = values.get(`lines.${i}.unitPrice`);
    const amount = values.get(`lines.${i}.amount`);
    if (qtyRaw === null || !price || !amount) return false;
    if (!new Prisma.Decimal(qtyRaw).times(price).equals(amount)) return false;
    lineSum = lineSum.plus(amount);
  }
  return lineSum.equals(subtotal);
}

function taxesMatchTotal(
  taxLines: ReturnType<typeof taxLinesOf>,
  values: ReadonlyMap<string, Prisma.Decimal>,
  taxTotal: Prisma.Decimal,
): boolean {
  if (taxLines.length === 0) return true;
  let taxSum = new Prisma.Decimal(0);
  for (let i = 0; i < taxLines.length; i += 1) {
    const taxAmount = values.get(`taxLines.${i}.amount`);
    if (!taxAmount) return false;
    taxSum = taxSum.plus(taxAmount);
  }
  return taxSum.equals(taxTotal);
}

function isClosedSystem(
  parsed: InvoiceParsedV2,
  values: ReadonlyMap<string, Prisma.Decimal>,
  readMoney: MoneyText,
): boolean {
  const subtotal = values.get('subtotal');
  const taxTotal = values.get('taxTotal');
  const total = values.get('total');
  if (!subtotal || !taxTotal || !total || parsed.lines.length === 0) return false;
  if (!subtotal.plus(taxTotal).equals(total)) return false;
  return (
    linesMatchSubtotal(parsed.lines, values, subtotal, readMoney) &&
    taxesMatchTotal(taxLinesOf(parsed.header), values, taxTotal)
  );
}

function collectTrialValues(
  slots: readonly MoneySlot[],
  normalizedSource: string,
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
  readMoney: MoneyText,
): {
  toNegate: Array<{ slot: MoneySlot; origText: string }>;
  trialValues: Map<string, Prisma.Decimal>;
  targetRawTexts: Map<string, string>;
} | null {
  const toNegate: Array<{ slot: MoneySlot; origText: string }> = [];
  const trialValues = new Map<string, Prisma.Decimal>();
  const targetRawTexts = new Map<string, string>();
  for (const slot of slots) {
    const span = slot.get();
    if (!span) continue;
    const status = checkParenSlot(span.text, normalizedSource, rawLines, taxRates);
    if (status === 'DIRTY') return null;
    const parsedNum = readMoney(span.text);
    if (parsedNum === null) return null;
    const dec = new Prisma.Decimal(parsedNum);
    targetRawTexts.set(slot.path, span.text);
    if (status === 'PAREN' && !dec.isZero()) {
      toNegate.push({ slot, origText: span.text });
      trialValues.set(slot.path, dec.negated());
    } else {
      trialValues.set(slot.path, dec);
    }
  }
  return { toNegate, trialValues, targetRawTexts };
}

export function repairParenthesizedAmounts(
  parsed: InvoiceParsedV2,
  rawLines: InvoiceParsedV2['lines'],
  readMoney: MoneyText,
  marks: RepairMarks,
): boolean {
  const normalizedSource = normalizePreservingCase(parsed.sourceText);
  const taxRates = new Set(
    taxLinesOf(parsed.header)
      .map((t) => t.rate?.text.trim() ?? '')
      .filter(Boolean),
  );
  const collected = collectTrialValues(collectSlots(parsed), normalizedSource, rawLines, taxRates, readMoney);
  if (!collected || collected.toNegate.length === 0) return false;
  if (!isClosedSystem(parsed, collected.trialValues, readMoney)) return false;

  const nonZero = [...collected.trialValues.values()].filter((v) => !v.isZero());
  const targetAmounts: TwinTarget[] = [...collected.trialValues.entries()]
    .filter(([path, value]) => !value.isZero() && TARGET_AMOUNT_PATH_RE.test(path))
    .map(([path, value]) => {
      const abs = value.abs();
      return { abs, unitStep: unitStepOf(collected.targetRawTexts.get(path) ?? '', abs) };
    });
  if (nonZero.length > 0 && nonZero.every((v) => v.isNegative())) {
    const block = amountBlockOf(normalizedSource, rawLines);
    if (
      hasAmountOnItemRow(block) ||
      hasPositiveMoneyOutsideBrackets(parsed.sourceText) ||
      hasConvertedTwin(parsed.sourceText, targetAmounts, readMoney, block)
    ) {
      return false;
    }
  }

  for (const { slot, origText } of collected.toNegate) {
    if (!marks.repaired.has(slot.path)) marks.repaired.set(slot.path, origText);
    marks.signed.add(slot.path);
    slot.set({ text: `(${origText.trim()})` });
  }
  return true;
}
