import { Prisma } from '../../../../generated/prisma/client';
import { fold, stripMarks } from '../../invocation/text-fold.policy';

export interface PrintedRow {
  name: string;
  rawLine: string;
  hasNumberColBeforeQty: boolean;
  hasClearQtyPriceHeader: boolean;
  tokenBeforeQty: string | null;
  tail: string[];
  unit: string | null;
  exactCells: boolean;
  quantity: string;
  unitPrice: string;
  amount: string;
  period: string | null;
}

const UNIT_COL = String.raw`(?:dvt|don vi tinh|don vi|uom|unit(?!\s*\(|\s+(?:(?:list|net|gross|base|sale)\s+)?(?:price|cost|rate|fee)(?![\p{L}\p{N}])))`;
const UNIT_HEADER = new RegExp(`(?<![\\p{L}\\p{N}])${UNIT_COL}(?![\\p{L}\\p{N}])`, 'u');
const QTY_COL = String.raw`(?:so luong|sl|qty|quantity)`;
const QTY_HEADER = new RegExp(`(?<![\\p{L}\\p{N}])${QTY_COL}(?![\\p{L}\\p{N}])`, 'u');
const DESC_ALWAYS_COL = String.raw`(?:mo ta|ten hang hoa(?:\s*,\s*dich vu)?|ten dich vu|dien giai|noi dung|hang hoa|description|item|service)`;
const DESC_COND_COL = String.raw`(?:ten hang|san pham|dich vu|product)`;
const DESC_ALWAYS_UNIT_RE = new RegExp(`(?<![\\p{L}\\p{N}])${DESC_ALWAYS_COL}\\s+${UNIT_COL}(?![\\p{L}\\p{N}])`, 'u');
const DESC_COND_UNIT_RE = new RegExp(`(?<![\\p{L}\\p{N}])${DESC_COND_COL}\\s+${UNIT_COL}(?![\\p{L}\\p{N}])`, 'gu');
const DESC_ALWAYS_CELL = new RegExp(`(?<![\\p{L}\\p{N}])${DESC_ALWAYS_COL}(?![\\p{L}\\p{N}])`, 'u');
const DESC_COND_CELL = new RegExp(`(?<![\\p{L}\\p{N}])${DESC_COND_COL}(?![\\p{L}\\p{N}])`, 'u');
const LEADING_QTY_RE = new RegExp(`^${QTY_COL}(?![\\p{L}\\p{N}])`, 'u');
const PRICE_HEADER =
  /(?<![\p{L}\p{N}])(?:don gia|gia don vi|unit\s+(?:(?:list|net|gross|base|sale)\s+)?(?:price|cost|rate|fee)|(?<!(?:total|ext\.?|extended|line|sub)\s+)(?:price|cost(?!\s+center(?![\p{L}\p{N}])))|(?<!(?:tax|vat|exchange)\s+)rate)(?![\p{L}\p{N}])/u;
const AMOUNT_HEADER =
  /(?<![\p{L}\p{N}])(?:thanh tien|tong tien|tien hang|amount|line\s+total|ext(?:\.|ended)?\s+(?:price|cost)|subtotal|total)(?![\p{L}\p{N}])/u;
const EXTRA_NUM_COL =
  /(?<![\p{L}\p{N}])(?:so thang|thoi han|thoi gian|ky han|thue suat|thue(?!\s+bao(?![\p{L}\p{N}]))|vat|tax|months?|term|discount|chiet khau)(?![\p{L}\p{N}])/u;
