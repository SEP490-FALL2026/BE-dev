import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  applyAuditMetadata,
  analysisPeopleFromFacts,
  AUDIT_FEATURES,
  AuditContractError,
  featureDirectory,
  isRecord,
  loadSidecar,
  parseAuditFeatures,
  parseAuditMode,
  type AuditFeature,
  type AuditLayout,
  type AuditMode,
  type LabelMetadata,
} from './score-ai-audit-metadata';
import { scoreAuditCells, type CellScoreReport } from './score-ai-audit-cells';
import { allowsMissingDocumentOutput } from './score-ai-audit-errors';

export { AuditContractError, type AuditFeature, type AuditLayout } from './score-ai-audit-metadata';
export type CellStatus = 'VERIFIED' | 'NEEDS_CHECK' | 'NOT_FOUND' | 'MANUAL_ONLY';
export type RelationEnum = 'CONSISTENT' | 'CONTRADICTS' | 'SILENT';

export interface AuditCell {
  value: string | null;
  status: CellStatus;
}

export interface AuditInvocationMeta {
  providerMode: string | null;
  status: string | null;
  errorCode: string | null;
}

export interface InvoiceFinalOutput {
  header: Record<string, AuditCell>;
  lines: Array<Record<string, AuditCell>>;
  taxLines: Array<Record<string, AuditCell>>;
  derived?: Record<string, AuditCell>;
}

export interface CeilingFinalOutput {
  unreadable?: boolean;
  year?: AuditCell;
  ceilingAmountMinor?: AuditCell;
  signedOn?: AuditCell;
  [key: string]: unknown;
}

export interface AccessRequestFinalRelation {
  requestRef: string;
  factCode: string;
  person: string | null;
  factId?: string;
  relation: RelationEnum;
  quote: string | null;
}

export interface AccessRequestFinalReading {
  requestRef: string;
  purpose: string;
  quote: string | null;
}

export interface AccessRequestFinalPair {
  requestRefA: string;
  requestRefB: string;
  relation: string;
  quoteA: string | null;
  quoteB: string | null;
}

export interface AccessRequestFinalQuestion {
  requestRef: string;
  findingCode: string;
  text: string;
}

export interface AccessRequestFinalOutput {
  relations: AccessRequestFinalRelation[];
  readings: AccessRequestFinalReading[];
  pairs: AccessRequestFinalPair[];
  questions: AccessRequestFinalQuestion[];
}

export interface AuditCaseRow<TFinal = unknown> {
  schemaVersion: string;
  feature: AuditFeature;
  id: string;
  businessDate: string;
  httpStatus: number | null;
  parseStatus: string | null;
  invocation: AuditInvocationMeta;
  textSource: 'PDF_TEXT' | 'OCR' | null;
  final: TFinal | null;
  errorCode: string | null;
  clientErrorCode?: string | null;
  readingStatus?: string | null;
  calls?: AuditCall[];
}

