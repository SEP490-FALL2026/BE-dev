import {
  normalizeScoredValue,
  matchInvoiceDescription,
  matchTaxLabel,
  type AuditCall,
  type CeilingFinalOutput,
  type CeilingLabel,
  type InvoiceFinalOutput,
  type InvoiceLabel,
} from '../../scripts/dev/score-ai-audit';
import type {
  CeilingDecisionParsedV2,
  InvoiceParsedV2,
  InvoiceTextSource,
} from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { mapInvoice, spanToValue } from '../../src/modules/ai-assist/invoice-reading/invoice-span.policy';
import {
  canPreferSecondPass,
  invoiceLocale,
} from '../../src/modules/ai-assist/invoice-reading/invoice-reading-run.service';
import { verifyCeilingSpans } from '../../src/modules/ai-assist/ceiling-document/ceiling-span.policy';
import { countUnexpectedCalls } from '../../scripts/dev/score-ai-audit-errors';

type Call = Omit<AuditCall, 'pass'>;
export type InvoiceCall = Call & {
  locale: 'vi' | 'en';
  parsed: InvoiceParsedV2 | null;
  textSource: InvoiceTextSource | null;
};
export type InvoiceSourceCheck = { code: 'EMPTY_SOURCE_TEXT' | 'MISSING_INVOICE_NUMBER'; expected: string };
export type CeilingCall = Call & { parsed: CeilingDecisionParsedV2 | null; sourceText: string | null };
type Pass = InvoiceCall['locale'];
type SpanField = ReturnType<typeof spanToValue>;
type DocumentFields = Record<string, SpanField>;

const HEADER = ['vendorInvoiceNumber', 'issuedOn', 'currency', 'subtotal', 'taxTotal', 'total'] as const;
const LINE = ['description', 'quantity', 'unitPrice', 'amount', 'period'] as const;
const TAX = ['label', 'rate', 'amount'] as const;

function flatten<T>(input: {
  header?: Record<string, T>;
  lines?: Array<Partial<Record<(typeof LINE)[number], T>>>;
  taxLines?: Array<Partial<Record<(typeof TAX)[number], T>>>;
}): Record<string, T> {
  const result: Record<string, T> = {};
  const add = (prefix: string, fields: Partial<Record<string, T>>, keys: readonly string[]) => {
    for (const key of keys) {
      const field = fields[key];
      if (field !== undefined) result[`${prefix}.${key}`] = field;
    }
  };
  add('header', input.header ?? {}, HEADER);
  input.lines?.forEach((line, i) => add(`lines[${i}]`, line, LINE));
  input.taxLines?.forEach((line, i) => add(`taxLines[${i}]`, line, TAX));
  return result;
}

function labelValues(label: InvoiceLabel) {
  return flatten<string | number | null>({
    header: Object.fromEntries(
      Object.entries(label.header ?? {}).filter(
        (entry): entry is [string, string | number | null] => entry[1] !== undefined,
      ),
    ),
    lines: label.lines,
    taxLines: label.taxLines,
  });
}

function project(fields: Record<string, { value: number | string | null }>, keys: string[]) {
  return JSON.stringify(
    keys.map((path) => (Object.hasOwn(fields, path) ? [normalizeScoredValue(path, fields[path].value)] : [])),
  );
}

export function selectInvoicePass(
  label: InvoiceLabel,
  passes: Partial<Record<Pass, InvoiceFinalOutput>>,
  final: InvoiceFinalOutput | null,
) {
  return selectPassOnFields(
    label,
    Object.fromEntries(Object.entries(passes).map(([key, pass]) => [key, flatten(pass)])),
    final,
  );
}

function selectPassOnFields(
  label: InvoiceLabel,
  passes: Partial<Record<Pass, Record<string, { value: number | string | null }>>>,
  final: InvoiceFinalOutput | null,
) {
  const keys = Object.keys(labelValues(label));
  if (!final || !keys.length) return 'AMBIGUOUS';
  const expected = project(flatten(final), keys);
  const equal = (['vi', 'en'] as const).filter((pass) => passes[pass] && project(passes[pass], keys) === expected);
  return equal.length === 1 ? equal[0] : 'AMBIGUOUS';
}

export function callsForInvocation<T>(
  callsByInvocation: ReadonlyMap<string, T[]>,
  invocationId: string | null | undefined,
): T[] {
  if (!invocationId) return [];
  return callsByInvocation.get(invocationId) ?? [];
}

