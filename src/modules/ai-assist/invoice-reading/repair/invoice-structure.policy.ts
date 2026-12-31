import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold, stripMarks } from '../../invocation/text-fold.policy';
import { numberPattern } from '../invoice-number.policy';
import { periodOf } from './invoice-date.policy';
import type { RepairMarks } from './invoice-repair.types';
import { descUnitTableLinesOf, matchUnitSuffix } from './invoice-row.policy';

const normWord = (text: string): string => stripMarks(fold(text, true)).trim();
const NUMBER_WORD_RE = /^\d+(?:[.,]\d+)?$/u;
const LEADING_INDEX_RE = /^(\d{2})\s+(?=\p{L})/u;
const TRAILING_PAREN_RE = /^(.+?)\s*\(([^()]+)\)\s*$/u;
const RANGE_MARKER_RE = /[–—]|\s-\s/u;
const PERIOD_LABEL_RE = /^(?:ky dich vu|service period|billing period|period)\s*:/u;

function startsWithKnownUnit(rest: string): boolean {
  const words = rest.trim().split(/\s+/u).filter(Boolean);
  if (words.length === 0) return false;
  return (
    matchUnitSuffix(['x', words[0]]) !== null ||
    (words.length >= 2 && matchUnitSuffix(['x', words[0], words[1]]) !== null)
  );
}

function recordRepair(repaired: Map<string, string | null>, path: string, original: string): void {
  if (!repaired.has(path)) repaired.set(path, original);
}

function recordCleaned(marks: RepairMarks, path: string, original: string, protectedPaths: ReadonlySet<string>): void {
  if (!protectedPaths.has(path) && !marks.cleaned.has(path)) {
    marks.cleaned.set(path, original);
  }
}

function applyRule2LeadingIndex(
  lines: InvoiceParsedV2['lines'],
  marks: RepairMarks,
  g4Fixed: ReadonlySet<string>,
): void {
  if (lines.length === 0) return;
  const parsed: Array<{ original: string; seq: number; rest: string }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const original = lines[i].description?.text.trim() ?? '';
    const match = LEADING_INDEX_RE.exec(original);
    if (!match || Number(match[1]) !== i + 1) return;
    const rest = original.slice(match[0].length);
    if (!rest) return;
    parsed.push({ original, seq: Number(match[1]), rest });
  }
  if (parsed.length === 1 && startsWithKnownUnit(parsed[0].rest)) return;
  for (const [i, item] of parsed.entries()) {
    const path = `lines.${i}.description`;
    recordRepair(marks.repaired, path, lines[i].description!.text);
    recordCleaned(marks, path, lines[i].description!.text, g4Fixed);
    lines[i].description = { text: item.rest };
  }
}

function matchesDescFollowedByQty(tableLines: readonly string[], desc: string, qty: string | undefined): boolean {
  const normDesc = normWord(desc);
  const normQty = qty ? normWord(qty) : '';
  if (!normDesc || !normQty) return false;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(normDesc)}\\s+${escapeRegExp(normQty)}(?![\\p{L}\\p{N}])`,
    'u',
  );
  return tableLines.some((row) => pattern.test(normWord(row)));
}

function applyRule1GluedUnit(
  lines: InvoiceParsedV2['lines'],
  rawLines: InvoiceParsedV2['lines'],
  sourceText: string,
  marks: RepairMarks,
  g4Repaired: ReadonlySet<string>,
): Set<string> {
  const fixed = new Set<string>();
  const tableLines = descUnitTableLinesOf(sourceText);
  if (tableLines.length === 0 || lines.length < 2) return fixed;
  const hasKnownUnit = rawLines.some((line) => {
    const words = line.description?.text.trim().split(/\s+/u).filter(Boolean) ?? [];
    return matchUnitSuffix(words) !== null;
  });
  if (!hasKnownUnit) return fixed;

  const candidates = lines.flatMap((line, index) => {
    const path = `lines.${index}.description`;
    if (g4Repaired.has(path)) return [];
    const desc = line.description?.text.trim() ?? '';
    const words = desc.split(/\s+/u).filter(Boolean);
    if (words.length < 2) return [];
    const last = words.at(-1)!;
    const prev = words.at(-2)!;
    if (/\d/u.test(last) || NUMBER_WORD_RE.test(prev) || /^\p{Lu}/u.test(last)) return [];
    if (!matchesDescFollowedByQty(tableLines, desc, line.quantity?.text)) return [];
    return [{ index, path, desc, words, lastNorm: normWord(last), prevNorm: normWord(prev) }];
  });

  for (const cand of candidates) {
    const hasDistinctPair = candidates.some(
      (other) => other.index !== cand.index && other.lastNorm === cand.lastNorm && other.prevNorm !== cand.prevNorm,
    );
    if (!hasDistinctPair) continue;
    recordRepair(marks.repaired, cand.path, lines[cand.index].description!.text);
    marks.cleaned.delete(cand.path);
    lines[cand.index].description = { text: cand.words.slice(0, -1).join(' ') };
    fixed.add(cand.path);
  }
  return fixed;
}

function lineContainsDesc(rawRow: string, line: InvoiceParsedV2['lines'][number]): boolean {
  const desc = line.description?.text.trim() ?? '';
  if (!desc) return false;
  const normRow = normWord(rawRow);
  const descRe = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(normWord(desc))}(?![\\p{L}\\p{N}])`, 'u');
  return descRe.test(normRow);
}