const PERIOD_TOKEN = /^(0[1-9]|1[0-2])\/\d{4}$/u;
const QTY_TOKEN = /^[1-9]\d{0,4}$/u;
const NUMBER_TOKEN = /^\d+(?:[.,]\d+)?$/u;
const CURRENCY_CODES = new Set(Intl.supportedValuesOf('currency').map((c) => c.toLowerCase()));
const CURRENCY_SYMBOLS = new Set(['$', '€', '£', '₫', 'đ', 'vnđ', 'vnd', 'đồng', 'dong']);
const ONE_WORD_UNITS = new Set([
  'thang',
  'nam',
  'goi',
  'bo',
  'cai',
  'chiec',
  'ban',
  'lan',
  'luot',
  'ngay',
  'gio',
  'suat',
  'user',
  'users',
  'seat',
  'seats',
  'license',
  'licenses',
  'month',
  'months',
  'year',
  'years',
  'hr',
  'hrs',
  'pcs',
  'unit',
  'units',
]);
const TWO_WORD_UNITS = new Set(['nguoi dung', 'tai khoan', 'giay phep', 'thiet bi']);

interface CellToken {
  text: string;
  cell: number;
  cellOffset: number;
}

function isCurrencyWord(raw: string): boolean {
  const norm = stripMarks(fold(raw, true)).trim();
  return CURRENCY_SYMBOLS.has(norm) || CURRENCY_CODES.has(norm);
}

function stripCurrencyEdges(raw: string): string {
  const trimmed = raw.trim();
  const paren = /^\((.+)\)$/u.exec(trimmed);
  let inner = (paren ? paren[1] : trimmed)
    .replace(/^(?:[$€£₫đ]|vnđ|vnd)\s*/iu, '')
    .replace(/\s*(?:[$€£₫đ]|vnđ|vnd)$/iu, '')
    .trim();
  const lead = /^([A-Za-z]{3})\s+(.+)$/u.exec(inner);
  if (lead && CURRENCY_CODES.has(lead[1].toLowerCase())) inner = lead[2].trim();
  const trail = /^(.+?)\s+([A-Za-z]{3})$/u.exec(inner);
  if (trail && CURRENCY_CODES.has(trail[2].toLowerCase())) inner = trail[1].trim();
  return paren ? `(${inner})` : inner;
}

export function normalizePrintedNumber(raw: string): { negative: boolean; core: string } {
  let s = stripCurrencyEdges(raw).trim();
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1).trim();
  } else if (s.startsWith('-') || s.startsWith('−')) {
    negative = true;
    s = s.slice(1).trim();
  }
  s = stripCurrencyEdges(s);
  return { negative, core: s };
}

export function samePrintedNumber(a: string | null | undefined, b: string): boolean {
  if (!a) return false;
  const left = normalizePrintedNumber(a);
  const right = normalizePrintedNumber(b);
  return left.negative === right.negative && left.core !== '' && left.core === right.core;
}

function parseMoneyStyle(raw: string, style: 'dot' | 'comma'): Prisma.Decimal | null {
  const { negative, core } = normalizePrintedNumber(raw);
  const pattern =
    style === 'dot' ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/u : /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/u;
  if (!pattern.test(core)) return null;
  const canonical = style === 'dot' ? core.replaceAll('.', '').replace(',', '.') : core.replaceAll(',', '');
  const dec = new Prisma.Decimal(canonical);
  return negative ? dec.negated() : dec;
}

function provesMath(qty: string, price: string, amount: string): boolean {
  const q = new Prisma.Decimal(qty);
  for (const style of ['dot', 'comma'] as const) {
    const p = parseMoneyStyle(price, style);
    const a = parseMoneyStyle(amount, style);
    if (p && a && !a.isZero() && q.times(p).equals(a)) return true;
  }
  return false;
}

function tokenizeLine(rawLine: string): { cells: string[]; tokens: CellToken[]; hasPipe: boolean } {
  const hasPipe = rawLine.includes('|');
  const cells = hasPipe ? rawLine.split('|').map((c) => c.trim()) : [rawLine.trim()];
  const tokens: CellToken[] = [];
  for (const [cellIndex, cell] of cells.entries()) {
    const parts = cell ? cell.split(/\s+/u) : [];
    for (const [offset, text] of parts.entries()) {
      tokens.push({ text, cell: cellIndex, cellOffset: offset });
    }
  }
  return { cells, tokens, hasPipe };
}

function nextNonCurrencyFromRight(tokens: readonly CellToken[], from: number): number {
  let idx = from;
  while (idx >= 0 && isCurrencyWord(tokens[idx].text)) idx -= 1;
  return idx;
}

