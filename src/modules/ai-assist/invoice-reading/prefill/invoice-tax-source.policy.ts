import type { z } from 'zod';
import { Prisma } from '../../../../generated/prisma/client';
import type { invoiceFieldsSchema } from '../invoice-span.policy';
import type { LayoutResult } from './invoice-layout.policy';

type InvoiceFields = z.output<typeof invoiceFieldsSchema>;

export interface RawTaxEntry {
  label: string | null;
  ratePercent: string | null;
  amountOriginal: string;
}

export interface ResolvedTaxSource {
  rawLines: RawTaxEntry[];
  taxTotalOriginal: Prisma.Decimal | null;
  mismatch: boolean;
  legacy: boolean;
}

interface ParsedTaxItem {
  label: string | null;
  ratePercent: string | null;
  amount: string;
  dec: Prisma.Decimal;
}

function decOf(value: string | null | undefined): Prisma.Decimal | null {
  if (value === null || value === undefined) return null;
  try {
    return new Prisma.Decimal(value);
  } catch {
    return null;
  }
}

const toRawLines = (items: readonly ParsedTaxItem[]): RawTaxEntry[] =>
  items.map((t) => ({ label: t.label, ratePercent: t.ratePercent, amountOriginal: t.amount }));

const sumOf = (items: readonly ParsedTaxItem[]): Prisma.Decimal =>
  items.reduce((acc, t) => acc.plus(t.dec), new Prisma.Decimal(0));

function pickByTarget(
  target: Prisma.Decimal,
  table: readonly ParsedTaxItem[],
  tableSum: Prisma.Decimal,
  lineTax: readonly ParsedTaxItem[],
  lineSum: Prisma.Decimal,
): { chosen: readonly ParsedTaxItem[]; sum: Prisma.Decimal } | null {
  const combined = tableSum.plus(lineSum);
  if (target.equals(combined)) return { chosen: [...table, ...lineTax], sum: combined };
  if (target.equals(tableSum)) return { chosen: table, sum: tableSum };
  if (target.equals(lineSum)) return { chosen: lineTax, sum: lineSum };
  return null;
}

function pairDeduplicate(table: readonly ParsedTaxItem[], lineTax: readonly ParsedTaxItem[]): ParsedTaxItem[] {
  const used = new Set<number>();
  const kept: ParsedTaxItem[] = [...table];
  for (const item of lineTax) {
    const matchIdx = table.findIndex((t, idx) => !used.has(idx) && t.dec.equals(item.dec));
    if (matchIdx >= 0) {
      used.add(matchIdx);
    } else {
      kept.push(item);
    }
  }
  return kept;
}

function resolveBothSources(
  table: readonly ParsedTaxItem[],
  lineTax: readonly ParsedTaxItem[],
  taxTotalDec: Prisma.Decimal | null,
  diffDec: Prisma.Decimal | null,
  legacy: boolean,
): ResolvedTaxSource {
  const tableSum = sumOf(table);
  const lineSum = sumOf(lineTax);

  if (taxTotalDec !== null) {
    const step1 = pickByTarget(taxTotalDec, table, tableSum, lineTax, lineSum);
    if (step1) {
      const mismatch = diffDec !== null && diffDec.greaterThan(0) && !diffDec.equals(step1.sum);
      return { rawLines: toRawLines(step1.chosen), taxTotalOriginal: step1.sum, mismatch, legacy };
    }
  }

  if (diffDec !== null) {
    const step2 = pickByTarget(diffDec, table, tableSum, lineTax, lineSum);
    if (step2) {
      const mismatch = taxTotalDec !== null && !taxTotalDec.equals(step2.sum);
      return { rawLines: toRawLines(step2.chosen), taxTotalOriginal: step2.sum, mismatch, legacy };
    }
  }

  const deduped = pairDeduplicate(table, lineTax);
  const dedupedSum = sumOf(deduped);
  const mismatch = taxTotalDec !== null && !dedupedSum.equals(taxTotalDec);
  if (mismatch && taxTotalDec !== null) {
    return {
      rawLines: [{ label: null, ratePercent: null, amountOriginal: taxTotalDec.toFixed() }],
      taxTotalOriginal: taxTotalDec,
      mismatch: true,
      legacy,
    };
  }
  return { rawLines: toRawLines(deduped), taxTotalOriginal: dedupedSum, mismatch, legacy };
}

