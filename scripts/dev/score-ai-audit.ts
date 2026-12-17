import { readFileSync } from 'node:fs';
import { Prisma } from '../../src/generated/prisma/client';
import {
  ceilingDecisionParsedV2Schema,
  invoiceParsedV2Schema,
  type CeilingDecisionParsedV2,
  type InvoiceParsedV2,
  type InvoiceTextSource,
} from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { verifyCeilingSpans } from '../../src/modules/ai-assist/ceiling-document/ceiling-span.policy';
import { invoiceLocale } from '../../src/modules/ai-assist/invoice-reading/invoice-reading-run.service';
import { mapInvoice, spanToValue } from '../../src/modules/ai-assist/invoice-reading/invoice-span.policy';

export type AuditFeature = 'invoice' | 'ceiling';

export interface CeilingLabel {
  id: string;
  year?: number | string | null;
  ceilingAmountMinor?: number | string | null;
  ceilingAmount?: number | string | null;
  signedOn?: string | null;
}

export interface InvoiceLineLabel {
  description?: string | null;
  quantity?: number | string | null;
  unitPrice?: number | string | null;
  amount?: number | string | null;
  period?: string | null;
}

export interface InvoiceTaxLineLabel {
  label?: string | null;
  rate?: number | string | null;
  amount?: number | string | null;
}

export interface InvoiceLabel {
  id: string;
  textSource?: InvoiceTextSource;
  header?: {
    vendorInvoiceNumber?: string | null;
    issuedOn?: string | null;
    sellerName?: string | null;
    currency?: string | null;
    subtotal?: number | string | null;
    taxTotal?: number | string | null;
    total?: number | string | null;
  };
  lines?: InvoiceLineLabel[];
  taxLines?: InvoiceTaxLineLabel[];
}

export interface AuditCaseRow {
  case: string;
  status: number;
  seconds?: number;
  answer?: {
    parseStatus?: string | null;
    parsed?: unknown;
    textSource?: InvoiceTextSource;
    sourceText?: string | null;
  } | null;
}

export interface VerifiedWrongEntry {
  case: string;
  field: string;
  expected: string | null;
  actualValue: string | null;
  actualStatus: string;
  spanText: string | null;
}

export interface CaseSummary {
  case: string;
  status: number | null;
  parseStatus: string | null;
  totalFields: number;
  correctFields: number;
  verifiedWrong: number;
  error: string | null;
}

export interface AuditScoreReport {
  feature: AuditFeature;
  businessDate: string;
  totalCases: number;
  totalFields: number;
  correctFields: number;
  accuracy: number;
  verifiedWrong: VerifiedWrongEntry[];
  missingCases: string[];
  duplicateCases: string[];
  unknownCases: string[];
  cases: CaseSummary[];
  gate: {
    passed: boolean;
    minAccuracy: number;
  };
}

const BUSINESS_DATE = '2026-12-17' as const;
const MIN_ACCURACY = 0.9;
const HEADER_CELLS = ['vendorInvoiceNumber', 'issuedOn', 'currency', 'subtotal', 'taxTotal', 'total'] as const;
const LINE_CELLS = ['description', 'quantity', 'unitPrice', 'amount', 'period'] as const;
const TAX_CELLS = ['label', 'rate', 'amount'] as const;
const NUMERIC_CELLS = new Set(['subtotal', 'taxTotal', 'total', 'quantity', 'unitPrice', 'amount', 'rate']);

function normalizeLabelValue(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return String(value).trim();
}

function valuesMatch(expected: string, actual: string, numeric: boolean): boolean {
  if (expected === actual) return true;
  if (!numeric) return false;
  try {
    return new Prisma.Decimal(expected).equals(new Prisma.Decimal(actual));
  } catch {
    return false;
  }
}