function extractNumbers(tokens: readonly CellToken[]): {
  qtyIndex: number;
  quantity: string;
  unitPrice: string;
  amount: string;
} | null {
  const amountIdx = nextNonCurrencyFromRight(tokens, tokens.length - 1);
  if (amountIdx < 2) return null;
  const priceIdx = nextNonCurrencyFromRight(tokens, amountIdx - 1);
  if (priceIdx < 1) return null;
  let qtyIdx = nextNonCurrencyFromRight(tokens, priceIdx - 1);
  if (qtyIdx >= 1 && /^[x×]$/iu.test(tokens[qtyIdx].text)) {
    qtyIdx = nextNonCurrencyFromRight(tokens, qtyIdx - 1);
  }
  if (qtyIdx < 1) return null;
  const quantity = tokens[qtyIdx].text;
  if (!QTY_TOKEN.test(quantity)) return null;
  const unitPrice = stripCurrencyEdges(tokens[priceIdx].text);
  const amount = stripCurrencyEdges(tokens[amountIdx].text);
  if (!provesMath(quantity, unitPrice, amount)) return null;
  return { qtyIndex: qtyIdx, quantity, unitPrice, amount };
}

function stripLeadingIndex(words: readonly string[]): string[] {
  if (words.length >= 2 && /^\d{1,2}$/u.test(words[0]) && /\p{L}/u.test(words.slice(1).join(' '))) {
    return words.slice(1);
  }
  return [...words];
}

function tryMatchUnit(
  words: readonly string[],
  count: number,
  units: ReadonlySet<string>,
): { unit: string; remaining: string[] } | null {
  if (words.length <= count) return null;
  const candidate = words.slice(-count).join(' ');
  if (!units.has(stripMarks(fold(candidate, true)))) return null;
  const prev = words[words.length - count - 1];
  if (NUMBER_TOKEN.test(prev)) return null;
  const prefix = words.slice(0, -count);
  const nameWords = stripLeadingIndex(prefix);
  return nameWords.length > 0 && /\p{L}/u.test(nameWords.join(' ')) ? { unit: candidate, remaining: prefix } : null;
}

export function matchUnitSuffix(words: readonly string[]): { unit: string; remaining: string[] } | null {
  return tryMatchUnit(words, 2, TWO_WORD_UNITS) ?? tryMatchUnit(words, 1, ONE_WORD_UNITS);
}

function splitPlainPrefix(
  words: readonly string[],
  hasUnitCol: boolean,
): { name: string; unit: string | null; period: string | null; tailPrefix: string[] } | null {
  let rest = [...words];
  let unit: string | null = null;
  let period: string | null = null;
  const tailReversed: string[] = [];

  for (let pass = 0; pass < 2; pass += 1) {
    if (period === null && rest.length >= 2 && PERIOD_TOKEN.test(rest.at(-1)!)) {
      period = rest.pop()!;
      tailReversed.push(period);
      continue;
    }
    if (unit === null && hasUnitCol) {
      const matched = matchUnitSuffix(rest);
      if (matched) {
        unit = matched.unit;
        rest = matched.remaining;
        tailReversed.push(unit);
        continue;
      }
    }
    break;
  }
  const nameWords = stripLeadingIndex(rest);
  if (nameWords.length === 0 || !/\p{L}/u.test(nameWords.join(' '))) return null;
  return { name: nameWords.join(' '), unit, period, tailPrefix: tailReversed.reverse() };
}