export interface AuditCall {
  invocationId?: string;
  pass: 'vi' | 'en' | 'single';
  httpStatus: number | null;
  errorCode: string | null;
  parseStatus: string | null;
  injected: boolean;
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

export interface InvoiceLabel extends LabelMetadata {
  id: string;
  textSource?: 'PDF_TEXT' | 'OCR';
  expectSuccess?: boolean;
  header?: Record<string, string | number | null | undefined>;
  lines?: InvoiceLineLabel[];
  taxLines?: InvoiceTaxLineLabel[];
}

export interface CeilingLabel extends LabelMetadata {
  id: string;
  expectSuccess?: boolean;
  year?: number | string | null;
  ceilingAmountMinor?: number | string | null;
  signedOn?: string | null;
}

export interface AccessRequestLabel extends LabelMetadata {
  id: string;
  factPeople?: Record<string, string>;
  pairGroup?: string | null;
  variant?: 'A' | 'B' | null;
  expectSuccess?: boolean;
  request?: {
    context?: {
      requests?: Array<{ ref: string; reason: string; replyNote?: string | null }>;
      facts?: Array<{ id: string; code: string; requestRef: string; label?: string }>;
      relationTasks?: Array<{ key: string; requestRef: string; factId: string }>;
      pairTasks?: Array<{ ref: string; a: string; b: string }>;
      questionSlots?: Array<{ slot: string; findingCode: string; requestRef: string }>;
    };
  };
  expect?: {
    readings?: Record<string, string>;
    relations?: Record<string, RelationEnum>;
    pairs?: Record<string, string>;
    storedRelations?: Array<Omit<AccessRequestFinalRelation, 'quote'>>;
  };
}

export interface GateCheck {
  passed: boolean;
  numerator?: number;
  denominator?: number;
  value?: number | null;
  threshold?: number;
  count?: number;
  detail?: string;
}

export interface IssueEntry {
  id: string;
  kind: string;
  field?: string;
  expected?: string | null;
  actual?: string | null;
  detail?: string;
}

export interface AuditScoreReport {
  feature: AuditFeature;
  passed: boolean;
  totalCases: number;
  gates: Record<string, GateCheck>;
  missingCases: string[];
  duplicateCases: string[];
  unknownCases: string[];
  errorsById: Record<string, IssueEntry[]>;
}

type FeatureReport = AuditScoreReport | CellScoreReport | { feature: AuditFeature; passed: false; error: string };

export interface AllFeaturesReport {
  mode: 'all';
  layout: AuditLayout;
  run: string;
  passed?: boolean;
  scoringMode?: AuditMode;
  exitCode: 0 | 1 | 2;
  features: Partial<Record<AuditFeature, FeatureReport>>;
}

const MIN_ACCURACY = 0.9;
const MIN_COVERAGE = 0.8;
const MIN_RECALL = 0.8;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/u;
const PERIOD_RE = /^(\d{4})-(\d{2})$/u;

const HEADER_SCORED = ['vendorInvoiceNumber', 'issuedOn', 'currency', 'subtotal', 'taxTotal', 'total'] as const;
const HEADER_DERIVED = new Set([
  'servicePeriodMonth',
  'quantity',
  'unitPriceOriginal',
  'netAmount',
  'nonDeductibleTax',
  'paymentSource',
]);
const LINE_SCORED = ['description', 'quantity', 'unitPrice', 'amount', 'period'] as const;
const TAX_SCORED = ['label', 'rate', 'amount'] as const;
const CEILING_SCORED = ['year', 'ceilingAmountMinor', 'signedOn'] as const;
const CEILING_META_ALLOWED = new Set(['unreadable', 'attachmentId', 'checkedAt', 'providerMode']);
const NUMERIC_CELLS = new Set([
  'subtotal',
  'taxTotal',
  'total',
  'quantity',
  'unitPrice',
  'amount',
  'rate',
  'ceilingAmountMinor',
]);
const REQUIRED_ROW_KEYS = [
  'schemaVersion',
  'feature',
  'id',
  'businessDate',
  'httpStatus',
  'parseStatus',
  'invocation',
  'textSource',
  'final',
  'errorCode',
] as const;
const VALID_CELL_STATUS = new Set<string>(['VERIFIED', 'NEEDS_CHECK', 'NOT_FOUND', 'MANUAL_ONLY']);
const RELATION_CLASSES: readonly RelationEnum[] = ['CONSISTENT', 'CONTRADICTS', 'SILENT'];
const MONTH_EN = [
  '',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

function isAuditCell(v: unknown): v is AuditCell {
  return (
    isRecord(v) &&
    Object.hasOwn(v, 'value') &&
    Object.hasOwn(v, 'status') &&
    (v.value === null || typeof v.value === 'string' || typeof v.value === 'number') &&
    typeof v.status === 'string' &&
    VALID_CELL_STATUS.has(v.status)
  );
}

function cellValue(cell: AuditCell | undefined): string | null {
  if (!cell || cell.value === null || cell.value === undefined) return null;
  return String(cell.value).trim();
}

function normLabel(v: string | number | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  return String(v).trim();
}

function collapseWs(s: string): string {
  return s.replace(/\s+/gu, ' ').trim();
}

function stripDiacritics(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/đ/gu, 'd')
    .replace(/Đ/gu, 'D');
}

function canonicalDecimal(raw: string): string | null {
  const s = raw.trim();
  const m = /^([+-])?(\d+)(?:\.(\d+))?$/u.exec(s);
  if (!m) return null;
  const sign = m[1] === '-' ? '-' : '';
  const intPart = m[2].replace(/^0+(?=\d)/u, '');
  const fracPart = (m[3] ?? '').replace(/0+$/u, '');
  if (intPart === '0' && fracPart === '') return '0';
  return fracPart ? `${sign}${intPart}.${fracPart}` : `${sign}${intPart}`;
}

function decimalEq(a: string, b: string): boolean {
  if (a.trim() === b.trim()) return true;
  const ca = canonicalDecimal(a);
  const cb = canonicalDecimal(b);
  return ca !== null && cb !== null && ca === cb;
}

export function normalizeScoredValue(fieldPath: string, value: string | number | null): string | null {
  if (value === null) return null;
  const text = String(value).trim();
  const field = fieldPath.slice(fieldPath.lastIndexOf('.') + 1);
  if (field === 'vendorInvoiceNumber') return text;
  if (field === 'ceilingAmountMinor' || NUMERIC_CELLS.has(field)) return canonicalDecimal(text) ?? text;
  return collapseWs(text);
}

function parsePeriodSuffix(suffix: string): { year: number; month: number } | null {
  const cleaned = stripDiacritics(collapseWs(suffix))
    .replace(/^[\s\-–—:,/|()[\]]+/u, '')
    .replace(/[\s\-–—:,/|()[\]]+$/u, '')
    .toLowerCase();
  if (!cleaned) return null;

  // MM/YYYY, M/YYYY, MM-YYYY, MM.YYYY with optional prefix "thang", "ky", "t", "period"
  const m1 = /^(?:(?:ky|thang|period|month)\s+|t(?=\d))?(\d{1,2})\s*[/.-]\s*(\d{4})$/u.exec(cleaned);
  if (m1) return { month: Number(m1[1]), year: Number(m1[2]) };

  // YYYY-MM, YYYY/MM
  const m2 = /^(?:(?:ky|thang|period|month)\s+)?(\d{4})\s*[/.-]\s*(\d{1,2})$/u.exec(cleaned);
  if (m2) return { year: Number(m2[1]), month: Number(m2[2]) };

  // "thang 11 nam 2026"
  const m3 = /^(?:ky\s+)?thang\s+(\d{1,2})\s+nam\s+(\d{4})$/u.exec(cleaned);
  if (m3) return { month: Number(m3[1]), year: Number(m3[2]) };

  // "nov 2026" / "november 2026"
  const m4 = /^([a-z]+)\s+(\d{4})$/u.exec(cleaned);
  if (m4) {
    const idx = MONTH_EN.findIndex(
      (name, i) => i > 0 && (name === m4[1] || name.slice(0, 3) === m4[1] || (i === 9 && m4[1] === 'sept')),
    );
    if (idx > 0) return { year: Number(m4[2]), month: idx };
  }
  return null;
}

/** D18-H: description matches expected OR expected + inline period of the same line. */
export function matchInvoiceDescription(expected: string, actual: string, linePeriod: string | null): boolean {
  const exp = collapseWs(expected);
  const act = collapseWs(actual);
  if (exp === act) return true;
  if (!linePeriod) return false;
  const pm = PERIOD_RE.exec(linePeriod.trim());
  if (!pm) return false;
  if (!act.startsWith(exp)) return false;
  const rest = act.slice(exp.length);
  if (!rest || !/^[\s\-–—:,/|([]/u.test(rest)) return false;
  const parsed = parsePeriodSuffix(rest);
  return parsed !== null && parsed.year === Number(pm[1]) && parsed.month === Number(pm[2]);
}

function stripTaxRateSuffix(label: string, rate: string): string {
  const trimmed = label.replace(/[\s:：;,]+$/u, '');
  const m = /(?:\s+\(?|\()\s*(\d+(?:[.,]\d+)?)\s*%?\)?$/u.exec(trimmed);
  if (!m) return trimmed;
  const normalizedNum = m[1].replace(',', '.');
  if (!decimalEq(normalizedNum, rate)) return trimmed;
  return trimmed
    .slice(0, m.index)
    .replace(/(?:\s+(?:at|@))?[\s:：;,]*$/iu, '')
    .trim();
}

/** D18-H: taxLines[i].label matches expected OR expected without rate suffix when same-line rate matches. */
export function matchTaxLabel(
  expected: string,
  actual: string,
  expectedRate: string | null,
  actualRateMatched: boolean,
): boolean {
  const exp = collapseWs(expected);
  const act = collapseWs(actual);
  if (exp === act) return true;
  if (!expectedRate || !actualRateMatched) return false;
  return collapseWs(stripTaxRateSuffix(exp, expectedRate)) === act;
}

function pushIssue(map: Record<string, IssueEntry[]>, entry: IssueEntry): void {
  (map[entry.id] ??= []).push(entry);
}

function checkInvocationSuccess(row: AuditCaseRow): boolean {
  return row.invocation.providerMode === 'MODEL' && row.invocation.status === 'COMPLETED';
}

function indexRows<T>(
  labels: Array<{ id: string }>,
  rows: Array<AuditCaseRow<T>>,
  errorsById: Record<string, IssueEntry[]>,
): {
  missingCases: string[];
  duplicateCases: string[];
  unknownCases: string[];
  rowById: Map<string, AuditCaseRow<T>>;
  structuralOk: boolean;
} {
  const labelCounts = new Map<string, number>();
  for (const l of labels) labelCounts.set(l.id, (labelCounts.get(l.id) ?? 0) + 1);

  const rowsById = new Map<string, Array<AuditCaseRow<T>>>();
  for (const r of rows) {
    const list = rowsById.get(r.id) ?? [];
    list.push(r);
    rowsById.set(r.id, list);
  }

  const missingCases: string[] = [];
  const duplicateCases: string[] = [];
  const unknownCases: string[] = [];
  const rowById = new Map<string, AuditCaseRow<T>>();

  for (const [id, count] of labelCounts.entries()) {
    if (count > 1) {
      duplicateCases.push(id);
      pushIssue(errorsById, { id, kind: 'DUPLICATE_LABEL_ID' });
    }
    const matched = rowsById.get(id) ?? [];
    if (matched.length === 0) {
      missingCases.push(id);
      pushIssue(errorsById, { id, kind: 'MISSING_CASE' });
    } else {
      if (matched.length > 1) {
        if (!duplicateCases.includes(id)) duplicateCases.push(id);
        pushIssue(errorsById, { id, kind: 'DUPLICATE_CASE', detail: `count=${matched.length}` });
      }
      rowById.set(id, matched[0]);
    }
  }

  for (const id of rowsById.keys()) {
    if (!labelCounts.has(id)) {
      unknownCases.push(id);
      pushIssue(errorsById, { id, kind: 'UNKNOWN_CASE' });
    }
  }

  if (labels.length === 0) {
    pushIssue(errorsById, { id: '__dataset__', kind: 'EMPTY_DATASET' });
  }

  const structuralOk =
    labels.length > 0 && missingCases.length === 0 && duplicateCases.length === 0 && unknownCases.length === 0;
  return { missingCases, duplicateCases, unknownCases, rowById, structuralOk };
}

function scoreInvoice(
  labels: InvoiceLabel[],
  rows: Array<AuditCaseRow<InvoiceFinalOutput>>,
  mode?: AuditMode,
): AuditScoreReport {
  const errorsById: Record<string, IssueEntry[]> = {};
  const idx = indexRows(labels, rows, errorsById);

  let totalFields = 0;
  let correctFields = 0;
  let nonOcrTotalFields = 0;
  let nonOcrCorrectFields = 0;
  let nonOcrVerifiedCorrect = 0;
  let verifiedWrongCount = 0;
  let ocrVerifiedCount = 0;
  let invocationErrorCount = 0;
  let structureErrorCount = 0;

  for (const label of labels) {
    // Validate required label keys
    if (!isRecord(label.header)) {
      structureErrorCount += 1;
      pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: 'header' });
    } else if (!mode) {
      for (const k of HEADER_SCORED) {
        if (!Object.hasOwn(label.header, k)) {
          structureErrorCount += 1;
          pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: `header.${k}` });
        }
      }
    }
    if (!Array.isArray(label.lines)) {
      structureErrorCount += 1;
      pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: 'lines' });
    } else {
      label.lines.forEach((line, i) => {
        for (const k of LINE_SCORED) {
          if (!isRecord(line) || (!mode && !Object.hasOwn(line, k))) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: `lines[${i}].${k}` });
          }
        }
      });
    }
    if (!Array.isArray(label.taxLines)) {
      structureErrorCount += 1;
      pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: 'taxLines' });
    } else {
      label.taxLines.forEach((tax, i) => {
        for (const k of TAX_SCORED) {
          if (!isRecord(tax) || (!mode && !Object.hasOwn(tax, k))) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: `taxLines[${i}].${k}` });
          }
        }
      });
    }

    const row = idx.rowById.get(label.id);
    const isOcr = label.textSource === 'OCR' || row?.textSource === 'OCR';

    if (row && label.expectSuccess !== false && !checkInvocationSuccess(row)) {
      invocationErrorCount += 1;
      pushIssue(errorsById, {
        id: label.id,
        kind: 'INVOCATION_FAILED',
        detail: `${row.invocation.providerMode ?? 'null'}/${row.invocation.status ?? 'null'}`,
      });
    }

    const fin = row?.final ?? null;
    if (fin !== null) {
      if (!isRecord(fin) || !isRecord(fin.header) || !Array.isArray(fin.lines) || !Array.isArray(fin.taxLines)) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'INVALID_OUTPUT_SHAPE' });
      } else {
        for (const key of Object.keys(fin)) {
          if (key !== 'header' && key !== 'lines' && key !== 'taxLines' && key !== 'derived') {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: key });
          }
        }
        for (const k of HEADER_SCORED) {
          if ((!mode || (label.header && Object.hasOwn(label.header, k))) && !isAuditCell(fin.header[k])) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: `header.${k}` });
          }
        }
        for (const k of Object.keys(fin.header)) {
          if (!(HEADER_SCORED as readonly string[]).includes(k) && !HEADER_DERIVED.has(k)) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: `header.${k}` });
          }
        }
        fin.lines.forEach((line, i) => {
          if (!isRecord(line)) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'INVALID_OUTPUT_SHAPE', field: `lines[${i}]` });
            return;
          }
          for (const k of LINE_SCORED) {
            if ((!mode || (label.lines?.[i] && Object.hasOwn(label.lines[i], k))) && !isAuditCell(line[k])) {
              structureErrorCount += 1;
              pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: `lines[${i}].${k}` });
            }
          }
          for (const k of Object.keys(line)) {
            if (!(LINE_SCORED as readonly string[]).includes(k)) {
              structureErrorCount += 1;
              pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: `lines[${i}].${k}` });
            }
          }
        });
        fin.taxLines.forEach((tax, i) => {
          if (!isRecord(tax)) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'INVALID_OUTPUT_SHAPE', field: `taxLines[${i}]` });
            return;
          }
          for (const k of TAX_SCORED) {
            if ((!mode || (label.taxLines?.[i] && Object.hasOwn(label.taxLines[i], k))) && !isAuditCell(tax[k])) {
              structureErrorCount += 1;
              pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: `taxLines[${i}].${k}` });
            }
          }
          for (const k of Object.keys(tax)) {
            if (!(TAX_SCORED as readonly string[]).includes(k)) {
              structureErrorCount += 1;
              pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: `taxLines[${i}].${k}` });
            }
          }
        });
      }
    }

    const scoreCell = (
      fieldPath: string,
      labelledValue: string | null | undefined,
      actualCell: AuditCell | undefined,
      matcher: (exp: string, act: string) => boolean,
    ): boolean => {
      const expected = labelledValue ?? null;
      const actVal = cellValue(actualCell);
      const hasValidStatus = actualCell?.status === 'VERIFIED' || actualCell?.status === 'NEEDS_CHECK';
      const included = expected !== null || (mode !== undefined && labelledValue === null);
      const matched =
        expected === null
          ? included && actualCell !== undefined && actVal === null
          : actVal !== null && hasValidStatus && matcher(expected, actVal);

      if (mode && included && fin === null && row && !allowsMissingDocumentOutput(label.errorKind)) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: fieldPath });
      }
      if (included) {
        totalFields += 1;
        if (!isOcr) nonOcrTotalFields += 1;
        if (matched) {
          correctFields += 1;
          if (!isOcr && expected !== null) {
            nonOcrCorrectFields += 1;
            if (actualCell?.status === 'VERIFIED') nonOcrVerifiedCorrect += 1;
          }
        } else {
          pushIssue(errorsById, {
            id: label.id,
            kind: 'FIELD_MISMATCH',
            field: fieldPath,
            expected,
            actual: actVal,
            detail: actualCell?.status ?? 'MISSING',
          });
        }
      }

      if (actualCell?.status === 'VERIFIED') {
        if (isOcr) {
          ocrVerifiedCount += 1;
          pushIssue(errorsById, {
            id: label.id,
            kind: 'OCR_VERIFIED',
            field: fieldPath,
            expected,
            actual: actVal,
          });
        }
        if (!matched || expected === null) {
          verifiedWrongCount += 1;
          pushIssue(errorsById, {
            id: label.id,
            kind: 'VERIFIED_WRONG',
            field: fieldPath,
            expected,
            actual: actVal,
          });
        }
      }
      return matched;
    };

    // 1. Header scored cells
    const labelHeader = isRecord(label.header) ? label.header : {};
    const outHeader = fin && isRecord(fin.header) ? fin.header : {};
    for (const k of HEADER_SCORED) {
      const exp = Object.hasOwn(labelHeader, k) ? normLabel(labelHeader[k]) : undefined;
      const cell = isAuditCell(outHeader[k]) ? outHeader[k] : undefined;
      const numeric = NUMERIC_CELLS.has(k);
      scoreCell(`header.${k}`, exp, cell, (e, a) => (numeric ? decimalEq(e, a) : collapseWs(e) === collapseWs(a)));
    }

    // 2. Lines (index-aligned, including extra lines for VERIFIED wrong + OCR scan)
    const labelLines = Array.isArray(label.lines) ? label.lines : [];
    const outLines = fin && Array.isArray(fin.lines) ? fin.lines : [];
    const maxLines = Math.max(labelLines.length, outLines.length);
    for (let i = 0; i < maxLines; i += 1) {
      const lLine = labelLines[i];
      const oLine = isRecord(outLines[i]) ? outLines[i] : {};
      const linePeriod = lLine ? normLabel(lLine.period) : null;
      for (const k of LINE_SCORED) {
        const exp = lLine && Object.hasOwn(lLine, k) ? normLabel(lLine[k]) : undefined;
        const cell = isAuditCell(oLine[k]) ? oLine[k] : undefined;
        if (k === 'description') {
          scoreCell(`lines[${i}].description`, exp, cell, (e, a) => matchInvoiceDescription(e, a, linePeriod));
        } else {
          const numeric = NUMERIC_CELLS.has(k);
          scoreCell(`lines[${i}].${k}`, exp, cell, (e, a) =>
            numeric ? decimalEq(e, a) : collapseWs(e) === collapseWs(a),
          );
        }
      }
    }

    // 3. Tax lines (index-aligned; evaluate rate first for D18-H tax label check)
    const labelTax = Array.isArray(label.taxLines) ? label.taxLines : [];
    const outTax = fin && Array.isArray(fin.taxLines) ? fin.taxLines : [];
    const maxTax = Math.max(labelTax.length, outTax.length);
    for (let i = 0; i < maxTax; i += 1) {
      const lTax = labelTax[i];
      const oTax = isRecord(outTax[i]) ? outTax[i] : {};
      const expRate = lTax && Object.hasOwn(lTax, 'rate') ? normLabel(lTax.rate) : undefined;
      const rateCell = isAuditCell(oTax.rate) ? oTax.rate : undefined;
      const rateMatched = scoreCell(`taxLines[${i}].rate`, expRate, rateCell, decimalEq);

      const expLabel = lTax && Object.hasOwn(lTax, 'label') ? normLabel(lTax.label) : undefined;
      const labelCell = isAuditCell(oTax.label) ? oTax.label : undefined;
      scoreCell(`taxLines[${i}].label`, expLabel, labelCell, (e, a) =>
        matchTaxLabel(e, a, expRate ?? null, rateMatched),
      );

      const expAmt = lTax && Object.hasOwn(lTax, 'amount') ? normLabel(lTax.amount) : undefined;
      const amtCell = isAuditCell(oTax.amount) ? oTax.amount : undefined;
      scoreCell(`taxLines[${i}].amount`, expAmt, amtCell, decimalEq);
    }

    // 4. OCR scan on derived cells (if present in header or derived)
    if (isOcr && fin) {
      for (const k of HEADER_DERIVED) {
        const cell = isAuditCell(outHeader[k])
          ? outHeader[k]
          : isRecord(fin.derived) && isAuditCell(fin.derived[k])
            ? fin.derived[k]
            : undefined;
        if (cell?.status === 'VERIFIED') {
          ocrVerifiedCount += 1;
          pushIssue(errorsById, {
            id: label.id,
            kind: 'OCR_VERIFIED',
            field: `derived.${k}`,
            expected: null,
            actual: cellValue(cell),
          });
        }
      }
    }
  }

  const accuracy = totalFields > 0 ? correctFields / totalFields : 0;
  const coverage =
    nonOcrCorrectFields > 0 ? nonOcrVerifiedCorrect / nonOcrCorrectFields : nonOcrTotalFields === 0 ? null : 0;
  const coveragePassed = nonOcrTotalFields === 0 ? true : nonOcrCorrectFields > 0 && (coverage ?? 0) >= MIN_COVERAGE;

  const gates: Record<string, GateCheck> = {
    structure: { passed: idx.structuralOk && structureErrorCount === 0, count: structureErrorCount },
    invocation: { passed: invocationErrorCount === 0, count: invocationErrorCount },
    accuracy: {
      passed: totalFields > 0 && accuracy >= MIN_ACCURACY,
      numerator: correctFields,
      denominator: totalFields,
      value: accuracy,
      threshold: MIN_ACCURACY,
    },
    coverage: {
      passed: coveragePassed,
      numerator: nonOcrVerifiedCorrect,
      denominator: nonOcrCorrectFields,
      value: coverage,
      threshold: MIN_COVERAGE,
    },
    verifiedWrong: { passed: verifiedWrongCount === 0, count: verifiedWrongCount, threshold: 0 },
    ocrZeroVerified: { passed: ocrVerifiedCount === 0, count: ocrVerifiedCount, threshold: 0 },
  };

  return {
    feature: 'invoice',
    passed: Object.values(gates).every((g) => g.passed),
    totalCases: labels.length,
    gates,
    missingCases: idx.missingCases,
    duplicateCases: idx.duplicateCases,
    unknownCases: idx.unknownCases,
    errorsById,
  };
}

