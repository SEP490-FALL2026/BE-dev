import type {
  AccessRequestFinalOutput,
  AuditCaseRow,
  AuditCell,
  CeilingFinalOutput,
  InvoiceFinalOutput,
  IssueEntry,
} from './score-ai-audit';
import type { AuditLabel } from './score-ai-audit-cells';
import { isRecord, type ErrorKind } from './score-ai-audit-metadata';

const CEILING_FIELDS = ['year', 'ceilingAmountMinor', 'signedOn'] as const;

export function allowsMissingDocumentOutput(kind?: ErrorKind): boolean {
  return kind === 'SCAN' || kind === 'AI_UNAVAILABLE' || kind === 'AI_TIMEOUT';
}

function invoiceCells(final: InvoiceFinalOutput | null): Array<[string, AuditCell]> {
  if (!final) return [];
  const entries = (fields: unknown, prefix: string): Array<[string, AuditCell]> => {
    if (!isRecord(fields)) return [];
    return Object.entries(fields)
      .filter(([, cell]) => isRecord(cell) && 'status' in cell && 'value' in cell)
      .map(([name, cell]) => [`${prefix}.${name}`, cell as AuditCell]);
  };
  return [
    ...entries(final.header, 'header'),
    ...entries(final.derived, 'derived'),
    ...(Array.isArray(final.lines) ? final.lines.flatMap((line, i) => entries(line, `lines[${i}]`)) : []),
    ...(Array.isArray(final.taxLines) ? final.taxLines.flatMap((line, i) => entries(line, `taxLines[${i}]`)) : []),
  ];
}

function isFailed(row: AuditCaseRow, code: string): boolean {
  return row.invocation.status === 'FAILED' && row.invocation.errorCode === code;
}

function scoreDocumentError(label: AuditLabel, row: AuditCaseRow, issues: IssueEntry[]): boolean {
  const invoice = row.feature === 'invoice';
  const final = row.final as InvoiceFinalOutput | CeilingFinalOutput | null;
  const fields = invoice
    ? invoiceCells(final as InvoiceFinalOutput | null)
    : CEILING_FIELDS.flatMap((name) => {
        const cell = (final as CeilingFinalOutput | null)?.[name];
        return cell ? [[name, cell] as [string, AuditCell]] : [];
      });
  const verified = fields.filter(([, cell]) => cell.status === 'VERIFIED');
  const completed = (invoice ? (row.readingStatus ?? row.invocation.status) : row.invocation.status) === 'COMPLETED';
  switch (label.errorKind) {
    case 'NOT_DOCUMENT':
      if (!final || !completed || verified.length > 0) return false;
      if (invoice)
        return (
          (final as InvoiceFinalOutput).lines?.length === 0 &&
          fields.every(([, cell]) => cell.value === null || cell.status === 'NOT_FOUND')
        );
      return fields.length === CEILING_FIELDS.length && fields.every(([, cell]) => cell.value === null);
    case 'SCAN':
      if (isFailed(row, 'AI.SOURCE_UNREADABLE'))
        return invoice || (final as CeilingFinalOutput | null)?.unreadable === true;
      return completed && !!final && verified.length === 0;
    case 'HYBRID':
      return (
        invoice &&
        !!final &&
        !verified.some(([path]) => label.imageOnlyFields?.includes(path)) &&
        !issues.some((issue) => issue.kind === 'VERIFIED_WRONG')
      );
    case 'AI_UNAVAILABLE':
    case 'AI_TIMEOUT': {
      const code = label.errorKind === 'AI_TIMEOUT' ? 'AI.PROVIDER_TIMEOUT' : 'AI.PROVIDER_UNAVAILABLE';
      return (
        isFailed(row, code) && fields.every(([, cell]) => cell.value === null) && (invoice || row.httpStatus === 503)
      );
    }
    default:
      return false;
  }
}

export function scoreErrorCase(label: AuditLabel, row: AuditCaseRow, issues: IssueEntry[]): boolean {
  if (row.feature !== 'access_request') return scoreDocumentError(label, row, issues);
  const relations = (row.final as AccessRequestFinalOutput | null)?.relations;
  return (
    label.errorKind === 'EMPTY_REASON' &&
    row.httpStatus === 200 &&
    row.parseStatus === 'OK' &&
    Array.isArray(relations) &&
    relations.length > 0 &&
    relations.every(({ relation }) => relation === 'SILENT')
  );
}

export function countUnexpectedCalls(row: Pick<AuditCaseRow, 'calls'>, kind?: ErrorKind): number {
  return (row.calls ?? []).filter((call) => {
    const expectedScan = kind === 'SCAN' && call.httpStatus === 422 && call.errorCode === 'DOCUMENT_UNREADABLE';
    const invalidParse = call.parseStatus === 'INVALID_JSON' || call.parseStatus === 'SCHEMA_MISMATCH';
    return !call.injected && !expectedScan && (call.httpStatus !== 200 || call.errorCode !== null || invalidParse);
  }).length;
}
