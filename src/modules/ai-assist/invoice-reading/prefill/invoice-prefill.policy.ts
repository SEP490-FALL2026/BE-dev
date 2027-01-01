import type { z } from 'zod';
import { Prisma } from '../../../../generated/prisma/client';
import type { invoiceFieldsSchema } from '../invoice-span.policy';
import type { InvoiceReadingTarget } from '../invoice-reading.types';
import { convertToVnd } from './invoice-fx.policy';
import { layoutOf, type LayoutResult } from './invoice-layout.policy';
import type {
  InvoicePrefill,
  PrefillCell,
  PrefillExchange,
  PrefillField,
  PrefillLine,
  PrefillOrigin,
  PrefillReason,
  PrefillTax,
  PrefillWarning,
} from './invoice-prefill.types';
import { classifyTaxes, type RawTaxLineInput } from './invoice-tax-classification.policy';

type InvoiceFields = z.output<typeof invoiceFieldsSchema>;
type ReadingField = InvoiceFields['fields']['vendorInvoiceNumber'];

export interface BuildInvoicePrefillInput {
  result: InvoiceFields;
  textSource: 'PDF_TEXT' | 'OCR' | null;
  target: InvoiceReadingTarget;
  targetPlanName?: string | null;
  liveSubscriptionLineIds?: readonly string[];
  earliestDuePeriod?: string | null;
  numberTaken?: boolean;
  exchangeRate?: { currency: string; rate: string; rateDate: string } | null;
  cardFeeBp: number;
  signConflict?: boolean;
  creditPaper?: boolean;
}

const ALL_FIELDS: readonly PrefillField[] = [
  'link',
  'vendorInvoiceNumber',
  'issuedOn',
  'servicePeriodMonth',
  'quantity',
  'unitPriceOriginal',
  'netAmount',
  'deductibleTax',
  'nonDeductibleTax',
  'paymentSource',
  'exchange',
];

const CHECK_TO_FIELDS: Readonly<Record<string, readonly PrefillField[]>> = {
  TAX_TOTAL_MISMATCH: ['deductibleTax', 'nonDeductibleTax'],
  TAX_RATE_MISMATCH: ['deductibleTax', 'nonDeductibleTax'],
  TOTAL_MISMATCH: ['netAmount', 'deductibleTax', 'nonDeductibleTax'],
  SUBTOTAL_MISMATCH: ['netAmount', 'deductibleTax', 'nonDeductibleTax'],
  LINE_AMOUNT_MISMATCH: ['quantity', 'unitPriceOriginal'],
  FUTURE_ISSUE_DATE: ['issuedOn'],
};

const FIELD_REASONS = new Set<PrefillReason>(['NOT_VERBATIM', 'AMBIGUOUS', 'FUTURE_DATE', 'SUM_MISMATCH', 'OCR']);

const makeCell = (origin: PrefillOrigin, review: 'OK' | 'CHECK', reasons: PrefillReason[] = []): PrefillCell => ({
  origin,
  review,
  reasons: [...reasons],
});

function addReason(cell: PrefillCell, reason: PrefillReason): void {
  if (!cell.reasons.includes(reason)) cell.reasons.push(reason);
}

function decOf(value: string | null | undefined): Prisma.Decimal | null {
  if (value === null || value === undefined) return null;
  try {
    return new Prisma.Decimal(value);
  } catch {
    return null;
  }
}

const roundVnd = (value: Prisma.Decimal): string => value.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toFixed(0);

function targetLinkOf(target: InvoiceReadingTarget): Record<string, string> | null {
  if (target.kind === 'REQUEST' && target.requestId) return { requestId: target.requestId };
  if (target.kind === 'SUBSCRIPTION' && target.subscriptionId) return { subscriptionId: target.subscriptionId };
  if (target.kind === 'LICENSE_LOT' && target.licenseLotId) return { licenseLotId: target.licenseLotId };
  return null;
}

