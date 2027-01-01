import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold, stripMarks } from '../../invocation/text-fold.policy';
import {
  dateOf,
  dayFirstDateOf,
  hasDateSpan,
  isPartialPeriodText,
  partialPeriodInfoOf,
  periodOf,
} from './invoice-date.policy';
import {
  descUnitTableLinesOf,
  matchUnitSuffix,
  printedRowsOf,
  samePrintedNumber,
  type PrintedRow,
} from './invoice-row.policy';
import {
  currencyCodes,
  currencyOf,
  currencySymbols,
  groupedNumberOf,
  groupSeparatorOf,
  hasDeclaredNonVndCurrency,
  inferredCurrencyOf,
  isUsdDollarSource,
  isVietnameseInvoice,
  printsEnglishMoney,
} from './invoice-source-format.policy';
import type { MoneyText, RepairMarks } from './invoice-repair.types';
import { isPlainCreditPaper, repairParenthesizedAmounts } from './invoice-sign.policy';
import { repairLineStructure } from './invoice-structure.policy';
import { repairTaxHeader, shouldDowngradeTaxTotal } from './invoice-tax-repair.policy';

export interface RepairedInvoice {
  parsed: InvoiceParsedV2;
  repaired: ReadonlyMap<string, string | null>;
  doubted: ReadonlySet<string>;
  cleaned: ReadonlyMap<string, string>;
  signed: ReadonlySet<string>;
}

const DATE_LABEL_PREFIX = /^(?:ngay|ngay lap|ngay xuat|ngay ky|date|issue date|issued on|invoice date)\s*:?\s*$/u;
const NUMERIC_DATE_END = /(\d{4}-\d{2}-\d{2}|\d{1,2}([/.-])\d{1,2}\2\d{4})$/u;

function stripDateLabel(raw: string): string | null {
  const trimmed = raw.trim();
  const match = NUMERIC_DATE_END.exec(trimmed);
  if (!match || match.index === 0) return null;
  const prefix = stripMarks(fold(trimmed.slice(0, match.index), true)).trim();
  return DATE_LABEL_PREFIX.test(prefix) ? match[1] : null;
}

type MatchKind = 'EXACT' | 'GLUED' | 'MISSING_NUM';

interface RowCandidate {
  rowIndex: number;
  row: PrintedRow;
  kind: MatchKind;
  includesQuantity: boolean;
  moneyMatches: number;
  qtyMatch: number;
}

const cleanName = (text: string): string => fold(text, true).trim();

function matchDescription(desc: string, row: PrintedRow): { kind: MatchKind; includesQuantity: boolean } | null {
  const normDesc = cleanName(desc);
  const normName = cleanName(row.name);
  if (!normDesc || !normName) return null;
  if (normDesc === normName) return { kind: 'EXACT', includesQuantity: false };
  if (row.period && normDesc === cleanName(`${row.name} ${row.period}`)) {
    return { kind: 'EXACT', includesQuantity: false };
  }
  for (let count = 1; count <= row.tail.length; count += 1) {
    const glued = cleanName(`${row.name} ${row.tail.slice(0, count).join(' ')}`);
    if (normDesc === glued) return { kind: 'GLUED', includesQuantity: count === row.tail.length };
  }
  if (normName.startsWith(`${normDesc} `) && /^\d+$/u.test(normName.slice(normDesc.length).trim())) {
    return { kind: 'MISSING_NUM', includesQuantity: false };
  }
  return null;
}

function scoreRowMatch(
  line: InvoiceParsedV2['lines'][number],
  row: PrintedRow,
): { moneyMatches: number; qtyMatch: number } | null {
  const moneyMatches =
    Number(samePrintedNumber(line.unitPrice?.text, row.unitPrice)) +
    Number(samePrintedNumber(line.amount?.text, row.amount));
  if (moneyMatches === 0) return null;
  return { moneyMatches, qtyMatch: Number(samePrintedNumber(line.quantity?.text, row.quantity)) };
}

function hasUnclearColumnConflict(line: InvoiceParsedV2['lines'][number], row: PrintedRow): boolean {
  if (row.hasClearQtyPriceHeader || !line.quantity?.text) return false;
  if (samePrintedNumber(line.quantity.text, row.quantity)) return false;
  const swapped =
    samePrintedNumber(line.quantity.text, row.unitPrice) && samePrintedNumber(line.unitPrice?.text, row.quantity);
  const preceded = row.tokenBeforeQty !== null && samePrintedNumber(line.quantity.text, row.tokenBeforeQty);
  return swapped || preceded;
}

function candidateFor(
  line: InvoiceParsedV2['lines'][number],
  row: PrintedRow,
  rowIndex: number,
  exactOnly: boolean,
): RowCandidate | null {
  if (hasUnclearColumnConflict(line, row)) return null;
  const desc = line.description?.text;
  const matched = desc ? matchDescription(desc, row) : null;
  if (!matched || (matched.kind === 'EXACT') !== exactOnly) return null;
  const score = scoreRowMatch(line, row);
  return score ? { rowIndex, row, kind: matched.kind, includesQuantity: matched.includesQuantity, ...score } : null;
}

