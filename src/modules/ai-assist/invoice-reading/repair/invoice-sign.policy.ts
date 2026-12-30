import { Prisma } from '../../../../generated/prisma/client';
import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold } from '../../invocation/text-fold.policy';
import { numberPattern, stripSign } from '../invoice-number.policy';
import type { MoneyText, RepairMarks } from './invoice-repair.types';
import { currencyCodes } from './invoice-source-format.policy';

const PAREN_OPEN_TAIL = /\((?:\s|đ|₫|vnđ|vnd|\$|€|£)*$/u;
const PAREN_CLOSE_HEAD = /^(?:\s|đ|₫|vnđ|vnd|\$|€|£)*\)/u;
const PAREN_GROUP_RE = /\([^()]*\)/gu;
const PCT_RE = /\d+(?:[.,]\d+)?\s*%/gu;
const DATE_RE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/gu;
const MONEY_NUM_SHAPE_RE = /\d{1,3}(?:[.,]\d{3})+|\d+[.,]\d{2}(?!\d)/u;
const RAW_MONEY_NUM_RE = /\d+(?:[.,]\d+)*/gu;
const LEFT_CURRENCY_SYMBOL_RE = /(?:[$€£₫¥]|(?<!\p{L})(?:vnđ|vnd|đ))\s*$/iu;
const RIGHT_CURRENCY_SYMBOL_RE = /^\s*(?:[$€£₫¥]|(?:vnđ|vnd|đ)(?!\p{L}))/iu;
const SPACE_GROUP_SEP_RE = /^[\u0020\u00a0\u202f]$/u;
const TARGET_AMOUNT_PATH_RE = /^(?:subtotal|total|lines\.\d+\.amount)$/u;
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

function stripTerm(text: string, term: string | undefined): string {
  const trimmed = term?.trim() ?? '';
  if (!trimmed) return text;
  const escaped = escapeRegExp(fold(trimmed, true));
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'), ' ');
}