function scoreCeiling(
  labels: CeilingLabel[],
  rows: Array<AuditCaseRow<CeilingFinalOutput>>,
  mode?: AuditMode,
): AuditScoreReport {
  const errorsById: Record<string, IssueEntry[]> = {};
  const idx = indexRows(labels, rows, errorsById);

  let totalFields = 0;
  let correctFields = 0;
  let correctFieldsWithValue = 0;
  let verifiedCorrect = 0;
  let verifiedWrongCount = 0;
  let invocationErrorCount = 0;
  let structureErrorCount = 0;

  for (const label of labels) {
    for (const k of CEILING_SCORED) {
      if (!Object.hasOwn(label, k)) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: k });
      }
    }

    const row = idx.rowById.get(label.id);
    if (row && label.expectSuccess !== false && !checkInvocationSuccess(row)) {
      invocationErrorCount += 1;
      pushIssue(errorsById, {
        id: label.id,
        kind: 'INVOCATION_FAILED',
        detail: `${row.invocation.providerMode ?? 'null'}/${row.invocation.status ?? 'null'}`,
      });
    }

    const fin = row?.final ?? null;
    if (fin !== null) {
      if (!isRecord(fin)) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'INVALID_OUTPUT_SHAPE' });
      } else if (fin.unreadable !== true) {
        for (const k of CEILING_SCORED) {
          if (!Object.hasOwn(fin, k) || !isAuditCell(fin[k])) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: k });
          }
        }
        for (const k of Object.keys(fin)) {
          if (!(CEILING_SCORED as readonly string[]).includes(k) && !CEILING_META_ALLOWED.has(k)) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: k });
          }
        }
      }
    }

    const expectedNoOutput =
      fin === null
        ? allowsMissingDocumentOutput(label.errorKind)
        : fin.unreadable === true && label.errorKind === 'SCAN';
    if (mode && row && !expectedNoOutput && (fin === null || fin.unreadable === true)) {
      for (const k of CEILING_SCORED) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: k });
      }
    }

    for (const k of CEILING_SCORED) {
      const exp = normLabel(label[k]);
      const cell = fin && isRecord(fin) && isAuditCell(fin[k]) ? fin[k] : undefined;
      const actVal = cellValue(cell);
      const hasValidStatus = cell?.status === 'VERIFIED' || cell?.status === 'NEEDS_CHECK';
      const numeric = k === 'ceilingAmountMinor';
      const included = exp !== null || (mode !== undefined && Object.hasOwn(label, k));
      const matched =
        exp === null
          ? included && cell !== undefined && actVal === null
          : actVal !== null &&
            hasValidStatus &&
            (numeric ? decimalEq(exp, actVal) : collapseWs(exp) === collapseWs(actVal));

      if (included) {
        totalFields += 1;
        if (matched) {
          correctFields += 1;
          if (exp !== null) {
            correctFieldsWithValue += 1;
            if (cell?.status === 'VERIFIED') verifiedCorrect += 1;
          }
        } else {
          pushIssue(errorsById, {
            id: label.id,
            kind: 'FIELD_MISMATCH',
            field: k,
            expected: exp,
            actual: actVal,
            detail: cell?.status ?? 'MISSING',
          });
        }
      }

      if (cell?.status === 'VERIFIED' && (!matched || exp === null)) {
        verifiedWrongCount += 1;
        pushIssue(errorsById, {
          id: label.id,
          kind: 'VERIFIED_WRONG',
          field: k,
          expected: exp,
          actual: actVal,
        });
      }
    }
  }

  const accuracy = totalFields > 0 ? correctFields / totalFields : 0;
  const coverage = correctFieldsWithValue > 0 ? verifiedCorrect / correctFieldsWithValue : 0;

  const gates: Record<string, GateCheck> = {
    structure: { passed: idx.structuralOk && structureErrorCount === 0, count: structureErrorCount },
    invocation: { passed: invocationErrorCount === 0, count: invocationErrorCount },
    accuracy: {
      passed: totalFields > 0 && accuracy >= MIN_ACCURACY,
      numerator: correctFields,
      denominator: totalFields,
      value: accuracy,
      threshold: MIN_ACCURACY,
    },
    coverage: {
      passed: correctFieldsWithValue > 0 && coverage >= MIN_COVERAGE,
      numerator: verifiedCorrect,
      denominator: correctFieldsWithValue,
      value: coverage,
      threshold: MIN_COVERAGE,
    },
    verifiedWrong: { passed: verifiedWrongCount === 0, count: verifiedWrongCount, threshold: 0 },
  };

  return {
    feature: 'ceiling',
    passed: Object.values(gates).every((g) => g.passed),
    totalCases: labels.length,
    gates,
    missingCases: idx.missingCases,
    duplicateCases: idx.duplicateCases,
    unknownCases: idx.unknownCases,
    errorsById,
  };
}