export function chooseInvoicePass(
  calls: ReadonlyArray<Pick<InvoiceCall, 'locale' | 'parseStatus' | 'parsed' | 'textSource'>>,
  date: string,
): Pass | null {
  const first = calls.find((call) => call.locale === 'vi');
  if (!first) return null;
  if (first.parseStatus !== 'OK' || !first.parsed) return 'vi';
  if (invoiceLocale(first.parsed) !== 'en') return 'vi';
  const second = calls.find((call) => call.locale === 'en');
  if (!second || second.parseStatus !== 'OK' || !second.parsed) return 'vi';
  const firstMapped = mapInvoice(first.parsed, 'vi', date, first.textSource ?? 'PDF_TEXT');
  const secondMapped = mapInvoice(second.parsed, 'en', date, second.textSource ?? 'PDF_TEXT');
  return canPreferSecondPass(firstMapped, secondMapped) ? 'en' : 'vi';
}

function collapseWs(text: string): string {
  return text.replace(/\s+/gu, ' ').trim();
}

export function checkInvoiceSourceText(
  label: Pick<InvoiceLabel, 'case' | 'textSource' | 'header'>,
  callTextSource: InvoiceTextSource | null,
  sourceText: string | null | undefined,
  injected: boolean,
): InvoiceSourceCheck | null {
  if (injected || label.case !== 'HAPPY') return null;
  if (label.textSource === 'OCR' || callTextSource === 'OCR') return null;
  const effectiveSource = callTextSource ?? label.textSource ?? null;
  if (effectiveSource !== 'PDF_TEXT') return null;
  const rawExpected = label.header?.vendorInvoiceNumber;
  const expected = typeof rawExpected === 'string' ? rawExpected.trim() : '';
  if (!expected) return null;
  if (!sourceText || !sourceText.trim()) return { code: 'EMPTY_SOURCE_TEXT', expected };
  if (!collapseWs(sourceText).includes(collapseWs(expected))) return { code: 'MISSING_INVOICE_NUMBER', expected };
  return null;
}

function readRawInvoice(parsed: InvoiceParsedV2, locale: Pass): DocumentFields {
  const { sourceText, header } = parsed;
  const read = (span: { text: string } | null, kind: Parameters<typeof spanToValue>[1]) =>
    spanToValue(span, kind, locale, sourceText);
  const currency = read(header.currency, 'currency');
  const money = (span: { text: string } | null, negative = false) =>
    spanToValue(span, 'number', locale, sourceText, currency.value === 'VND', negative);
  return flatten<SpanField>({
    header: {
      vendorInvoiceNumber: read(header.vendorInvoiceNumber, 'text'),
      issuedOn: read(header.issuedOn, 'date'),
      currency,
      subtotal: money(header.subtotal, true),
      taxTotal: money(header.taxTotal),
      total: money(header.total, true),
    },
    lines: parsed.lines.map((line) => ({
      description: read(line.description, 'text'),
      quantity: read(line.quantity, 'number'),
      unitPrice: money(line.unitPrice, true),
      amount: money(line.amount, true),
      period: read(line.period, 'period'),
    })),
    taxLines: ('taxLines' in header ? header.taxLines : []).map((line) => ({
      label: read(line.label, 'text'),
      rate: read(line.rate, 'number'),
      amount: money(line.amount),
    })),
  });
}

function matchesInvoice(
  path: string,
  labels: ReturnType<typeof labelValues>,
  fields: Record<string, { value: string | number | null }>,
): boolean {
  const field = fields[path];
  if (!field) return false;
  const expected = normalizeScoredValue(path, labels[path]);
  const value = normalizeScoredValue(path, field.value);
  if (expected === value) return true;
  if (expected === null || value === null) return false;
  if (path.endsWith('.description'))
    return matchInvoiceDescription(
      expected,
      value,
      String(labels[path.replace(/description$/u, 'period')] ?? '') || null,
    );
  if (path.startsWith('taxLines[') && path.endsWith('.label')) {
    const rate = path.replace(/label$/u, 'rate');
    const expectedRate = labels[rate];
    return matchTaxLabel(
      expected,
      value,
      expectedRate == null ? null : String(expectedRate),
      expectedRate != null && matchesInvoice(rate, labels, fields),
    );
  }
  return false;
}

function invoiceIssues(
  label: InvoiceLabel,
  raw: DocumentFields,
  mapped: DocumentFields,
  final: InvoiceFinalOutput | null,
) {
  const expected = labelValues(label);
  const saved = final ? flatten(final) : {};
  return Object.keys(expected).flatMap((path) => {
    const field = raw[path];
    const rawCorrect = field && field.status !== 'NEEDS_CHECK' && matchesInvoice(path, expected, raw);
    const mappedCorrect = matchesInvoice(path, expected, mapped);
    const finalCorrect = final && matchesInvoice(path, expected, saved);
    const downgraded =
      rawCorrect && (!mappedCorrect || (field.status === 'VERIFIED' && mapped[path]?.status !== 'VERIFIED'));
    if (downgraded) return [{ code: 'BE_DOWNGRADE', fieldPath: path, branch: 'UNKNOWN' }];
    if (finalCorrect) return [];
    if (field?.status === 'NEEDS_CHECK' && field.reason === 'AMBIGUOUS')
      return [{ code: 'RAW_COMPARE', fieldPath: path }];
    if (!rawCorrect) return [{ code: 'MODEL', fieldPath: path }];
    return mappedCorrect ? [{ code: 'DETERMINISTIC_OVERRIDE', fieldPath: path }] : [];
  });
}