function lineContainsAmount(rawRow: string, line: InvoiceParsedV2['lines'][number]): boolean {
  const amount = line.amount?.text.trim() ?? '';
  return amount !== '' && numberPattern(amount).test(fold(rawRow, true));
}

function lineContainsDescAndAmount(rawRow: string, line: InvoiceParsedV2['lines'][number]): boolean {
  return lineContainsDesc(rawRow, line) && lineContainsAmount(rawRow, line);
}

function linePrintsOwnPeriod(nonEmptyRows: readonly string[], line: InvoiceParsedV2['lines'][number]): boolean {
  const desc = line.description?.text.trim() ?? '';
  const period = line.period?.text.trim() ?? '';
  if (!desc || !period) return false;
  const descRe = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(normWord(desc))}(?![\\p{L}\\p{N}])`, 'u');
  const normPeriod = normWord(period);
  return nonEmptyRows.some((row) => {
    const normRow = normWord(row);
    return descRe.test(normRow) && normRow.includes(normPeriod);
  });
}

function applyRule4CopiedPeriod(lines: InvoiceParsedV2['lines'], sourceText: string, marks: RepairMarks): void {
  if (lines.length < 2) return;
  const periods = lines.map((l) => (l.period?.text ? periodOf(l.period.text.trim()) : null));
  if (periods[0] === null || periods.some((p) => p !== periods[0])) return;

  const nonEmptyRows = sourceText
    .split(/\r?\n/u)
    .map((row) => row.trim())
    .filter(Boolean);
  const labelIndexes = nonEmptyRows.flatMap((row, idx) => (PERIOD_LABEL_RE.test(normWord(row)) ? [idx] : []));
  if (labelIndexes.length !== 1) return;
  const labelIdx = labelIndexes[0];
  if (labelIdx === 0) return;

  const rowAbove = nonEmptyRows[labelIdx - 1];
  const aboveMatches = lines.flatMap((line, idx) => (lineContainsDesc(rowAbove, line) ? [idx] : []));
  if (aboveMatches.length !== 1 || !lineContainsAmount(rowAbove, lines[aboveMatches[0]])) return;
  const anchorIdx = aboveMatches[0];

  const rowsBelow = nonEmptyRows.slice(labelIdx + 1);
  const hasOtherLineBelow = rowsBelow.some((row) =>
    lines.some((line, idx) => idx !== anchorIdx && lineContainsDescAndAmount(row, line)),
  );
  if (!hasOtherLineBelow) return;

  for (const [idx, line] of lines.entries()) {
    if (idx === anchorIdx || linePrintsOwnPeriod(nonEmptyRows, line)) continue;
    const path = `lines.${idx}.period`;
    recordRepair(marks.repaired, path, line.period!.text);
    line.period = null;
  }
}

function applyRule3TrailingPeriod(
  lines: InvoiceParsedV2['lines'],
  marks: RepairMarks,
  protectedPaths: ReadonlySet<string>,
): void {
  for (const [i, line] of lines.entries()) {
    const original = line.description?.text ?? '';
    const trimmed = original.trim();
    const match = TRAILING_PAREN_RE.exec(trimmed);
    if (!match) continue;
    const inner = match[2].trim();
    if (!/\p{L}/u.test(inner) || RANGE_MARKER_RE.test(inner)) continue;
    const innerPeriod = periodOf(inner);
    if (innerPeriod === null) continue;

    const path = `lines.${i}.description`;
    const linePeriodText = line.period?.text.trim() ?? '';
    if (!linePeriodText) {
      recordCleaned(marks, path, original, protectedPaths);
      continue;
    }
    if (periodOf(linePeriodText) !== innerPeriod) continue;
    recordRepair(marks.repaired, path, original);
    recordCleaned(marks, path, original, protectedPaths);
    line.description = { text: match[1].trim() };
  }
}

export function repairLineStructure(
  lines: InvoiceParsedV2['lines'],
  sourceText: string,
  marks: RepairMarks,
  rawLines: InvoiceParsedV2['lines'] = lines,
): void {
  const g4Repaired = new Set(marks.repaired.keys());
  const g4Fixed = new Set([...g4Repaired, ...marks.doubted]);
  applyRule2LeadingIndex(lines, marks, g4Fixed);
  const rule1Fixed = applyRule1GluedUnit(lines, rawLines, sourceText, marks, g4Repaired);
  applyRule4CopiedPeriod(lines, sourceText, marks);
  const protectedPaths = new Set([...g4Fixed, ...rule1Fixed]);
  applyRule3TrailingPeriod(lines, marks, protectedPaths);
}