function sameRowContent(a: PrintedRow, b: PrintedRow): boolean {
  return (
    a.name === b.name &&
    a.unit === b.unit &&
    a.period === b.period &&
    a.quantity === b.quantity &&
    a.unitPrice === b.unitPrice &&
    a.amount === b.amount &&
    a.exactCells === b.exactCells
  );
}

function pickBestCandidate(candidates: readonly RowCandidate[]): RowCandidate | null {
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort((a, b) => b.moneyMatches - a.moneyMatches || b.qtyMatch - a.qtyMatch);
  const top = sorted[0];
  const tied = sorted.filter((c) => c.moneyMatches === top.moneyMatches && c.qtyMatch === top.qtyMatch);
  if (tied.length > 1 && tied.some((c) => !sameRowContent(c.row, top.row))) return null;
  return top;
}

function canStripGluedUnit(candidate: RowCandidate, allRows: readonly PrintedRow[]): boolean {
  if (candidate.includesQuantity || candidate.row.exactCells) return true;
  if (allRows.length < 2 || allRows.some((r) => r.unit === null)) return false;
  return candidate.row.unit !== null && !/\s/u.test(candidate.row.unit.trim());
}

function applyRowToLine(
  line: InvoiceParsedV2['lines'][number],
  index: number,
  candidate: RowCandidate,
  allRows: readonly PrintedRow[],
  sourceFolded: string,
  repaired: Map<string, string | null>,
  doubted: Set<string>,
): void {
  const { row, kind } = candidate;
  const nameVerbatimInRow = fold(row.rawLine, true).includes(fold(row.name, true));
  if (kind === 'MISSING_NUM') {
    if (nameVerbatimInRow && !row.hasNumberColBeforeQty) {
      repaired.set(`lines.${index}.description`, line.description?.text ?? null);
      line.description = { text: row.name };
    } else {
      doubted.add(`lines.${index}.description`);
    }
  } else if (kind === 'GLUED') {
    if (nameVerbatimInRow && canStripGluedUnit(candidate, allRows)) {
      repaired.set(`lines.${index}.description`, line.description?.text ?? null);
      line.description = { text: row.name };
    } else {
      doubted.add(`lines.${index}.description`);
    }
  }
  applyRowValues(line, index, row, sourceFolded, repaired);
}

function applyRowPeriod(
  line: InvoiceParsedV2['lines'][number],
  index: number,
  period: string | null,
  sourceFolded: string,
  repaired: Map<string, string | null>,
): void {
  if (period === null) return;
  const rawPeriod = line.period?.text.trim() ?? '';
  const verbatim = rawPeriod !== '' && sourceFolded.includes(fold(rawPeriod, true));
  if (verbatim && periodOf(rawPeriod) === periodOf(period)) return;
  repaired.set(`lines.${index}.period`, line.period?.text ?? null);
  line.period = { text: period };
}

function applyRowValues(
  line: InvoiceParsedV2['lines'][number],
  index: number,
  row: PrintedRow,
  sourceFolded: string,
  repaired: Map<string, string | null>,
): void {
  const checks: Array<['quantity' | 'unitPrice' | 'amount', string]> = [
    ['quantity', row.quantity],
    ['unitPrice', row.unitPrice],
    ['amount', row.amount],
  ];
  for (const [key, expected] of checks) {
    if (samePrintedNumber(line[key]?.text, expected)) continue;
    repaired.set(`lines.${index}.${key}`, line[key]?.text ?? null);
    line[key] = { text: expected };
  }
  applyRowPeriod(line, index, row.period, sourceFolded, repaired);
}

function cloneHeader(header: InvoiceParsedV2['header']): InvoiceParsedV2['header'] {
  if ('taxLines' in header && Array.isArray(header.taxLines)) {
    return { ...header, taxLines: header.taxLines.map((t) => ({ ...t })) };
  }
  return { ...header };
}

function cloneParsed(parsed: InvoiceParsedV2): InvoiceParsedV2 {
  return {
    ...parsed,
    header: cloneHeader(parsed.header),
    lines: parsed.lines.map((l) => ({ ...l })),
  };
}

function matchRowsPass(
  lines: InvoiceParsedV2['lines'],
  rows: readonly PrintedRow[],
  usedRows: Set<number>,
  matchedLines: Map<number, RowCandidate>,
  exactOnly: boolean,
): void {
  for (const [lineIdx, line] of lines.entries()) {
    if (matchedLines.has(lineIdx)) continue;
    const candidates = rows
      .map((row, rowIdx) => (usedRows.has(rowIdx) ? null : candidateFor(line, row, rowIdx, exactOnly)))
      .filter((c): c is RowCandidate => c !== null);
    const best = pickBestCandidate(candidates);
    if (best) {
      usedRows.add(best.rowIndex);
      matchedLines.set(lineIdx, best);
    }
  }
}