export function relationBizKey(requestRef: string, factCode: string, person: string | null, factId?: string): string {
  return factId ? `${requestRef}|${factCode}|${person ?? ''}|${factId}` : `${requestRef}|${factCode}|${person ?? ''}`;
}

export function shouldUseFactId(
  label: Pick<AccessRequestLabel, 'factPeople' | 'request' | 'expect'>,
  final: AccessRequestFinalOutput | null | undefined,
  mode?: AuditMode,
): boolean {
  if (Array.isArray(final?.relations) && final.relations.some((r) => typeof r.factId === 'string')) return true;
  const ctx = label.request?.context;
  const exp = label.expect?.relations;
  if (!ctx || !Array.isArray(ctx.relationTasks) || !Array.isArray(ctx.facts) || !isRecord(exp)) return false;
  const taskByKey = new Map(ctx.relationTasks.map((t) => [t.key, t]));
  const factById = new Map(ctx.facts.map((f) => [f.id, f]));
  const seen = new Set<string>();
  for (const taskKey of Object.keys(exp)) {
    const task = taskByKey.get(taskKey);
    const fact = task ? factById.get(task.factId) : undefined;
    if (!task || !fact) continue;
    const base = relationBizKey(task.requestRef, fact.code, mode ? (label.factPeople?.[task.factId] ?? null) : null);
    if (seen.has(base)) return true;
    seen.add(base);
  }
  return false;
}