function expectedCeilingMap(label: CeilingLabel): Map<string, string | null> {
  const amount = label.ceilingAmountMinor !== undefined ? label.ceilingAmountMinor : label.ceilingAmount;
  return new Map<string, string | null>([
    ['year', normalizeLabelValue(label.year)],
    ['ceilingAmountMinor', normalizeLabelValue(amount)],
    ['signedOn', normalizeLabelValue(label.signedOn)],
  ]);
}

function ceilingSpanText(parsed: CeilingDecisionParsedV2 | null, field: string): string | null {
  if (!parsed) return null;
  if (field === 'year') return parsed.year?.text ?? null;
  if (field === 'ceilingAmountMinor') return parsed.ceilingAmount?.text ?? null;
  if (field === 'signedOn') return parsed.signedOn?.text ?? null;
  return null;
}

function expectedInvoiceCells(label: InvoiceLabel): {
  denominator: Map<string, string>;
  allAnnotated: Map<string, string | null>;
} {
  const denominator = new Map<string, string>();
  const allAnnotated = new Map<string, string | null>();
  const header = label.header ?? {};

  for (const key of HEADER_CELLS) {
    if (key in header) {
      const val = normalizeLabelValue(header[key]);
      allAnnotated.set(`header.${key}`, val);
      if (val !== null) denominator.set(`header.${key}`, val);
    }
  }
  if ('sellerName' in header) {
    allAnnotated.set('header.sellerName', normalizeLabelValue(header.sellerName));
  }
  (label.lines ?? []).forEach((line, index) => {
    for (const key of LINE_CELLS) {
      if (key in line) {
        const val = normalizeLabelValue(line[key]);
        allAnnotated.set(`lines[${index}].${key}`, val);
        if (val !== null) denominator.set(`lines[${index}].${key}`, val);
      }
    }
  });
  (label.taxLines ?? []).forEach((line, index) => {
    for (const key of TAX_CELLS) {
      if (key in line) {
        const val = normalizeLabelValue(line[key]);
        allAnnotated.set(`taxLines[${index}].${key}`, val);
        if (val !== null) denominator.set(`taxLines[${index}].${key}`, val);
      }
    }
  });

  return { denominator, allAnnotated };
}

function invoiceSpanText(parsed: InvoiceParsedV2 | null, field: string): string | null {
  if (!parsed) return null;
  const headerMatch = /^header\.(\w+)$/u.exec(field);
  if (headerMatch) {
    const key = headerMatch[1] as keyof typeof parsed.header;
    const span = parsed.header[key];
    return span && typeof span === 'object' && 'text' in span ? span.text : null;
  }
  const lineMatch = /^lines\[(\d+)\]\.(\w+)$/u.exec(field);
  if (lineMatch) {
    const line = parsed.lines[Number(lineMatch[1])];
    const key = lineMatch[2] as (typeof LINE_CELLS)[number];
    return line?.[key]?.text ?? null;
  }
  const taxMatch = /^taxLines\[(\d+)\]\.(\w+)$/u.exec(field);
  if (taxMatch && 'taxLines' in parsed.header) {
    const line = parsed.header.taxLines[Number(taxMatch[1])];
    const key = taxMatch[2] as (typeof TAX_CELLS)[number];
    return line?.[key]?.text ?? null;
  }
  return null;
}

function isNumericCell(field: string): boolean {
  const leaf = field.split('.').at(-1) ?? field;
  return NUMERIC_CELLS.has(leaf);
}