const AFTER_DESC_NUM_OR_CUR = /^(?:\d|[-−(]\s*\d|[$€£₫đ]|(?:vnđ|vnd|đồng)(?![\p{L}\p{N}]))/iu;
const LEADING_ISO_CURRENCY = /^([A-Z]{3})(?![\p{L}\p{N}])/u;

function isFollowedByValueOrEnd(rawLine: string, desc: string): boolean | null {
  const normRaw = rawLine
    .normalize('NFKC')
    .replace(/[\uFE00-\uFE0F]/gu, '')
    .replace(/\p{Cf}/gu, ' ')
    .replace(/\s+/gu, ' ');
  const foldedLine = fold(rawLine, true);
  const foldedDesc = fold(desc, true).trim();
  if (!foldedDesc) return null;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(foldedDesc)}(?![\\p{L}\\p{N}])`, 'gu');
  let found = false;
  for (const match of foldedLine.matchAll(pattern)) {
    found = true;
    const end = match.index + match[0].length;
    const foldedTail = foldedLine.slice(end).replace(/^[\s|]+/u, '');
    if (foldedTail === '' || AFTER_DESC_NUM_OR_CUR.test(foldedTail)) continue;
    const rawTail = normRaw.length === foldedLine.length ? normRaw.slice(end).replace(/^[\s|]+/u, '') : '';
    const iso = LEADING_ISO_CURRENCY.exec(rawTail);
    if (iso && currencyCodes.has(iso[1].toUpperCase())) continue;
    return false;
  }
  return found ? true : null;
}

function repairDescUnitInArbitraryTables(
  lines: InvoiceParsedV2['lines'],
  sourceText: string,
  repaired: Map<string, string | null>,
  doubted: Set<string>,
): void {
  const tableLines = descUnitTableLinesOf(sourceText);
  if (tableLines.length === 0 || lines.length === 0) return;
  for (const [index, line] of lines.entries()) {
    const path = `lines.${index}.description`;
    if (repaired.has(path) || doubted.has(path)) continue;
    const rawDesc = line.description?.text.trim() ?? '';
    if (!rawDesc) continue;
    const verdicts = tableLines
      .map((row) => isFollowedByValueOrEnd(row, rawDesc))
      .filter((v): v is boolean => v !== null);
    if (verdicts.length === 0 || verdicts.some((ok) => !ok)) continue;
    const matched = matchUnitSuffix(rawDesc.split(/\s+/u));
    if (matched) {
      repaired.set(path, line.description!.text);
      line.description = { text: matched.remaining.join(' ') };
    } else {
      doubted.add(path);
    }
  }
}

export function repairInvoice(parsed: InvoiceParsedV2, readMoney?: MoneyText): RepairedInvoice {
  const copy = cloneParsed(parsed);
  const rawLines = parsed.lines.map((l) => ({ ...l }));
  const marks: RepairMarks = {
    repaired: new Map<string, string | null>(),
    doubted: new Set<string>(),
    cleaned: new Map<string, string>(),
    signed: new Set<string>(),
  };

  if (copy.header.issuedOn?.text) {
    const stripped = stripDateLabel(copy.header.issuedOn.text);
    if (stripped !== null) copy.header.issuedOn = { text: stripped };
  }

  const rows = printedRowsOf(copy.sourceText);
  if (rows.length > 0 && copy.lines.length > 0) {
    const usedRows = new Set<number>();
    const matchedLines = new Map<number, RowCandidate>();
    matchRowsPass(copy.lines, rows, usedRows, matchedLines, true);
    matchRowsPass(copy.lines, rows, usedRows, matchedLines, false);
    const sourceFolded = fold(copy.sourceText, true);
    for (const [lineIdx, candidate] of matchedLines) {
      applyRowToLine(copy.lines[lineIdx], lineIdx, candidate, rows, sourceFolded, marks.repaired, marks.doubted);
    }
  }

  repairDescUnitInArbitraryTables(copy.lines, copy.sourceText, marks.repaired, marks.doubted);
  repairTaxHeader(copy.header, copy.sourceText, marks.repaired);
  repairLineStructure(copy.lines, copy.sourceText, marks, rawLines);
  if (readMoney) repairParenthesizedAmounts(copy, rawLines, readMoney, marks);
  return { parsed: copy, ...marks };
}

export {
  currencyCodes,
  currencyOf,
  currencySymbols,
  dateOf,
  dayFirstDateOf,
  groupedNumberOf,
  groupSeparatorOf,
  hasDateSpan,
  hasDeclaredNonVndCurrency,
  inferredCurrencyOf,
  isPartialPeriodText,
  isPlainCreditPaper,
  isUsdDollarSource,
  isVietnameseInvoice,
  partialPeriodInfoOf,
  periodOf,
  printsEnglishMoney,
  shouldDowngradeTaxTotal,
};
