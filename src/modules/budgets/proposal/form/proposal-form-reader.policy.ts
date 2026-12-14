import type ExcelJS from 'exceljs';
import { BUDGET_PROPOSAL_TEMPLATE } from '../budget-proposal-template.policy';
import { PROPOSAL_FORM_LINES_MAX, type FormColumn, type FormRow, type ProposalFormRead } from './proposal-form.types';

const MAX_COLUMNS = 20;
const FORM_COLUMNS: readonly FormColumn[] = [
  'software',
  'plan',
  'seats',
  'monthly_price_vnd',
  'months',
  'amount_vnd',
  'reason',
];

const labels = new Map(BUDGET_PROPOSAL_TEMPLATE.columns.map(({ key, label }) => [key, label]));

export function labelOf(column: FormColumn): string {
  return labels.get(column)!;
}

export function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (typeof value !== 'object') return String(value);
  if (value instanceof Date) return value.toISOString();
  if ('richText' in value) return value.richText.map(({ text }) => text).join('');
  if ('formula' in value || 'sharedFormula' in value) return cellText(value.result);
  if ('error' in value) return value.error;
  return value.text;
}

function normalizeLabel(value: string): string {
  return value.trim().replace(/\s+/gu, ' ').toLowerCase();
}

function findHeader(sheet: ExcelJS.Worksheet): { row: number; values: string[] } | null {
  const firstLabel = normalizeLabel(labelOf('software'));
  for (let row = 1; row <= Math.min(sheet.rowCount, PROPOSAL_FORM_LINES_MAX); row++) {
    const values = Array.from({ length: MAX_COLUMNS }, (_, index) =>
      normalizeLabel(cellText(sheet.getCell(row, index + 1).value)),
    );
    if (values.includes(firstLabel)) return { row, values };
  }
  return null;
}

function scanRows(sheet: ExcelJS.Worksheet, headerRow: number, columns: Record<FormColumn, number>): ProposalFormRead {
  const rows: FormRow[] = [];
  for (let row = headerRow + 1; row <= Math.min(PROPOSAL_FORM_LINES_MAX, sheet.rowCount); row++) {
    const values = Object.fromEntries(FORM_COLUMNS.map((key) => [key, sheet.getCell(row, columns[key]).value])) as Omit<
      FormRow,
      'row'
    >;
    if (normalizeLabel(cellText(values.software)).startsWith('tổng cộng')) {
      return rows.some((line) => !isBlankRow(line))
        ? { kind: 'READ', rows, totalRow: row, total: values.amount_vnd }
        : { kind: 'UNREADABLE', problem: 'NO_LINES', column: null };
    }
    rows.push({ row, ...values });
  }
  return { kind: 'UNREADABLE', problem: 'NO_TOTAL_ROW', column: null };
}

export function isBlankRow(row: FormRow): boolean {
  return FORM_COLUMNS.every((column) => {
    const value = row[column];
    return (
      value == null ||
      (typeof value === 'string' && value.trim() === '') ||
      (typeof value === 'object' && 'richText' in value && cellText(value).trim() === '')
    );
  });
}

export function readWorkbookForm(workbook: ExcelJS.Workbook): ProposalFormRead {
  const sheet = workbook.worksheets.find((candidate) => normalizeLabel(candidate.name) === 'bm-10');
  const header = sheet && findHeader(sheet);
  if (!sheet || !header) return { kind: 'UNREADABLE', problem: 'NOT_A_FORM', column: null };

  const positions = FORM_COLUMNS.map((key) => [key, header.values.indexOf(normalizeLabel(labelOf(key))) + 1] as const);
  const missing = positions.find(([, position]) => position === 0);
  if (missing) return { kind: 'UNREADABLE', problem: 'MISSING_COLUMN', column: labelOf(missing[0]) };

  return scanRows(sheet, header.row, Object.fromEntries(positions) as Record<FormColumn, number>);
}