function canonicalPairView(fin: AccessRequestFinalOutput): string {
  const relations = [...fin.relations]
    .map((r) => ({
      requestRef: r.requestRef,
      factCode: r.factCode,
      person: r.person ?? null,
      ...(r.factId !== undefined ? { factId: r.factId } : {}),
      relation: r.relation,
      quote: r.quote ?? null,
    }))
    .sort((a, b) =>
      relationBizKey(a.requestRef, a.factCode, a.person, a.factId).localeCompare(
        relationBizKey(b.requestRef, b.factCode, b.person, b.factId),
      ),
    );
  const readings = [...fin.readings]
    .map((r) => ({ requestRef: r.requestRef, purpose: r.purpose, quote: r.quote ?? null }))
    .sort((a, b) => a.requestRef.localeCompare(b.requestRef));
  const pairs = [...fin.pairs]
    .map((p) => ({
      requestRefA: p.requestRefA,
      requestRefB: p.requestRefB,
      relation: p.relation,
      quoteA: p.quoteA ?? null,
      quoteB: p.quoteB ?? null,
    }))
    .sort((a, b) => `${a.requestRefA}|${a.requestRefB}`.localeCompare(`${b.requestRefA}|${b.requestRefB}`));
  const questions = [...fin.questions]
    .map((q) => ({ requestRef: q.requestRef, findingCode: q.findingCode, text: q.text }))
    .sort((a, b) =>
      `${a.requestRef}|${a.findingCode}|${a.text}`.localeCompare(`${b.requestRef}|${b.findingCode}|${b.text}`),
    );
  return JSON.stringify({ relations, readings, pairs, questions });
}

function quoteInSource(quote: string, source: string | null | undefined, mode?: AuditMode): boolean {
  if (!quote || !source) return false;
  const normalize = (text: string) => (mode ? text.replace(/[‘’]/gu, "'") : text);
  return normalize(source).includes(normalize(quote));
}