function resolveLink(
  target: InvoiceReadingTarget,
  layout: LayoutResult,
  liveIds: readonly string[],
  body: Record<string, unknown>,
  missing: PrefillField[],
): PrefillCell {
  const linkObj = targetLinkOf(target);
  if (!linkObj) {
    missing.push('link');
    return makeCell('NONE', 'CHECK', ['LINK_UNKNOWN']);
  }
  body.link = linkObj;
  const cell = makeCell('DEFAULT', 'OK');
  if (target.kind !== 'SUBSCRIPTION') return cell;

  const planLines = layout.classified.filter((c) => c.kind === 'PLAN').map((c) => c.line);
  if (planLines.length === 0) return cell;
  if (planLines.some((l) => !l.subscriptionLineId)) {
    cell.review = 'CHECK';
    addReason(cell, 'LINES_NOT_MATCHED');
    return cell;
  }
  const unique = [...new Set(planLines.map((l) => l.subscriptionLineId!))];
  if (!(liveIds.length > 0 && liveIds.every((id) => unique.includes(id)))) body.subscriptionLineIds = unique;
  return cell;
}

function resolveSimpleField(
  field: ReadingField,
  bodyKey: 'vendorInvoiceNumber' | 'issuedOn',
  body: Record<string, unknown>,
  missing: PrefillField[],
): PrefillCell {
  if (field.value === null) {
    missing.push(bodyKey);
    return makeCell('NONE', 'CHECK');
  }
  body[bodyKey] = field.value;
  const reason =
    field.reason && FIELD_REASONS.has(field.reason as PrefillReason) ? (field.reason as PrefillReason) : null;
  return makeCell('READ', field.status === 'NEEDS_CHECK' ? 'CHECK' : 'OK', reason ? [reason] : []);
}

function resolveServicePeriod(
  target: InvoiceReadingTarget,
  layout: LayoutResult,
  issuedOn: string | null,
  earliestDuePeriod: string | null | undefined,
  body: Record<string, unknown>,
  missing: PrefillField[],
): PrefillCell {
  const planLines = layout.classified.filter((c) => c.kind === 'PLAN').map((c) => c.line);
  const periods = [...new Set(planLines.map((l) => l.period.value).filter((p): p is string => p !== null))];
  if (periods.length === 1) {
    body.servicePeriodMonth = periods[0];
    return makeCell('READ', planLines.some((l) => l.period.status === 'NEEDS_CHECK') ? 'CHECK' : 'OK');
  }
  if (periods.length > 1) {
    missing.push('servicePeriodMonth');
    return makeCell('NONE', 'CHECK', ['MIXED_PERIODS']);
  }
  if (target.kind !== 'LICENSE_LOT' && earliestDuePeriod) {
    body.servicePeriodMonth = earliestDuePeriod;
    return makeCell('DERIVED', 'CHECK', ['FROM_DUE_PERIOD']);
  }
  if (issuedOn && /^\d{4}-\d{2}/.test(issuedOn)) {
    body.servicePeriodMonth = issuedOn.slice(0, 7);
    return makeCell('DERIVED', 'CHECK', ['FROM_ISSUE_DATE']);
  }
  missing.push('servicePeriodMonth');
  return makeCell('NONE', 'CHECK');
}

interface ResolvedTaxSource {
  rawLines: Array<{ label: string | null; ratePercent: string | null; amountOriginal: string }>;
  taxTotalOriginal: Prisma.Decimal | null;
  mismatch: boolean;
  legacy: boolean;
}