const absent = (reason: string) => ({ absent: reason });

interface InvoicePassObservation {
  layer1:
    | ReturnType<typeof absent>
    | (Omit<InvoiceCall, 'parsed'> & { parsed: InvoiceParsedV2 | ReturnType<typeof absent>; values?: DocumentFields });
  layer2: ReturnType<typeof mapInvoice> | ReturnType<typeof absent>;
  issues?: Array<{ code: string; fieldPath?: string; branch?: string }>;
}

export function observeInvoice(
  label: InvoiceLabel,
  calls: InvoiceCall[],
  final: InvoiceFinalOutput | null,
  date: string,
) {
  const selectedPass = chooseInvoicePass(calls, date);
  const selectedCall = selectedPass ? calls.find((entry) => entry.locale === selectedPass) : undefined;
  const sourceCheck = checkInvoiceSourceText(
    label,
    selectedCall?.textSource ?? null,
    selectedCall?.parsed?.sourceText ?? null,
    Boolean(selectedCall?.injected),
  );
  const passes = Object.fromEntries(
    (['vi', 'en'] as const).map<[Pass, InvoicePassObservation]>((locale) => {
      const call = calls.find((entry) => entry.locale === locale);
      if (!call) return [locale, { layer1: absent('NOT_CALLED'), layer2: absent('NOT_CALLED') }];
      const { parsed, ...meta } = call;
      const transport = countUnexpectedCalls({ calls: [{ ...meta, pass: locale }] }, label.errorKind);
      if (!parsed) {
        const issues = [
          ...(transport ? [{ code: 'TRANSPORT' }] : []),
          ...(locale === selectedPass && sourceCheck ? [{ code: sourceCheck.code }] : []),
        ];
        return [
          locale,
          {
            layer1: { ...meta, parsed: absent('NO_PARSED_RESPONSE') },
            layer2: absent('NO_PARSED_RESPONSE'),
            issues,
          },
        ];
      }
      const layer2 = mapInvoice(parsed, locale, date, call.textSource ?? 'PDF_TEXT');
      const values = readRawInvoice(parsed, locale);
      const fields = flatten<SpanField>({ header: layer2.fields, lines: layer2.lines, taxLines: layer2.taxLines });
      const issues = [
        ...invoiceIssues(label, values, fields, final),
        ...(locale === selectedPass && sourceCheck ? [{ code: sourceCheck.code }] : []),
      ];
      return [locale, { layer1: { ...meta, parsed, values }, layer2, issues }];
    }),
  );
  return {
    passes,
    sourceCheck,
    layer3: { result: final ?? absent('NO_STORED_READING'), selectedPass: selectedPass ?? 'AMBIGUOUS' },
    layer4: label,
  };
}

export function observeCeiling(label: CeilingLabel, call: CeilingCall | null, final: CeilingFinalOutput | null) {
  const layer2 =
    call?.httpStatus === 200 && call.sourceText !== null
      ? verifyCeilingSpans(call.parsed, call.sourceText)
      : absent(call ? 'NO_PARSED_RESPONSE' : 'NOT_CALLED');
  const issues: Array<{ code: string; fieldPath?: string }> = [];
  if (call && countUnexpectedCalls({ calls: [{ ...call, pass: 'single' }] }, label.errorKind))
    issues.push({ code: 'TRANSPORT' });
  const spans = {
    year: call?.parsed?.year,
    ceilingAmountMinor: call?.parsed?.ceilingAmount,
    signedOn: call?.parsed?.signedOn,
  };
  for (const field of Object.keys(spans) as Array<keyof typeof spans>) {
    const expected = label[field];
    if (
      expected === undefined ||
      (final?.[field] && normalizeScoredValue(field, final[field].value) === normalizeScoredValue(field, expected))
    )
      continue;
    const raw = spans[field]?.text;
    if (raw && field !== 'signedOn' && !/^-?\d+(?:\.\d+)?$/u.test(raw.trim()))
      issues.push({ code: 'RAW_COMPARE', fieldPath: field });
    else if (normalizeScoredValue(field, raw ?? null) !== normalizeScoredValue(field, expected))
      issues.push({ code: 'MODEL', fieldPath: field });
    else issues.push({ code: 'BE_DOWNGRADE', fieldPath: field });
  }
  return {
    layer1: call ?? absent('NOT_CALLED'),
    layer2,
    layer3: final ?? absent('NO_STORED_READING'),
    layer4: label,
    issues,
  };
}