function scoreCeilingCase(
  label: CeilingLabel,
  row: AuditCaseRow | undefined,
  duplicate: boolean,
  verifiedWrong: VerifiedWrongEntry[],
): CaseSummary {
  const expected = expectedCeilingMap(label);
  const totalFields = [...expected.values()].filter((v) => v !== null).length;

  if (!row) {
    return {
      case: label.id,
      status: null,
      parseStatus: null,
      totalFields,
      correctFields: 0,
      verifiedWrong: 0,
      error: 'MISSING_CASE',
    };
  }
  if (duplicate) {
    return {
      case: label.id,
      status: row.status,
      parseStatus: row.answer?.parseStatus ?? null,
      totalFields,
      correctFields: 0,
      verifiedWrong: 0,
      error: 'DUPLICATE_CASE',
    };
  }
  const parseStatus = row.answer?.parseStatus ?? null;
  const parsedResult =
    row.status === 200 && parseStatus === 'OK' && row.answer?.parsed
      ? ceilingDecisionParsedV2Schema.safeParse(row.answer.parsed)
      : null;

  if (!parsedResult || !parsedResult.success) {
    return {
      case: label.id,
      status: row.status,
      parseStatus,
      totalFields,
      correctFields: 0,
      verifiedWrong: 0,
      error: row.status !== 200 ? `HTTP_${row.status}` : 'PARSE_FAILED',
    };
  }

  const parsed = parsedResult.data;
  const sourceText = row.answer?.sourceText ?? '';
  const verified = verifyCeilingSpans(parsed, sourceText);
  const actuals: Array<[string, { value: string | number | null; status: string }]> = [
    ['year', verified.year],
    ['ceilingAmountMinor', verified.ceilingAmountMinor],
    ['signedOn', verified.signedOn],
  ];

  let correctFields = 0;
  let caseWrong = 0;

  for (const [field, actual] of actuals) {
    const exp = expected.get(field) ?? null;
    const actualValue = actual.value === null ? null : String(actual.value);
    const matched = exp !== null && actualValue !== null && valuesMatch(exp, actualValue, false);
    if (exp !== null && matched && (actual.status === 'VERIFIED' || actual.status === 'NEEDS_CHECK')) {
      correctFields += 1;
    }
    if (actual.status === 'VERIFIED' && !matched) {
      caseWrong += 1;
      verifiedWrong.push({
        case: label.id,
        field,
        expected: exp,
        actualValue,
        actualStatus: actual.status,
        spanText: ceilingSpanText(parsed, field),
      });
    }
  }

  return {
    case: label.id,
    status: row.status,
    parseStatus,
    totalFields,
    correctFields,
    verifiedWrong: caseWrong,
    error: null,
  };
}