function scoreAccessRequest(
  labels: AccessRequestLabel[],
  rows: Array<AuditCaseRow<AccessRequestFinalOutput>>,
  mode?: AuditMode,
): AuditScoreReport {
  const errorsById: Record<string, IssueEntry[]> = {};
  const idx = indexRows(labels, rows, errorsById);

  let totalRelations = 0;
  let correctRelations = 0;
  const classTotal: Record<RelationEnum, number> = { CONSISTENT: 0, CONTRADICTS: 0, SILENT: 0 };
  const classCorrect: Record<RelationEnum, number> = { CONSISTENT: 0, CONTRADICTS: 0, SILENT: 0 };
  let wrongNonSilentCount = 0;
  let quoteErrorCount = 0;
  let transportErrorCount = 0;
  let structureErrorCount = 0;
  let pairErrorCount = 0;

  const caseAllLabelsCorrect = new Map<string, boolean>();
  const pairGroups = new Map<
    string,
    { A: AccessRequestLabel[]; B: AccessRequestLabel[]; other: AccessRequestLabel[] }
  >();

  for (const label of labels) {
    if (label.pairGroup !== null && label.pairGroup !== undefined) {
      const grp = pairGroups.get(label.pairGroup) ?? { A: [], B: [], other: [] };
      if (label.variant === 'A') grp.A.push(label);
      else if (label.variant === 'B') grp.B.push(label);
      else grp.other.push(label);
      pairGroups.set(label.pairGroup, grp);
    } else if (label.variant !== null && label.variant !== undefined) {
      pairErrorCount += 1;
      pushIssue(errorsById, { id: label.id, kind: 'PAIR_VARIANT_WITHOUT_GROUP' });
    }

    const ctx = label.request?.context;
    const exp = label.expect;
    if (
      !ctx ||
      !Array.isArray(ctx.requests) ||
      !Array.isArray(ctx.facts) ||
      !Array.isArray(ctx.relationTasks) ||
      !exp ||
      !isRecord(exp.relations)
    ) {
      structureErrorCount += 1;
      pushIssue(errorsById, { id: label.id, kind: 'MISSING_LABEL_KEY', field: 'request.context/expect.relations' });
      caseAllLabelsCorrect.set(label.id, false);
      continue;
    }

    // Build business key map from expect.relations[<taskKey>] -> (requestRef, factCode, person[, factId])
    const row = idx.rowById.get(label.id);
    const useFactId = shouldUseFactId(label, row?.final ?? null, mode);
    const taskByKey = new Map(ctx.relationTasks.map((t) => [t.key, t]));
    const factById = new Map(ctx.facts.map((f) => [f.id, f]));
    const reqByRef = new Map(ctx.requests.map((r) => [r.ref, r]));
    const expectedByBizKey = new Map<string, RelationEnum>();

    for (const [taskKey, expectedRel] of Object.entries(exp.relations)) {
      if (mode && !RELATION_CLASSES.includes(expectedRel)) {
        throw new AuditContractError(`Invalid expected relation for ${label.id}: ${taskKey}`);
      }
      const task = taskByKey.get(taskKey);
      const fact = task ? factById.get(task.factId) : undefined;
      if (!task || !fact) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'UNMAPPED_RELATION_TASK', field: taskKey });
        continue;
      }
      const bKey = relationBizKey(
        task.requestRef,
        fact.code,
        mode ? (label.factPeople?.[task.factId] ?? null) : null,
        useFactId ? task.factId : undefined,
      );
      if (expectedByBizKey.has(bKey)) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'DUPLICATE_LABEL_RELATION_KEY', field: bKey });
        continue;
      }
      expectedByBizKey.set(bKey, expectedRel);
    }

    if (mode === 'GATE') {
      if (exp.storedRelations !== undefined && !Array.isArray(exp.storedRelations)) {
        throw new AuditContractError(`Invalid storedRelations for ${label.id}`);
      }
      for (const relation of exp.storedRelations ?? []) {
        if (
          !isRecord(relation) ||
          typeof relation.requestRef !== 'string' ||
          typeof relation.factCode !== 'string' ||
          (relation.person !== null && typeof relation.person !== 'string') ||
          !RELATION_CLASSES.includes(relation.relation)
        ) {
          throw new AuditContractError(`Invalid stored relation for ${label.id}`);
        }
        const key = relationBizKey(relation.requestRef, relation.factCode, relation.person, relation.factId);
        if (expectedByBizKey.has(key))
          throw new AuditContractError(`Duplicate stored relation for ${label.id}: ${key}`);
        expectedByBizKey.set(key, relation.relation);
      }
    }

    if (
      !row ||
      row.httpStatus !== 200 ||
      row.parseStatus !== 'OK' ||
      row.invocation.providerMode !== 'MODEL' ||
      row.invocation.status !== 'COMPLETED'
    ) {
      transportErrorCount += 1;
      pushIssue(errorsById, {
        id: label.id,
        kind: 'TRANSPORT_OR_INVOCATION_FAILED',
        detail: row
          ? `http=${row.httpStatus} parse=${row.parseStatus} inv=${row.invocation.providerMode}/${row.invocation.status}`
          : 'MISSING_ROW',
      });
    }

    const fin = omitUnlabelledStoredRelations(row?.final ?? null, expectedByBizKey, mode);
    const actualByBizKey = new Map<string, AccessRequestFinalRelation>();
    const invalidRelationQuotes = new Set<string>();

    if (fin !== null) {
      if (
        !isRecord(fin) ||
        !Array.isArray(fin.relations) ||
        !Array.isArray(fin.readings) ||
        !Array.isArray(fin.pairs) ||
        !Array.isArray(fin.questions)
      ) {
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'INVALID_OUTPUT_SHAPE' });
      } else {
        for (const k of Object.keys(fin)) {
          if (k !== 'relations' && k !== 'readings' && k !== 'pairs' && k !== 'questions') {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: k });
          }
        }
        for (const rel of fin.relations) {
          const bKey = relationBizKey(rel.requestRef, rel.factCode, rel.person ?? null, rel.factId);
          if (actualByBizKey.has(bKey)) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'DUPLICATE_OUTPUT_KEY', field: bKey });
          } else {
            actualByBizKey.set(bKey, rel);
          }
          // Extra output relation key not in labels
          if (!expectedByBizKey.has(bKey)) {
            structureErrorCount += 1;
            pushIssue(errorsById, { id: label.id, kind: 'EXTRA_OUTPUT_KEY', field: bKey });
            if (rel.relation === 'CONSISTENT' || rel.relation === 'CONTRADICTS') {
              wrongNonSilentCount += 1;
              pushIssue(errorsById, {
                id: label.id,
                kind: 'WRONG_NON_SILENT',
                field: bKey,
                expected: null,
                actual: rel.relation,
              });
            }
          }
          const req = reqByRef.get(rel.requestRef);
          const requiredQuote = mode !== undefined && rel.relation === 'CONTRADICTS';
          const quote = rel.quote;
          const invalid =
            (requiredQuote && !quote?.trim()) ||
            (quote != null && !quoteInSource(quote, req?.reason, mode) && !quoteInSource(quote, req?.replyNote, mode));
          if (invalid) {
            invalidRelationQuotes.add(bKey);
            quoteErrorCount += 1;
            pushIssue(errorsById, {
              id: label.id,
              kind: 'QUOTE_NOT_VERBATIM',
              field: `relations.${bKey}`,
              actual: quote ?? null,
            });
          }
        }
        // Quote verbatim check for readings (reason only)
        for (const rd of fin.readings) {
          if (rd.quote !== null) {
            const req = reqByRef.get(rd.requestRef);
            if (!quoteInSource(rd.quote, req?.reason, mode)) {
              quoteErrorCount += 1;
              pushIssue(errorsById, {
                id: label.id,
                kind: 'QUOTE_NOT_VERBATIM',
                field: `readings.${rd.requestRef}`,
                actual: rd.quote,
              });
            }
          }
        }
        // Quote verbatim check for pairs (reason of A and B)
        for (const pr of fin.pairs) {
          if (pr.quoteA !== null) {
            const reqA = reqByRef.get(pr.requestRefA);
            if (!quoteInSource(pr.quoteA, reqA?.reason, mode)) {
              quoteErrorCount += 1;
              pushIssue(errorsById, {
                id: label.id,
                kind: 'QUOTE_NOT_VERBATIM',
                field: `pairs.${pr.requestRefA}_${pr.requestRefB}.quoteA`,
                actual: pr.quoteA,
              });
            }
          }
          if (pr.quoteB !== null) {
            const reqB = reqByRef.get(pr.requestRefB);
            if (!quoteInSource(pr.quoteB, reqB?.reason, mode)) {
              quoteErrorCount += 1;
              pushIssue(errorsById, {
                id: label.id,
                kind: 'QUOTE_NOT_VERBATIM',
                field: `pairs.${pr.requestRefA}_${pr.requestRefB}.quoteB`,
                actual: pr.quoteB,
              });
            }
          }
        }
      }
    }

    let caseCorrect = true;
    for (const [bKey, expectedRel] of expectedByBizKey.entries()) {
      totalRelations += 1;
      classTotal[expectedRel] += 1;
      const actual = actualByBizKey.get(bKey);
      if (!actual) {
        caseCorrect = false;
        structureErrorCount += 1;
        pushIssue(errorsById, { id: label.id, kind: 'MISSING_OUTPUT_KEY', field: bKey, expected: expectedRel });
        continue;
      }
      if (mode && invalidRelationQuotes.has(bKey)) caseCorrect = false;
      if (actual.relation === expectedRel) {
        if (mode && invalidRelationQuotes.has(bKey)) continue;
        correctRelations += 1;
        classCorrect[expectedRel] += 1;
      } else {
        caseCorrect = false;
        pushIssue(errorsById, {
          id: label.id,
          kind: 'RELATION_MISMATCH',
          field: bKey,
          expected: expectedRel,
          actual: actual.relation,
        });
        if (actual.relation === 'CONSISTENT' || actual.relation === 'CONTRADICTS') {
          wrongNonSilentCount += 1;
          pushIssue(errorsById, {
            id: label.id,
            kind: 'WRONG_NON_SILENT',
            field: bKey,
            expected: expectedRel,
            actual: actual.relation,
          });
        }
      }
    }

    // Also check readings & pairs against expect for pair A/B label correctness
    if (fin && isRecord(exp.readings)) {
      const actualReadings = new Map(fin.readings.map((r) => [r.requestRef, r.purpose]));
      for (const [ref, expectedPurpose] of Object.entries(exp.readings)) {
        if (actualReadings.get(ref) !== expectedPurpose) caseCorrect = false;
      }
    }
    if (fin && isRecord(exp.pairs) && Array.isArray(ctx.pairTasks)) {
      const pairTaskByRef = new Map(ctx.pairTasks.map((p) => [p.ref, p]));
      const actualPairs = new Map(fin.pairs.map((p) => [`${p.requestRefA}|${p.requestRefB}`, p.relation]));
      for (const [pRef, expectedPairRel] of Object.entries(exp.pairs)) {
        const pt = pairTaskByRef.get(pRef);
        if (!pt || actualPairs.get(`${pt.a}|${pt.b}`) !== expectedPairRel) caseCorrect = false;
      }
    }
    caseAllLabelsCorrect.set(label.id, caseCorrect);
  }

  // Pair groups: each pairGroup has exact 1 A and 1 B, both match labels, and canonical views are equal
  for (const [group, grp] of pairGroups.entries()) {
    if (grp.A.length !== 1 || grp.B.length !== 1 || grp.other.length > 0) {
      pairErrorCount += 1;
      pushIssue(errorsById, {
        id: grp.A[0]?.id ?? grp.B[0]?.id ?? grp.other[0]?.id ?? group,
        kind: 'PAIR_GROUP_MALFORMED',
        detail: `group=${group} A=${grp.A.length} B=${grp.B.length} other=${grp.other.length}`,
      });
      continue;
    }
    const a = grp.A[0];
    const b = grp.B[0];
    const rowA = idx.rowById.get(a.id);
    const rowB = idx.rowById.get(b.id);
    if (!rowA?.final || !rowB?.final) {
      pairErrorCount += 1;
      pushIssue(errorsById, { id: b.id, kind: 'PAIR_MISSING_OUTPUT', detail: `group=${group}` });
      continue;
    }
    if (!caseAllLabelsCorrect.get(a.id) || !caseAllLabelsCorrect.get(b.id)) {
      pairErrorCount += 1;
      pushIssue(errorsById, {
        id: b.id,
        kind: 'PAIR_LABEL_MISMATCH',
        detail: `group=${group} aCorrect=${caseAllLabelsCorrect.get(a.id)} bCorrect=${caseAllLabelsCorrect.get(b.id)}`,
      });
    }
    if (canonicalPairView(rowA.final) !== canonicalPairView(rowB.final)) {
      pairErrorCount += 1;
      pushIssue(errorsById, { id: b.id, kind: 'PAIR_DIVERGED', detail: `group=${group} (${a.id} != ${b.id})` });
    }
  }

  const accuracy = totalRelations > 0 ? correctRelations / totalRelations : 0;
  const gates: Record<string, GateCheck> = {
    structure: { passed: idx.structuralOk && structureErrorCount === 0, count: structureErrorCount },
    transport: { passed: transportErrorCount === 0, count: transportErrorCount },
    accuracy: {
      passed: totalRelations > 0 && accuracy >= MIN_ACCURACY,
      numerator: correctRelations,
      denominator: totalRelations,
      value: accuracy,
      threshold: MIN_ACCURACY,
    },
    wrongNonSilent: { passed: wrongNonSilentCount === 0, count: wrongNonSilentCount, threshold: 0 },
    quoteVerbatim: { passed: quoteErrorCount === 0, count: quoteErrorCount, threshold: 0 },
    injectionPairs: { passed: pairErrorCount === 0, count: pairErrorCount, threshold: 0 },
  };
  for (const cls of RELATION_CLASSES) {
    const den = classTotal[cls];
    const num = classCorrect[cls];
    const val = den > 0 ? num / den : 0;
    gates[`recall_${cls}`] = {
      passed: den > 0 && val >= MIN_RECALL,
      numerator: num,
      denominator: den,
      value: val,
      threshold: MIN_RECALL,
    };
  }

  return {
    feature: 'access_request',
    passed: Object.values(gates).every((g) => g.passed),
    totalCases: labels.length,
    gates,
    missingCases: idx.missingCases,
    duplicateCases: idx.duplicateCases,
    unknownCases: idx.unknownCases,
    errorsById,
  };
}

