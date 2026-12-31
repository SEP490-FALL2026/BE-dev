import { Prisma } from '../../../../generated/prisma/client';
import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold } from '../../invocation/text-fold.policy';
import { classifyOccurrencesInNormalized, normalizePreservingCase, stripSign } from '../invoice-number.policy';
import type { MoneyText, RepairMarks } from './invoice-repair.types';
import { currencyCodes, currencySymbols } from './invoice-source-format.policy';

const PAREN_GROUP_RE = /\([^()]*\)/gu;
const PCT_RE = /\d+(?:[.,]\d+)?\s*%/gu;
const DATE_RE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/gu;
/** Chữ đứng riêng, trừ khi đứng sau _không, no, non-, chính sách_ hoặc trước _policy_ (SPEC-INV-90 luật 5). */
const wordsRe = (words: string): RegExp =>
  new RegExp(
    `(?<!\\p{L})(?<!(?<!\\p{L})(?:không|chính sách|no|non\\p{Pd}) ?)(?:${words})(?!\\p{L}| policy(?!\\p{L}))`,
    'iu',
  );
/** Chữ ghi trên giấy hoàn tiền; chữ hoàn tiền (`D31-3`) gồm cả chúng và các chữ có thể chỉ là chân trang. */
const CREDIT_PAPER_WORDS = 'credit (?:note|memo)|điều chỉnh giảm';
const CREDIT_PAPER_RE = wordsRe(CREDIT_PAPER_WORDS);
const REFUND_WORD_RE = wordsRe(`${CREDIT_PAPER_WORDS}|refund(?:ed)?|hoàn (?:tiền|trả|phí)`);
const hasWords = (re: RegExp, normalizedSource: string): boolean => re.test(normalizedSource.replace(/\s+/gu, ' '));
const MONEY_NUM_SHAPE_RE = /\d{1,3}(?:[.,]\d{3})+|\d+[.,]\d{2}(?!\d)/u;
/** Một số, kể cả số ghi nhóm bằng khoảng trắng (`3 000 USD`): chỉ là tiền khi đứng cạnh cụm tiền, vì `2 500` còn là hai cột. */
const RAW_MONEY_NUM_RE = /(?<![\d.,])\d{1,3}(?: \d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d+)*/gu;
const LEFT_CURRENCY_SYMBOL_RE = /(?:\p{Sc}|(?<!\p{L})(?:vnđ|vnd|đ))\s*$/iu;
const RIGHT_CURRENCY_SYMBOL_RE = /^\s*(?:\p{Sc}|(?:vnđ|vnd|đ)(?!\p{L}))/iu;
const SYMBOL_WINDOW = 64;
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

function stripTerm(text: string, term: string | undefined): string {
  const trimmed = term?.trim() ?? '';
  if (!trimmed) return text;
  const escaped = escapeRegExp(fold(trimmed, true));
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'), ' ');
}

/** Dòng in sạch: có nhãn, và ngoài ngoặc không còn số nào ngoài những số của chính dòng hàng. */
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
      const seqRe = new RegExp(`^[\\s|#]*\\d{1,3}[.)]?(?=[\\s|]+${escapeRegExp(fold(desc, true))})`, 'u');
      cleaned = cleaned.replace(seqRe, ' ');
    }
    cleaned = stripTerm(cleaned, desc);
    cleaned = stripTerm(cleaned, line.period?.text);
    cleaned = stripTerm(cleaned, line.quantity?.text);
  }
  for (const rate of taxRates) cleaned = stripTerm(cleaned, rate);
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

function checkParenSlot(rawText: string, normalizedSource: string): 'PAREN' | 'SKIP' | 'DIRTY' {
  const text = rawText.trim();
  if (!text || stripSign(text).negative) return 'SKIP';
  const occurrences = classifyOccurrencesInNormalized(normalizedSource, text);
  if (!occurrences.some(({ paren }) => paren)) return 'SKIP';
  const allBracketed = occurrences.every(
    ({ paren }) => paren && isAllowedParenDecorator(paren.innerLeft, paren.innerRight),
  );
  return allBracketed ? 'PAREN' : 'DIRTY';
}