function scoreInvoiceCase(
  label: InvoiceLabel,
  row: AuditCaseRow | undefined,
  duplicate: boolean,
  verifiedWrong: VerifiedWrongEntry[],
): CaseSummary {
  const { denominator, allAnnotated } = expectedInvoiceCells(label);
  const totalFields = denominator.size;

  if (!row) {
    return {
      case: label.id,
      status: null,
      parseStatus: null,
      totalFields,
      correctFields: 0,
      verifiedWrong: 0,
      error: 'MISSING_CASE',
    };
  }
  if (duplicate) {
    return {
      case: label.id,
      status: row.status,
      parseStatus: row.answer?.parseStatus ?? null,
      totalFields,
      correctFields: 0,
      verifiedWrong: 0,
      error: 'DUPLICATE_CASE',
    };
  }

  const parseStatus = row.answer?.parseStatus ?? null;
  const parsedResult =
    row.status === 200 && parseStatus === 'OK' && row.answer?.parsed
      ? invoiceParsedV2Schema.safeParse(row.answer.parsed)
      : null;

  if (!parsedResult || !parsedResult.success) {
    return {
      case: label.id,
      status: row.status,
      parseStatus,
      totalFields,
      correctFields: 0,
      verifiedWrong: 0,
      error: row.status !== 200 ? `HTTP_${row.status}` : 'PARSE_FAILED',
    };
  }

  const parsed = parsedResult.data;
  const answerTextSource: InvoiceTextSource = row.answer?.textSource === 'OCR' ? 'OCR' : 'PDF_TEXT';
  const isOcr = label.textSource === 'OCR' || answerTextSource === 'OCR';
  const locale = invoiceLocale(parsed);
  const mapped = mapInvoice(parsed, locale, BUSINESS_DATE, answerTextSource);

  const actualCells = new Map<string, { value: string | null; status: string }>();
  for (const key of HEADER_CELLS) {
    const field = mapped.fields[key];
    if (field) actualCells.set(`header.${key}`, field);
  }
  const rawSeller = spanToValue(parsed.header.sellerName, 'text', locale, parsed.sourceText);
  const sellerField =
    answerTextSource === 'OCR' && rawSeller.status === 'VERIFIED'
      ? { ...rawSeller, status: 'NEEDS_CHECK', reason: 'OCR' as const }
      : rawSeller;
  actualCells.set('header.sellerName', sellerField);

  mapped.lines.forEach((line, index) => {
    for (const key of LINE_CELLS) actualCells.set(`lines[${index}].${key}`, line[key]);
  });
  (mapped.taxLines ?? []).forEach((line, index) => {
    for (const key of TAX_CELLS) actualCells.set(`taxLines[${index}].${key}`, line[key]);
  });

  let correctFields = 0;
  for (const [field, exp] of denominator.entries()) {
    const actual = actualCells.get(field);
    if (
      actual &&
      actual.value !== null &&
      (actual.status === 'VERIFIED' || actual.status === 'NEEDS_CHECK') &&
      valuesMatch(exp, actual.value, isNumericCell(field))
    ) {
      correctFields += 1;
    }
  }

  let caseWrong = 0;
  const pushWrong = (field: string, exp: string | null, actual: { value: string | null; status: string }) => {
    caseWrong += 1;
    verifiedWrong.push({
      case: label.id,
      field,
      expected: exp,
      actualValue: actual.value,
      actualStatus: actual.status,
      spanText: invoiceSpanText(parsed, field),
    });
  };

  for (const [field, actual] of actualCells.entries()) {
    if (actual.status !== 'VERIFIED') continue;
    const exp = allAnnotated.get(field) ?? null;
    if (isOcr) {
      pushWrong(field, exp, actual);
      continue;
    }
    if (field === 'header.sellerName' && !allAnnotated.has(field)) continue;
    const matched = exp !== null && actual.value !== null && valuesMatch(exp, actual.value, isNumericCell(field));
    if (!matched) pushWrong(field, exp, actual);
  }

  if (isOcr) {
    for (const key of ['servicePeriodMonth', 'quantity', 'unitPriceOriginal', 'netAmount'] as const) {
      const derived = mapped.fields[key];
      if (derived.status === 'VERIFIED') pushWrong(`fields.${key}`, null, derived);
    }
  }

  return {
    case: label.id,
    status: row.status,
    parseStatus,
    totalFields,
    correctFields,
    verifiedWrong: caseWrong,
    error: null,
  };
}

export function scoreAiAudit(
  feature: AuditFeature,
  labels: Array<CeilingLabel | InvoiceLabel>,
  rows: AuditCaseRow[],
): AuditScoreReport {
  const rowsById = new Map<string, AuditCaseRow[]>();
  for (const row of rows) {
    const list = rowsById.get(row.case) ?? [];
    list.push(row);
    rowsById.set(row.case, list);
  }

  const labelIds = new Set(labels.map((l) => l.id));
  const missingCases: string[] = [];
  const duplicateCases: string[] = [];
  const unknownCases = [...rowsById.keys()].filter((id) => !labelIds.has(id));
  const verifiedWrong: VerifiedWrongEntry[] = [];
  const cases: CaseSummary[] = [];

  for (const label of labels) {
    const matched = rowsById.get(label.id) ?? [];
    if (matched.length === 0) missingCases.push(label.id);
    if (matched.length > 1) duplicateCases.push(label.id);
    const summary =
      feature === 'ceiling'
        ? scoreCeilingCase(label, matched[0], matched.length > 1, verifiedWrong)
        : scoreInvoiceCase(label, matched[0], matched.length > 1, verifiedWrong);
    cases.push(summary);
  }

  const totalFields = cases.reduce((sum, c) => sum + c.totalFields, 0);
  const correctFields = cases.reduce((sum, c) => sum + c.correctFields, 0);
  const accuracy = totalFields > 0 ? correctFields / totalFields : 0;
  const passed =
    totalFields > 0 &&
    accuracy >= MIN_ACCURACY &&
    verifiedWrong.length === 0 &&
    missingCases.length === 0 &&
    duplicateCases.length === 0;

  return {
    feature,
    businessDate: BUSINESS_DATE,
    totalCases: labels.length,
    totalFields,
    correctFields,
    accuracy,
    verifiedWrong,
    missingCases,
    duplicateCases,
    unknownCases,
    cases,
    gate: {
      passed,
      minAccuracy: MIN_ACCURACY,
    },
  };
}