function splitPipePrefix(
  cells: readonly string[],
  qtyCell: number,
  hasUnitCol: boolean,
): { name: string; unit: string | null; period: string | null; tailPrefix: string[] } | null {
  let endCell = qtyCell;
  let unit: string | null = null;
  const tailReversed: string[] = [];
  if (hasUnitCol && qtyCell >= 1) {
    const prevCell = cells[qtyCell - 1];
    endCell = qtyCell - 1;
    if (prevCell !== '' && !PERIOD_TOKEN.test(prevCell)) {
      unit = prevCell;
      tailReversed.push(unit);
    }
  }
  const leftWords = cells
    .slice(0, endCell)
    .filter((c) => c !== '')
    .flatMap((c) => c.split(/\s+/u));
  let period: string | null = null;
  if (leftWords.length >= 2 && PERIOD_TOKEN.test(leftWords.at(-1)!)) {
    period = leftWords.pop()!;
    tailReversed.push(period);
  }
  const nameWords = stripLeadingIndex(leftWords);
  if (nameWords.length === 0 || !/\p{L}/u.test(nameWords.join(' '))) return null;
  return { name: nameWords.join(' '), unit, period, tailPrefix: tailReversed.reverse() };
}

interface TableHeaderState {
  hasUnitCol: boolean;
  hasNumberColBeforeQty: boolean;
  hasClearQtyPriceHeader: boolean;
  skipRows: boolean;
}

const ALLOWED_BETWEEN_WORDS =
  /(?<![\p{L}\p{N}])(?:don vi tinh|don vi|dvt|uom|units?|list|net|gross|base|sale|vnd|dong)(?![\p{L}\p{N}])/gu;

function upperIsoCodesIn(rawLine: string): ReadonlySet<string> {
  const codes = new Set<string>();
  for (const token of rawLine.normalize('NFKC').match(/\b[A-Z]{3}\b/gu) ?? []) {
    const lower = token.toLowerCase();
    if (CURRENCY_CODES.has(lower)) codes.add(lower);
  }
  return codes;
}

function hasUnexpectedBetween(normBetween: string, isoCodes: ReadonlySet<string>): boolean {
  const cleaned = normBetween
    .replace(/\([^)]*\)/gu, ' ')
    .replace(ALLOWED_BETWEEN_WORDS, ' ')
    .replace(/[$€£₫]/gu, ' ');
  const tokens = cleaned.match(/[\p{L}\p{N}]+/gu) ?? [];
  return tokens.some((token) => !isoCodes.has(token));
}

function parsePipeHeader(rawLine: string, norm: string, isoCodes: ReadonlySet<string>): TableHeaderState | null {
  const normCells = rawLine.split('|').map((cell) => stripMarks(fold(cell, true)));
  const qtyIdx = normCells.findIndex((cell) => QTY_HEADER.test(cell));
  if (qtyIdx < 0 || !normCells.some((cell) => PRICE_HEADER.test(cell) || AMOUNT_HEADER.test(cell))) return null;
  const priceAfterIdx = normCells.findIndex((cell, idx) => idx > qtyIdx && PRICE_HEADER.test(cell));
  const skipRows =
    priceAfterIdx >= 0
      ? hasUnexpectedBetween(normCells.slice(qtyIdx + 1, priceAfterIdx).join(' '), isoCodes)
      : normCells.slice(0, qtyIdx).some((cell) => PRICE_HEADER.test(cell));
  return {
    hasUnitCol: UNIT_HEADER.test(norm),
    hasNumberColBeforeQty: normCells.slice(0, qtyIdx).some((cell) => EXTRA_NUM_COL.test(cell)),
    hasClearQtyPriceHeader: priceAfterIdx >= 0 && !skipRows,
    skipRows,
  };
}

function parseTableHeader(rawLine: string): TableHeaderState | null {
  const norm = stripMarks(fold(rawLine, true));
  const isoCodes = upperIsoCodesIn(rawLine);
  if (rawLine.includes('|')) return parsePipeHeader(rawLine, norm, isoCodes);
  const qtyMatch = QTY_HEADER.exec(norm);
  if (!qtyMatch || (!PRICE_HEADER.test(norm) && !AMOUNT_HEADER.test(norm))) return null;
  const beforeQty = norm.slice(0, qtyMatch.index);
  const afterQty = norm.slice(qtyMatch.index + qtyMatch[0].length);
  const priceAfter = PRICE_HEADER.exec(afterQty);
  const skipRows = priceAfter
    ? hasUnexpectedBetween(afterQty.slice(0, priceAfter.index), isoCodes)
    : PRICE_HEADER.test(beforeQty);
  return {
    hasUnitCol: UNIT_HEADER.test(norm),
    hasNumberColBeforeQty: EXTRA_NUM_COL.test(beforeQty),
    hasClearQtyPriceHeader: Boolean(priceAfter) && !skipRows,
    skipRows,
  };
}