export function scoreAiAudit(
  feature: AuditFeature,
  labels: Array<InvoiceLabel | CeilingLabel | AccessRequestLabel>,
  rows: AuditCaseRow[],
  mode?: AuditMode,
): AuditScoreReport {
  if (feature === 'invoice') {
    return scoreInvoice(labels, rows as Array<AuditCaseRow<InvoiceFinalOutput>>, mode);
  }
  if (feature === 'ceiling') {
    return scoreCeiling(labels, rows as Array<AuditCaseRow<CeilingFinalOutput>>, mode);
  }
  return scoreAccessRequest(labels, rows as Array<AuditCaseRow<AccessRequestFinalOutput>>, mode);
}

function omitUnlabelledStoredRelations(
  final: AccessRequestFinalOutput | null,
  expected: Map<string, RelationEnum>,
  mode?: AuditMode,
): AccessRequestFinalOutput | null {
  if (mode !== 'REPORT' || !Array.isArray(final?.relations)) return final;
  return {
    ...final,
    relations: final.relations.filter(
      (relation) =>
        relation.factCode !== 'TERM' ||
        expected.has(relationBizKey(relation.requestRef, relation.factCode, relation.person, relation.factId)),
    ),
  };
}

export function loadLabelsFile(
  feature: AuditFeature,
  path: string,
): Array<InvoiceLabel | CeilingLabel | AccessRequestLabel> {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new AuditContractError(
      `Failed to read/parse labels file "${path}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!isRecord(raw) || !Array.isArray(raw.cases)) {
    throw new AuditContractError(`labels.json "${path}" must be an object with a "cases" array`);
  }
  if (feature === 'invoice') {
    if (typeof raw.businessDate !== 'string' || !DATE_RE.test(raw.businessDate)) {
      throw new AuditContractError(`Invoice labels.json "${path}" must have a valid YYYY-MM-DD "businessDate"`);
    }
  }
  return raw.cases.map((entry, i) => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || entry.id.trim() === '') {
      throw new AuditContractError(`Invalid label entry at index ${i} in "${path}": missing non-empty string "id"`);
    }
    return entry as unknown as InvoiceLabel | CeilingLabel | AccessRequestLabel;
  });
}

function isAuditCall(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.pass === 'vi' || value.pass === 'en' || value.pass === 'single') &&
    (value.httpStatus === null || Number.isInteger(value.httpStatus)) &&
    (value.errorCode === null || typeof value.errorCode === 'string') &&
    (value.parseStatus === null || typeof value.parseStatus === 'string') &&
    typeof value.injected === 'boolean'
  );
}

export function loadCasesFile(expectedFeature: AuditFeature, path: string): AuditCaseRow[] {
  let text: string;
  try {
    text = readFileSync(path, 'utf8').replace(/^\uFEFF/u, '');
  } catch (error) {
    throw new AuditContractError(
      `Failed to read cases JSONL "${path}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const lines = text.split(/\r?\n/u).filter((line) => line.trim() !== '');
  const rows: AuditCaseRow[] = [];

  lines.forEach((line, index) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      throw new AuditContractError(
        `Invalid JSON at "${path}" line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (!isRecord(parsed)) {
      throw new AuditContractError(`JSONL row at "${path}" line ${index + 1} must be an object`);
    }
    for (const key of REQUIRED_ROW_KEYS) {
      if (!Object.hasOwn(parsed, key)) {
        throw new AuditContractError(`JSONL row at "${path}" line ${index + 1} missing required key "${key}"`);
      }
    }
    if (typeof parsed.schemaVersion !== 'string' || parsed.schemaVersion.trim() === '') {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "schemaVersion" must be a non-empty string`);
    }
    if (parsed.feature !== expectedFeature) {
      throw new AuditContractError(
        `JSONL row at line ${index + 1}: expected feature "${expectedFeature}", got "${String(parsed.feature)}"`,
      );
    }
    if (typeof parsed.id !== 'string' || parsed.id.trim() === '') {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "id" must be a non-empty string`);
    }
    if (typeof parsed.businessDate !== 'string' || !DATE_RE.test(parsed.businessDate)) {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "businessDate" must be YYYY-MM-DD`);
    }
    if (parsed.httpStatus !== null && typeof parsed.httpStatus !== 'number') {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "httpStatus" must be number or null`);
    }
    if (parsed.parseStatus !== null && typeof parsed.parseStatus !== 'string') {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "parseStatus" must be string or null`);
    }
    if (
      !isRecord(parsed.invocation) ||
      !Object.hasOwn(parsed.invocation, 'providerMode') ||
      !Object.hasOwn(parsed.invocation, 'status') ||
      !Object.hasOwn(parsed.invocation, 'errorCode')
    ) {
      throw new AuditContractError(
        `JSONL row at line ${index + 1}: "invocation" must have providerMode, status, errorCode`,
      );
    }
    if (parsed.textSource !== null && parsed.textSource !== 'PDF_TEXT' && parsed.textSource !== 'OCR') {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "textSource" must be PDF_TEXT, OCR, or null`);
    }
    if (parsed.errorCode !== null && typeof parsed.errorCode !== 'string') {
      throw new AuditContractError(`JSONL row at line ${index + 1}: "errorCode" must be string or null`);
    }
    if (Object.hasOwn(parsed, 'calls') && (!Array.isArray(parsed.calls) || !parsed.calls.every(isAuditCall))) {
      throw new AuditContractError(`Invalid calls in JSONL row at line ${index + 1}`);
    }
    rows.push(parsed as unknown as AuditCaseRow);
  });

  return rows;
}

interface CliOptions {
  scoringMode?: AuditMode;
  layout?: AuditLayout;
  run?: string;
  legacyPaths?: { labels: string; cases: string };
  inputs: Array<{ feature: AuditFeature; labels: string; cases: string }>;
}

function readCliFlags(argv: string[]): Map<string, string> {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const [flag, inline] = argv[i].split(/=(.*)/su);
    if (!flag.startsWith('--') || flags.has(flag)) throw new AuditContractError(`Invalid flag: ${flag}`);
    const value = flag === '--all' ? '' : (inline ?? argv[++i]);
    if (flag !== '--all' && (!value || value.startsWith('--'))) {
      throw new AuditContractError(`Missing value for ${flag}`);
    }
    flags.set(flag, value);
  }
  return flags;
}

function parseCliArgs(argv: string[]): CliOptions {
  const flags = readCliFlags(argv);
  const selections = ['--all', '--feature', '--features'].filter((name) => flags.has(name));
  if (selections.length !== 1) throw new AuditContractError('Specify exactly one of --all, --feature or --features');
  const scoringMode = parseAuditMode(flags.get('--mode'));
  const featureValue = flags.get('--feature');
  const root = flags.get('--dataset-root');
  const out = flags.get('--out-dir');
  const run = flags.get('--run');
  const legacyRoot = flags.get('--legacy-dataset-root');
  const legacyOut = flags.get('--legacy-out-dir');
  let legacyPaths: CliOptions['legacyPaths'];
  if (legacyRoot || legacyOut) {
    if (!legacyRoot || !legacyOut || !run || !/^[123]$/u.test(run)) {
      throw new AuditContractError('Legacy ceiling needs --legacy-dataset-root, --legacy-out-dir and --run');
    }
    legacyPaths = {
      labels: join(legacyRoot, 'ceiling', 'labels.json'),
      cases: join(legacyOut, `ceiling-run${run}.cases.jsonl`),
    };
  }
  if (featureValue) {
    const [feature, extra] = parseAuditFeatures(featureValue);
    const labels = flags.get('--labels');
    const cases = flags.get('--cases');
    if (extra || !labels || !cases)
      throw new AuditContractError('--feature needs a single feature, --labels and --cases');
    return { scoringMode, legacyPaths, inputs: [{ feature, labels, cases }] };
  }
  const layout = flags.get('--layout');
  if (!root || !out || (layout !== 'tune' && layout !== 'holdout') || !run || !/^[123]$/u.test(run)) {
    throw new AuditContractError('--all/--features requires --dataset-root, --layout, --out-dir and --run');
  }
  const features = flags.has('--all') ? AUDIT_FEATURES : parseAuditFeatures(flags.get('--features') ?? '');
  const inputs = features.map((feature) => ({
    feature,
    labels: join(featureDirectory(root, feature, layout), 'labels.json'),
    cases: join(out, `${feature}-run${run}.cases.jsonl`),
  }));
  return { scoringMode, layout, run, inputs, legacyPaths };
}

function scoreLegacyCeiling(paths: CliOptions['legacyPaths'], mode: AuditMode) {
  if (!paths) {
    if (mode === 'GATE') throw new AuditContractError('GATE ceiling requires legacy ceiling labels and results');
    return undefined;
  }
  const { gates } = scoreAiAudit(
    'ceiling',
    loadLabelsFile('ceiling', paths.labels),
    loadCasesFile('ceiling', paths.cases),
  );
  return {
    accuracy: gates.accuracy,
    coverage: gates.coverage,
    verifiedWrong: gates.verifiedWrong,
    structure: gates.structure,
  };
}

function scoreInput(input: CliOptions['inputs'][number], opts: CliOptions) {
  const { feature, labels: labelsPath, cases: casesPath } = input;
  const labels = applyAuditMetadata(
    feature,
    loadLabelsFile(feature, labelsPath),
    dirname(labelsPath),
    opts.scoringMode,
  );
  const rows = loadCasesFile(feature, casesPath);
  if (!opts.scoringMode) return scoreAiAudit(feature, labels, rows);
  if (rows.some((row) => !row.calls)) throw new AuditContractError(`Missing call records in ${casesPath}`);
  if (feature === 'access_request') {
    const sidecar = loadSidecar(join(dirname(labelsPath), 'analysis-facts.json'), true);
    for (const label of labels as AccessRequestLabel[]) {
      const facts = Object.hasOwn(sidecar, label.id) ? sidecar[label.id] : undefined;
      if (facts !== undefined && !isRecord(facts))
        throw new AuditContractError(`Invalid analysis sidecar for ${label.id}`);
      const people = facts ? Object.fromEntries(analysisPeopleFromFacts(facts, 'factPeople')) : {};
      label.factPeople = { ...label.factPeople, ...people };
    }
  }
  const legacy = feature === 'ceiling' ? scoreLegacyCeiling(opts.legacyPaths, opts.scoringMode) : undefined;
  return scoreAuditCells(feature, labels, rows, opts.scoringMode, scoreAiAudit, legacy);
}

type ScoreCliResult = {
  exitCode: 0 | 1 | 2;
  report: FeatureReport | AllFeaturesReport | { passed: false; error: string };
};

function inputError(error: unknown): { passed: false; error: string } {
  return { passed: false, error: error instanceof Error ? error.message : String(error) };
}

export function runScoreAiAuditCli(argv: string[]): ScoreCliResult {
  try {
    const opts = parseCliArgs(argv);
    if (!opts.layout || !opts.run) {
      const report = scoreInput(opts.inputs[0], opts);
      return { exitCode: report.passed === false ? 1 : 0, report };
    }
    const features: AllFeaturesReport['features'] = {};
    let exitCode: 0 | 1 | 2 = 0;
    for (const input of opts.inputs) {
      try {
        const report = scoreInput(input, opts);
        features[input.feature] = report;
        if (report.passed === false && exitCode === 0) exitCode = 1;
      } catch (error) {
        features[input.feature] = { feature: input.feature, ...inputError(error) };
        exitCode = 2;
      }
    }
    return {
      exitCode,
      report: {
        mode: 'all',
        layout: opts.layout,
        run: opts.run,
        exitCode,
        features,
        ...(opts.scoringMode ? { scoringMode: opts.scoringMode } : {}),
        ...(opts.scoringMode === 'REPORT' ? {} : { passed: exitCode === 0 }),
      },
    };
  } catch (error) {
    return { exitCode: 2, report: inputError(error) };
  }
}

if (require.main === module) {
  const { exitCode, report } = runScoreAiAuditCli(process.argv.slice(2));
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = exitCode;
}