function parseArgs(argv: string[]): { feature: AuditFeature; labelsPath: string; casesPath: string } {
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq > 0) {
        values.set(arg.slice(2, eq), arg.slice(eq + 1));
      } else if (i + 1 < argv.length) {
        values.set(arg.slice(2), argv[i + 1]);
        i += 1;
      }
    }
  }
  const feature = values.get('feature');
  const labelsPath = values.get('labels');
  const casesPath = values.get('cases');
  if ((feature !== 'invoice' && feature !== 'ceiling') || !labelsPath || !casesPath) {
    throw new Error(
      'Usage: pnpm exec ts-node scripts/dev/score-ai-audit.ts --feature invoice|ceiling --labels <labels.json> --cases <cases.jsonl>',
    );
  }
  return { feature, labelsPath, casesPath };
}

function loadLabels(path: string): Array<CeilingLabel | InvoiceLabel> {
  const raw: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'object' && raw !== null && 'cases' in raw && Array.isArray(raw.cases)
      ? (raw.cases as unknown[])
      : null;
  if (!list) throw new Error('labels.json must be an array or an object with a "cases" array');
  return list.map((entry) => {
    const item = entry as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id : typeof item.case === 'string' ? item.case : null;
    if (!id) throw new Error('Each label entry must have a string "id" or "case"');
    return { ...item, id };
  });
}

function loadCases(path: string): AuditCaseRow[] {
  const lines = readFileSync(path, 'utf8')
    .replace(/^\uFEFF/u, '')
    .split(/\r?\n/u)
    .filter((line) => line.trim() !== '');
  const rows: AuditCaseRow[] = [];
  lines.forEach((line, index) => {
    const parsed: unknown = JSON.parse(line);
    if (index === 0 && typeof parsed === 'object' && parsed !== null && 'meta' in parsed) return;
    const obj = parsed as Record<string, unknown>;
    const id = typeof obj.case === 'string' ? obj.case : typeof obj.id === 'string' ? obj.id : null;
    if (!id || typeof obj.status !== 'number') {
      throw new Error(`Invalid JSONL row at line ${index + 1}: expected string "case" and number "status"`);
    }
    rows.push({
      case: id,
      status: obj.status,
      seconds: typeof obj.seconds === 'number' ? obj.seconds : undefined,
      answer: (obj.answer as AuditCaseRow['answer']) ?? null,
    });
  });
  return rows;
}

export function runScoreAiAuditCli(argv: string[]): { exitCode: number; report: AuditScoreReport } {
  const { feature, labelsPath, casesPath } = parseArgs(argv);
  const report = scoreAiAudit(feature, loadLabels(labelsPath), loadCases(casesPath));
  return { exitCode: report.gate.passed ? 0 : 1, report };
}

if (require.main === module) {
  try {
    const { exitCode, report } = runScoreAiAuditCli(process.argv.slice(2));
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = exitCode;
  } catch (error) {
    console.log(
      JSON.stringify({ gate: { passed: false }, error: error instanceof Error ? error.message : String(error) }),
    );
    process.exitCode = 1;
  }
}