function isCleanCreditRow(
  foldedRow: string,
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
): boolean {
  const outside = foldedRow.replace(PAREN_GROUP_RE, ' ');
  const descMatches = rawLines.filter((line) => {
    const desc = line.description?.text.trim();
    if (!desc) return false;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(fold(desc, true))}(?![\\p{L}\\p{N}])`, 'u');
    return re.test(outside);
  });
  const hasWordLabel = (outside.match(LOWER_WORDS_RE) ?? []).some(
    (word) => !ISO_LOWER.has(word) && word !== 'vnd' && word !== 'vnđ' && word !== 'dong',
  );
  if (descMatches.length === 0 && !hasWordLabel) return false;

  let cleaned = outside.replace(PCT_RE, ' ');
  for (const line of descMatches) {
    const desc = line.description?.text.trim();
    if (desc) {
      const seqRe = new RegExp(`^\\s*\\d{1,3}(?=\\s+${escapeRegExp(fold(desc, true))})`, 'u');
      cleaned = cleaned.replace(seqRe, ' ');
    }
    cleaned = stripTerm(cleaned, desc);
    cleaned = stripTerm(cleaned, line.period?.text);
    cleaned = stripTerm(cleaned, line.quantity?.text);
  }
  for (const rate of taxRates) cleaned = stripTerm(cleaned, rate);
  return !/\d/u.test(cleaned);
}

function checkParenSlot(
  rawText: string,
  foldedLines: readonly string[],
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
): 'PAREN' | 'SKIP' | 'DIRTY' {
  const text = rawText.trim();
  if (!text || stripSign(text).negative) return 'SKIP';
  const pattern = numberPattern(text);
  let parenHits = 0;
  let hasBad = false;
  for (const row of foldedLines) {
    for (const match of row.matchAll(pattern)) {
      const before = row.slice(0, match.index);
      const after = row.slice(match.index + match[0].length);
      if (PAREN_OPEN_TAIL.test(before) && PAREN_CLOSE_HEAD.test(after)) {
        parenHits += 1;
        if (!isCleanCreditRow(row, rawLines, taxRates)) hasBad = true;
      } else {
        hasBad = true;
      }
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

function hasPositiveMoneyOutsideBrackets(sourceText: string): boolean {
  for (const rawLine of sourceText.split(/\r?\n/u)) {
    const cleaned = rawLine.replace(PAREN_GROUP_RE, ' ').replace(DATE_RE, ' ').replace(PCT_RE, ' ');
    for (const match of cleaned.matchAll(RAW_MONEY_NUM_RE)) {
      const value = match[0];
      if (!/[1-9]/u.test(value)) continue;
      const start = match.index;
      const end = start + value.length;
      if (MONEY_NUM_SHAPE_RE.test(value)) return true;
      if (LEFT_CURRENCY_SYMBOL_RE.test(cleaned.slice(0, start)) || RIGHT_CURRENCY_SYMBOL_RE.test(cleaned.slice(end))) {
        return true;
      }
      if (hasStandaloneIsoNearby(cleaned, start, end)) return true;
    }
  }
  return false;
}

function addPositiveCount(counts: Map<string, number>, digits: string): void {
  const key = new Prisma.Decimal(digits).toString();
  if (key !== '0') counts.set(key, (counts.get(key) ?? 0) + 1);
}

function extractOutsidePositiveCounts(sourceText: string): Map<string, number> {
  const counts = new Map<string, number>();
  const outside = sourceText.replace(PAREN_GROUP_RE, ' ').replace(DATE_RE, ' ').replace(PCT_RE, ' ');
  for (const line of outside.split(/\r?\n/u)) {
    const tokens = [...line.matchAll(/\d+/gu)].map((m) => ({
      raw: m[0],
      start: m.index,
      end: m.index + m[0].length,
    }));
    for (let i = 0; i < tokens.length; i += 1) {
      addPositiveCount(counts, tokens[i].raw);
      if (tokens[i].raw.length > 3) continue;
      let grouped = tokens[i].raw;
      for (let j = i + 1; j < tokens.length; j += 1) {
        if (tokens[j].raw.length !== 3 || !SPACE_GROUP_SEP_RE.test(line.slice(tokens[j - 1].end, tokens[j].start))) {
          break;
        }
        grouped += tokens[j].raw;
        addPositiveCount(counts, grouped);
      }
    }
  }
  return counts;
}

function hasConvertedTwin(sourceText: string, amounts: readonly Prisma.Decimal[]): boolean {
  if (amounts.length === 0) return false;
  const counts = extractOutsidePositiveCounts(sourceText);
  if (counts.size === 0) return false;
  const need = new Map<string, number>();
  for (const amount of amounts) {
    const key = amount.abs().toString();
    need.set(key, (need.get(key) ?? 0) + 1);
  }
  const values = [...need.keys()].map((v) => new Prisma.Decimal(v));
  const first = values[0];
  return [...counts.keys()].some((n) =>
    values.every((v) => {
      const twin = v.times(n).div(first).toDecimalPlaces(6);
      return (counts.get(twin.toString()) ?? 0) >= (need.get(v.toString()) ?? 0);
    }),
  );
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
  foldedLines: readonly string[],
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
  readMoney: MoneyText,
): { toNegate: Array<{ slot: MoneySlot; origText: string }>; trialValues: Map<string, Prisma.Decimal> } | null {
  const toNegate: Array<{ slot: MoneySlot; origText: string }> = [];
  const trialValues = new Map<string, Prisma.Decimal>();
  for (const slot of slots) {
    const span = slot.get();
    if (!span) continue;
    const status = checkParenSlot(span.text, foldedLines, rawLines, taxRates);
    if (status === 'DIRTY') return null;
    const parsedNum = readMoney(span.text);
    if (parsedNum === null) return null;
    const dec = new Prisma.Decimal(parsedNum);
    if (status === 'PAREN' && !dec.isZero()) {
      toNegate.push({ slot, origText: span.text });
      trialValues.set(slot.path, dec.negated());
    } else {
      trialValues.set(slot.path, dec);
    }
  }
  return { toNegate, trialValues };
}

export function repairParenthesizedAmounts(
  parsed: InvoiceParsedV2,
  rawLines: InvoiceParsedV2['lines'],
  readMoney: MoneyText,
  marks: RepairMarks,
): boolean {
  const foldedLines = parsed.sourceText.split(/\r?\n/u).map((line) => fold(line, true));
  const taxRates = new Set(
    taxLinesOf(parsed.header)
      .map((t) => t.rate?.text.trim() ?? '')
      .filter(Boolean),
  );
  const collected = collectTrialValues(collectSlots(parsed), foldedLines, rawLines, taxRates, readMoney);
  if (!collected || collected.toNegate.length === 0) return false;
  if (!isClosedSystem(parsed, collected.trialValues, readMoney)) return false;

  const nonZero = [...collected.trialValues.values()].filter((v) => !v.isZero());
  const targetAmounts = [...collected.trialValues.entries()]
    .filter(([path, value]) => !value.isZero() && TARGET_AMOUNT_PATH_RE.test(path))
    .map(([, value]) => value);
  if (
    nonZero.length > 0 &&
    nonZero.every((v) => v.isNegative()) &&
    (hasPositiveMoneyOutsideBrackets(parsed.sourceText) || hasConvertedTwin(parsed.sourceText, targetAmounts))
  ) {
    return false;
  }

  for (const { slot, origText } of collected.toNegate) {
    if (!marks.repaired.has(slot.path)) marks.repaired.set(slot.path, origText);
    marks.signed.add(slot.path);
    slot.set({ text: `(${origText.trim()})` });
  }
  return true;
}