function resolveTaxesSource(result: InvoiceFields, layout: LayoutResult): ResolvedTaxSource {
  const legacy = result.fields.taxTotal === undefined;
  const taxTotalDec = decOf(result.fields.taxTotal?.value);
  const reclassified = layout.classified.filter((c) => c.kind === 'TAX').map((c) => c.line);
  const allTaxLines = [
    ...(result.taxLines ?? []).map((t) => ({
      label: t.label.value,
      ratePercent: t.rate.value,
      amount: t.amount.value,
    })),
    ...reclassified.map((l) => ({ label: l.description.value, ratePercent: null, amount: l.amount.value })),
  ];
  if (allTaxLines.length > 0 && allTaxLines.every((t) => decOf(t.amount) !== null)) {
    const lineSum = allTaxLines.reduce((acc, t) => acc.plus(decOf(t.amount)!), new Prisma.Decimal(0));
    const mismatch = taxTotalDec !== null && !lineSum.equals(taxTotalDec);
    const preferTotal =
      mismatch && taxTotalDec !== null && (reclassified.length > 0 || taxTotalDec.greaterThan(lineSum));
    if (preferTotal) {
      return {
        rawLines: [{ label: null, ratePercent: null, amountOriginal: taxTotalDec.toFixed() }],
        taxTotalOriginal: taxTotalDec,
        mismatch: true,
        legacy,
      };
    }
    return {
      rawLines: allTaxLines.map((t) => ({ label: t.label, ratePercent: t.ratePercent, amountOriginal: t.amount! })),
      taxTotalOriginal: lineSum,
      mismatch,
      legacy,
    };
  }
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

function resolveNetOriginal(
  fields: InvoiceFields['fields'],
  taxTotalOriginal: Prisma.Decimal | null,
  negativeTax: boolean,
) {
  const sub = decOf(fields.subtotal?.value ?? fields.netAmount.value);
  if (sub !== null) return { netOrig: sub, origin: 'READ' as const, reasons: [] as PrefillReason[] };
  if (negativeTax) return { netOrig: null, origin: 'NONE' as const, reasons: ['AMBIGUOUS'] as PrefillReason[] };
  const tot = decOf(fields.total?.value);
  if (tot !== null && taxTotalOriginal !== null) {
    return {
      netOrig: tot.minus(taxTotalOriginal),
      origin: 'DERIVED' as const,
      reasons: ['TAX_ARITHMETIC'] as PrefillReason[],
    };
  }
  if (tot !== null) return { netOrig: tot, origin: 'DERIVED' as const, reasons: [] as PrefillReason[] };
  return { netOrig: null, origin: 'NONE' as const, reasons: [] as PrefillReason[] };
}

function applyNetAmount(
  input: BuildInvoicePrefillInput,
  netInfo: ReturnType<typeof resolveNetOriginal>,
  exchange: PrefillExchange | null,
  isForeign: boolean,
  body: Record<string, unknown>,
  missing: PrefillField[],
): PrefillCell {
  const { fields } = input.result;
  if (netInfo.netOrig === null) {
    missing.push('netAmount');
    return makeCell('NONE', 'CHECK', netInfo.reasons);
  }
  if (netInfo.netOrig.lessThanOrEqualTo(0)) {
    missing.push('netAmount');
    return makeCell('NONE', 'CHECK', ['CREDIT_NOTE']);
  }
  if (isForeign && exchange) {
    body.netAmount = { amount: convertToVnd(netInfo.netOrig.toFixed(), exchange.rate, 2, input.cardFeeBp) };
    body.exchange = {
      currency: exchange.currency,
      rate: exchange.rate,
      rateDate: exchange.rateDate,
      source: 'RATE_TABLE',
      netOriginal: { amount: netInfo.netOrig.toFixed() },
      cardFeeBp: input.cardFeeBp,
    };
    const reasons: PrefillReason[] = [...netInfo.reasons, 'FX_CONVERTED'];
    if (input.cardFeeBp > 0) reasons.push('FX_CARD_FEE');
    return makeCell('CONVERTED', 'CHECK', reasons);
  }
  body.netAmount = { amount: roundVnd(netInfo.netOrig) };
  const check =
    netInfo.origin === 'DERIVED' ||
    (fields.subtotal ?? fields.netAmount).status === 'NEEDS_CHECK' ||
    fields.currency.status === 'NEEDS_CHECK';
  return makeCell(netInfo.origin, check ? 'CHECK' : 'OK', netInfo.reasons);
}

function hasZeroTaxProof(fields: InvoiceFields['fields']): boolean {
  const { subtotal, total } = fields;
  if (!subtotal || !total) return false;
  if (subtotal.status === 'NEEDS_CHECK' || total.status === 'NEEDS_CHECK') return false;
  const sub = decOf(subtotal.value);
  const tot = decOf(total.value);
  return sub !== null && tot !== null && sub.equals(tot);
}

function applyZeroTaxCells(
  fields: InvoiceFields['fields'],
  legacy: boolean,
  cells: Record<PrefillField, PrefillCell>,
): void {
  const positiveProof = hasZeroTaxProof(fields);
  const reasons: PrefillReason[] = [];
  if (!positiveProof) reasons.push('TAX_NOT_FOUND');
  if (legacy) reasons.push('LEGACY_READING');
  const review = positiveProof && !legacy ? 'OK' : 'CHECK';
  const origin: PrefillOrigin = positiveProof ? 'READ' : 'NONE';
  cells.deductibleTax = makeCell(origin, review, reasons);
  cells.nonDeductibleTax = makeCell(origin, review, reasons);
}

function applyTaxCells(
  input: BuildInvoicePrefillInput,
  taxSrc: ResolvedTaxSource,
  exchange: PrefillExchange | null,
  isForeign: boolean,
  body: Record<string, unknown>,
  cells: Record<PrefillField, PrefillCell>,
): PrefillTax[] {
  const rawTaxes: RawTaxLineInput[] = taxSrc.rawLines.slice(0, 4).map((t) => ({
    ...t,
    amountVnd:
      isForeign && exchange
        ? convertToVnd(t.amountOriginal, exchange.rate, 2, input.cardFeeBp)
        : roundVnd(decOf(t.amountOriginal) ?? new Prisma.Decimal(0)),
  }));
  const taxes = classifyTaxes(rawTaxes);

  if (taxes.length === 0) {
    applyZeroTaxCells(input.result.fields, taxSrc.legacy, cells);
    return taxes;
  }

  const nonDedTotal = taxes.reduce((acc, t) => acc.plus(decOf(t.amountVnd) ?? 0), new Prisma.Decimal(0));
  if (nonDedTotal.greaterThan(0)) body.nonDeductibleTax = { amount: roundVnd(nonDedTotal) };
  const reasons: PrefillReason[] = ['TAX_NOT_DEDUCTIBLE_DEFAULT'];
  if (taxSrc.mismatch) reasons.push('TAX_MISMATCH');
  if (isForeign) reasons.push('FX_CONVERTED');
  if (isForeign && input.cardFeeBp > 0) reasons.push('FX_CARD_FEE');
  cells.deductibleTax = makeCell('NONE', 'OK');
  cells.nonDeductibleTax = makeCell(isForeign ? 'CONVERTED' : 'READ', 'CHECK', reasons);
  return taxes;
}

function resolveAmountsAndTaxes(
  input: BuildInvoicePrefillInput,
  taxSrc: ResolvedTaxSource,
  body: Record<string, unknown>,
  cells: Record<PrefillField, PrefillCell>,
  missing: PrefillField[],
): { taxes: PrefillTax[]; exchange: PrefillExchange | null } {
  const blocked: PrefillReason | null = input.signConflict ? 'AMBIGUOUS' : input.creditPaper ? 'CREDIT_NOTE' : null;
  if (blocked) {
    missing.push('netAmount');
    cells.netAmount = makeCell('NONE', 'CHECK', [blocked]);
    cells.exchange = makeCell('NONE', 'OK');
    cells.deductibleTax = makeCell('NONE', 'CHECK', [blocked]);
    cells.nonDeductibleTax = makeCell('NONE', 'CHECK', [blocked]);
    return { taxes: [], exchange: null };
  }
  const currency = input.result.fields.currency.value;
  if (!currency) {
    missing.push('netAmount');
    cells.netAmount = makeCell('NONE', 'CHECK', ['CURRENCY_UNKNOWN']);
    cells.exchange = makeCell('NONE', 'OK');
    cells.deductibleTax = makeCell('NONE', 'CHECK', ['CURRENCY_UNKNOWN']);
    cells.nonDeductibleTax = makeCell('NONE', 'CHECK', ['CURRENCY_UNKNOWN']);
    return { taxes: [], exchange: null };
  }
  const isForeign = currency !== 'VND';
  if (isForeign && !input.exchangeRate) {
    missing.push('netAmount');
    cells.netAmount = makeCell('NONE', 'CHECK', ['EXCHANGE_RATE_MISSING']);
    cells.exchange = makeCell('NONE', 'CHECK', ['EXCHANGE_RATE_MISSING']);
    cells.deductibleTax = makeCell('NONE', 'CHECK', ['EXCHANGE_RATE_MISSING']);
    cells.nonDeductibleTax = makeCell('NONE', 'CHECK', ['EXCHANGE_RATE_MISSING']);
    return { taxes: classifyTaxes(taxSrc.rawLines.map((t) => ({ ...t, amountVnd: null }))), exchange: null };
  }
  const exchange: PrefillExchange | null =
    isForeign && input.exchangeRate
      ? { currency, rate: input.exchangeRate.rate, rateDate: input.exchangeRate.rateDate, source: 'RATE_TABLE' }
      : null;
  cells.exchange = exchange
    ? makeCell('CONVERTED', 'CHECK', input.cardFeeBp > 0 ? ['FX_CONVERTED', 'FX_CARD_FEE'] : ['FX_CONVERTED'])
    : makeCell('NONE', 'OK');

  const negativeTax = [decOf(input.result.fields.taxTotal?.value), taxSrc.taxTotalOriginal].some(
    (t) => t?.lessThan(0) === true,
  );
  const netInfo = resolveNetOriginal(input.result.fields, taxSrc.taxTotalOriginal, negativeTax);
  cells.netAmount = applyNetAmount(input, netInfo, exchange, isForeign, body, missing);
  const taxes = applyTaxCells(input, taxSrc, exchange, isForeign, body, cells);
  return { taxes, exchange };
}

function resolveQtyAndPriceCells(
  layout: LayoutResult,
  currencyField: ReadingField,
  body: Record<string, unknown>,
  cells: Record<PrefillField, PrefillCell>,
  missing: PrefillField[],
): void {
  if (layout.quantity !== undefined) {
    body.quantity = layout.quantity;
    cells.quantity = makeCell(
      'READ',
      layout.quantityNeedsCheck || layout.reasons.length > 0 ? 'CHECK' : 'OK',
      layout.reasons,
    );
  } else {
    missing.push('quantity');
    cells.quantity = makeCell('NONE', 'CHECK', layout.reasons);
  }
  if (layout.unitPrice !== undefined) {
    body.unitPriceOriginal = { amount: layout.unitPrice.amount, currency: layout.unitPrice.currency };
    const check =
      layout.unitPrice.needsCheck ||
      layout.unitPrice.derived ||
      layout.reasons.length > 0 ||
      currencyField.status === 'NEEDS_CHECK';
    cells.unitPriceOriginal = makeCell(
      layout.unitPrice.derived ? 'DERIVED' : 'READ',
      check ? 'CHECK' : 'OK',
      layout.reasons,
    );
  } else {
    if (!layout.unitPriceBlank) missing.push('unitPriceOriginal');
    const unitReasons = currencyField.value ? layout.reasons : [...layout.reasons, 'CURRENCY_UNKNOWN' as const];
    cells.unitPriceOriginal = makeCell('NONE', 'CHECK', unitReasons);
  }
}

function buildPrefillLines(layout: LayoutResult): PrefillLine[] {
  return layout.classified.slice(0, 10).map(({ line, kind }) => {
    const anyCheck = [line.description, line.quantity, line.unitPrice, line.amount, line.period].some(
      (f) => f.status === 'NEEDS_CHECK',
    );
    return {
      kind,
      description: line.description.value,
      quantity: line.quantity.value,
      unitPrice: line.unitPrice.value,
      amount: line.amount.value,
      servicePeriodMonth: line.period.value,
      subscriptionLineId: line.subscriptionLineId ?? null,
      review: anyCheck || kind !== 'PLAN' ? 'CHECK' : 'OK',
    };
  });
}

function applyPostRules(input: BuildInvoicePrefillInput, cells: Record<PrefillField, PrefillCell>): void {
  if (input.textSource === 'OCR') {
    for (const key of ALL_FIELDS) {
      if (cells[key].origin !== 'NONE' && cells[key].origin !== 'DEFAULT') {
        cells[key].review = 'CHECK';
        addReason(cells[key], 'OCR');
      }
    }
  }
  for (const check of input.result.checks) {
    for (const field of CHECK_TO_FIELDS[check] ?? []) cells[field].review = 'CHECK';
  }
}

function layoutCtxOf(result: InvoiceFields) {
  const { fields } = result;
  const taxLines = result.taxLines ?? [];
  const taxLineAmounts = taxLines.map((t) => t.amount.value).filter((v): v is string => v !== null);
  const taxTotalVal = fields.taxTotal?.value ?? null;
  const taxTotalDec = decOf(taxTotalVal);
  return {
    subtotal: fields.subtotal?.value ?? fields.netAmount.value,
    taxTotal: taxTotalVal,
    total: fields.total?.value ?? null,
    taxLineAmounts,
    cycleMonths: null,
    currency: fields.currency.value,
    hasTax: taxLines.length > 0 || (taxTotalDec !== null && taxTotalDec.greaterThan(0)),
  };
}

/** Computes the one-touch invoice prefill from a completed reading (SPEC §3.5, §3.6, §3.7). */
export function buildInvoicePrefill(input: BuildInvoicePrefillInput): InvoicePrefill {
  const { fields } = input.result;
  const body: Record<string, unknown> = { paymentSource: 'COMPANY_CARD' };
  const missing: PrefillField[] = [];
  const cells = {} as Record<PrefillField, PrefillCell>;

  const layout = layoutOf(
    input.result.lines,
    { kind: input.target.kind, targetPlanName: input.targetPlanName },
    layoutCtxOf(input.result),
  );

  cells.link = resolveLink(input.target, layout, input.liveSubscriptionLineIds ?? [], body, missing);
  cells.vendorInvoiceNumber = resolveSimpleField(fields.vendorInvoiceNumber, 'vendorInvoiceNumber', body, missing);
  cells.issuedOn = resolveSimpleField(fields.issuedOn, 'issuedOn', body, missing);
  cells.servicePeriodMonth = resolveServicePeriod(
    input.target,
    layout,
    fields.issuedOn.value,
    input.earliestDuePeriod,
    body,
    missing,
  );
  resolveQtyAndPriceCells(layout, fields.currency, body, cells, missing);
  if (input.creditPaper) {
    if (body.unitPriceOriginal) {
      delete body.unitPriceOriginal;
      missing.push('unitPriceOriginal');
      cells.unitPriceOriginal = makeCell('NONE', 'CHECK', ['CREDIT_NOTE']);
    } else {
      addReason(cells.unitPriceOriginal, 'CREDIT_NOTE');
    }
  }

  const taxSrc = resolveTaxesSource(input.result, layout);
  const { taxes, exchange } = resolveAmountsAndTaxes(input, taxSrc, body, cells, missing);
  cells.paymentSource = makeCell('DEFAULT', 'OK', ['DEFAULT_PAYMENT_SOURCE']);

  applyPostRules(input, cells);
  const warnings: PrefillWarning[] = [...new Set([...input.result.checks, ...layout.warnings])];
  if (input.numberTaken && !warnings.includes('NUMBER_TAKEN')) warnings.push('NUMBER_TAKEN');

  return { body, layout: layout.layout, cells, missing, lines: buildPrefillLines(layout), taxes, exchange, warnings };
}