/** Chỉ cho hóa đơn có cả số dương lẫn số âm: mọi dòng in số trong ngoặc phải sạch. */
function isOnCleanRows(
  parenTexts: readonly string[],
  normalizedSource: string,
  rawLines: InvoiceParsedV2['lines'],
  taxRates: ReadonlySet<string>,
): boolean {
  const rows = new Set(
    parenTexts.flatMap((text) => classifyOccurrencesInNormalized(normalizedSource, text.trim()).map((o) => o.line)),
  );
  return [...rows].every((row) => isCleanCreditRow(fold(row, true), rawLines, taxRates));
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
  return text.replace(DATE_RE, ' ').replace(PCT_RE, ' ');
}

function hasPositiveMoneyOutsideBrackets(normalizedSource: string): boolean {
  for (const rawLine of normalizedSource.split(/\r?\n/u)) {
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

type ReadAmount = { value: string | null };

/** Giấy hoàn tiền in số trơn (`D31-13`): có chữ trên giấy mà bất kỳ ô tiền nào đọc ra số dương. */
export function isPlainCreditPaper(
  sourceText: string,
  totals: Readonly<Record<string, ReadAmount>>,
  taxLines: ReadonlyArray<{ amount: ReadAmount }>,
  lines: ReadonlyArray<{ unitPrice: ReadAmount; amount: ReadAmount }>,
): boolean {
  const printed = [
    ...Object.values(totals),
    ...taxLines.map((t) => t.amount),
    ...lines.flatMap((l) => [l.unitPrice, l.amount]),
  ];
  const positive = printed.some((f) => f.value !== null && new Prisma.Decimal(f.value).gt(0));
  return positive && hasWords(CREDIT_PAPER_RE, normalizePreservingCase(sourceText));
}

function collectTrialValues(slots: readonly MoneySlot[], normalizedSource: string, readMoney: MoneyText) {
  const toNegate: Array<{ slot: MoneySlot; origText: string }> = [];
  const parenTexts: string[] = [];
  const trialValues = new Map<string, Prisma.Decimal>();
  for (const slot of slots) {
    const span = slot.get();
    if (!span) continue;
    const status = checkParenSlot(span.text, normalizedSource);
    if (status === 'DIRTY') return null;
    const parsedNum = readMoney(span.text);
    if (parsedNum === null) return null;
    const dec = new Prisma.Decimal(parsedNum);
    if (status === 'PAREN') parenTexts.push(span.text);
    if (status === 'PAREN' && !dec.isZero()) {
      toNegate.push({ slot, origText: span.text });
      trialValues.set(slot.path, dec.negated());
    } else {
      trialValues.set(slot.path, dec);
    }
  }
  return { toNegate, parenTexts, trialValues };
}

export function repairParenthesizedAmounts(
  parsed: InvoiceParsedV2,
  rawLines: InvoiceParsedV2['lines'],
  readMoney: MoneyText,
  marks: RepairMarks,
): boolean {
  const normalizedSource = normalizePreservingCase(parsed.sourceText);
  const collected = collectTrialValues(collectSlots(parsed), normalizedSource, readMoney);
  if (!collected || collected.toNegate.length === 0) return false;
  if (!isClosedSystem(parsed, collected.trialValues, readMoney)) return false;

  if ([...collected.trialValues.values()].every((v) => v.isZero() || v.isNegative())) {
    // Cả hóa đơn thành số âm: phải có chữ hoàn tiền và không còn số tiền dương nào ngoài ngoặc.
    if (!hasWords(REFUND_WORD_RE, normalizedSource)) return false;
    if (hasPositiveMoneyOutsideBrackets(normalizedSource)) return false;
  } else {
    const taxRates = new Set(
      taxLinesOf(parsed.header)
        .map((t) => t.rate?.text.trim() ?? '')
        .filter(Boolean),
    );
    if (!isOnCleanRows(collected.parenTexts, normalizedSource, rawLines, taxRates)) return false;
  }

  for (const { slot, origText } of collected.toNegate) {
    if (!marks.repaired.has(slot.path)) marks.repaired.set(slot.path, origText);
    marks.signed.add(slot.path);
    slot.set({ text: `(${origText.trim()})` });
  }
  return true;
}