function parseLineToRow(rawLine: string, header: TableHeaderState): PrintedRow | null {
  const { cells, tokens, hasPipe } = tokenizeLine(rawLine);
  const nums = extractNumbers(tokens);
  if (!nums) return null;
  const qtyToken = tokens[nums.qtyIndex];
  const exactCells = hasPipe && qtyToken.cellOffset === 0 && qtyToken.cell >= 1;
  const tokenBeforeQty = exactCells ? (cells[qtyToken.cell - 1] ?? null) : (tokens[nums.qtyIndex - 1]?.text ?? null);
  const prefix = exactCells
    ? splitPipePrefix(cells, qtyToken.cell, header.hasUnitCol)
    : splitPlainPrefix(
        tokens.slice(0, nums.qtyIndex).map((t) => t.text),
        header.hasUnitCol,
      );
  if (!prefix) return null;
  return {
    name: prefix.name,
    rawLine,
    hasNumberColBeforeQty: header.hasNumberColBeforeQty,
    hasClearQtyPriceHeader: header.hasClearQtyPriceHeader,
    tokenBeforeQty,
    tail: [...prefix.tailPrefix, nums.quantity],
    unit: prefix.unit,
    exactCells,
    quantity: nums.quantity,
    unitPrice: nums.unitPrice,
    amount: nums.amount,
    period: prefix.period,
  };
}

function isPipeDescUnitHeader(rawLine: string): boolean {
  const cells = rawLine.split('|').map((cell) => stripMarks(fold(cell, true)).trim());
  for (let i = 0; i < cells.length - 1; i += 1) {
    if (!UNIT_HEADER.test(cells[i + 1])) continue;
    if (DESC_ALWAYS_CELL.test(cells[i])) return true;
    if (DESC_COND_CELL.test(cells[i]) && (i + 2 >= cells.length || !QTY_HEADER.test(cells[i + 2]))) return true;
  }
  return false;
}

function isDescUnitHeader(rawLine: string): boolean {
  const norm = stripMarks(fold(rawLine, true));
  if (!QTY_HEADER.test(norm) && !PRICE_HEADER.test(norm) && !AMOUNT_HEADER.test(norm)) return false;
  if (rawLine.includes('|')) return isPipeDescUnitHeader(rawLine);
  if (DESC_ALWAYS_UNIT_RE.test(norm)) return true;
  for (const match of norm.matchAll(DESC_COND_UNIT_RE)) {
    const after = norm.slice(match.index + match[0].length).trimStart();
    if (!LEADING_QTY_RE.test(after)) return true;
  }
  return false;
}

export function descUnitTableLinesOf(sourceText: string): string[] {
  let active = false;
  const lines: string[] = [];
  for (const line of sourceText.split(/\r?\n/u)) {
    if (isDescUnitHeader(line)) {
      active = true;
      continue;
    }
    if (parseTableHeader(line) !== null) {
      active = false;
      continue;
    }
    if (active && line.trim() !== '') lines.push(line);
  }
  return lines;
}

export function printedRowsOf(sourceText: string): PrintedRow[] {
  let header: TableHeaderState = {
    hasUnitCol: false,
    hasNumberColBeforeQty: false,
    hasClearQtyPriceHeader: false,
    skipRows: false,
  };
  const rows: PrintedRow[] = [];
  for (const line of sourceText.split(/\r?\n/u)) {
    const nextHeader = parseTableHeader(line);
    if (nextHeader) {
      header = nextHeader;
      continue;
    }
    if (header.skipRows) continue;
    const row = parseLineToRow(line, header);
    if (row) rows.push(row);
  }
  return rows;
}