function parseTaxItems(
  items: ReadonlyArray<{ label: string | null; ratePercent: string | null; amount: string | null }>,
): ParsedTaxItem[] | null {
  const parsed: ParsedTaxItem[] = [];
  for (const item of items) {
    const dec = decOf(item.amount);
    if (dec === null || item.amount === null) return null;
    parsed.push({ label: item.label, ratePercent: item.ratePercent, amount: item.amount, dec });
  }
  return parsed;
}

function resolveSingleSource(
  all: readonly ParsedTaxItem[],
  hasLineTax: boolean,
  taxTotalDec: Prisma.Decimal | null,
  legacy: boolean,
): ResolvedTaxSource {
  const lineSum = sumOf(all);
  const mismatch = taxTotalDec !== null && !lineSum.equals(taxTotalDec);
  const preferTotal = mismatch && taxTotalDec !== null && (hasLineTax || taxTotalDec.greaterThan(lineSum));
  if (preferTotal) {
    return {
      rawLines: [{ label: null, ratePercent: null, amountOriginal: taxTotalDec.toFixed() }],
      taxTotalOriginal: taxTotalDec,
      mismatch: true,
      legacy,
    };
  }
  return { rawLines: toRawLines(all), taxTotalOriginal: lineSum, mismatch, legacy };
}

function totalMinusSubtotalOf(fields: InvoiceFields['fields']): Prisma.Decimal | null {
  const subDec = decOf(fields.subtotal?.value ?? fields.netAmount.value);
  const totDec = decOf(fields.total?.value);
  return subDec !== null && totDec !== null ? totDec.minus(subDec) : null;
}

function resolveTaxTotalFallback(taxTotalDec: Prisma.Decimal | null, legacy: boolean): ResolvedTaxSource {
  if (taxTotalDec !== null && taxTotalDec.greaterThan(0)) {
    return {
      rawLines: [{ label: null, ratePercent: null, amountOriginal: taxTotalDec.toFixed() }],
      taxTotalOriginal: taxTotalDec,
      mismatch: false,
      legacy,
    };
  }
  return { rawLines: [], taxTotalOriginal: null, mismatch: false, legacy };
}

/** Resolves tax lines and total from tax table, tax-classified item lines, and header taxTotal (S7). */
export function resolveTaxesSource(result: InvoiceFields, layout: LayoutResult): ResolvedTaxSource {
  const legacy = result.fields.taxTotal === undefined;
  const taxTotalDec = decOf(result.fields.taxTotal?.value);
  const tableParsed = parseTaxItems(
    (result.taxLines ?? []).map((t) => ({ label: t.label.value, ratePercent: t.rate.value, amount: t.amount.value })),
  );
  const lineParsed = parseTaxItems(
    layout.classified
      .filter((c) => c.kind === 'TAX')
      .map((c) => ({ label: c.line.description.value, ratePercent: null, amount: c.line.amount.value })),
  );

  if (!tableParsed || !lineParsed || tableParsed.length + lineParsed.length === 0) {
    return resolveTaxTotalFallback(taxTotalDec, legacy);
  }
  if (tableParsed.length > 0 && lineParsed.length > 0) {
    return resolveBothSources(tableParsed, lineParsed, taxTotalDec, totalMinusSubtotalOf(result.fields), legacy);
  }
  return resolveSingleSource([...tableParsed, ...lineParsed], lineParsed.length > 0, taxTotalDec, legacy);
}
