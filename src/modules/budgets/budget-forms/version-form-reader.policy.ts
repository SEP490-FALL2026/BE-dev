import type ExcelJS from 'exceljs';
import { cellText, integerCell, normalizeLabel } from '../../../infrastructure/spreadsheet/cells';
import { BUDGET_VERSION_FORM_TEMPLATE as layout } from './version-form-template.policy';
import {
  VERSION_FORM_LINES_MAX,
  type VersionFormField,
  type VersionFormRead,
  type VersionFormRow,
} from './version-form.types';

type FileProblem = 'FILE_UNREADABLE' | 'NOT_A_FORM' | 'MISSING_COLUMN' | 'NO_TOTAL_ROW' | 'TOO_MANY_LINES';

export function unreadableVersionForm(
  kind: FileProblem,
  row: number | null = null,
  column: string | null = null,
): VersionFormRead {
  return { kind: 'UNREADABLE', problem: { kind, row, column, expected: null, actual: null } };
}

function fieldsOf(sheet: ExcelJS.Worksheet): VersionFormField[] {
  const positions = new Map<string, number>();
  for (let row = 3; row <= 6; row++) positions.set(normalizeLabel(cellText(sheet.getCell(row, 1).value)), row);
  return layout.fields.map((label, index) => {
    const row = positions.get(normalizeLabel(label));
    return row === undefined
      ? { row: index + 3, label, value: null, present: false }
      : { row, label, value: cellText(sheet.getCell(row, 2).value).trim() || null, present: true };
  });
}

function headerOf(sheet: ExcelJS.Worksheet): { row: number; values: string[] } | null {
  const labels = layout.columns.map(normalizeLabel);
  for (let row = 1; row <= Math.min(sheet.rowCount, 20); row++) {
    const values = layout.columns.map((_, index) => normalizeLabel(cellText(sheet.getCell(row, index + 1).value)));
    if (labels.filter((label) => values.includes(label)).length >= 2) return { row, values };
  }
  return null;
}

function rowOf(sheet: ExcelJS.Worksheet, row: number): VersionFormRow | null {
  const text = (column: number) => cellText(sheet.getCell(row, column).value).trim();
  const lineCode = text(1);
  const software = text(3);
  const plan = text(4);
  const final = sheet.getCell(row, 9).value;
  const reason = text(10);
  const finalEmpty = final == null || (typeof final === 'string' && final.trim() === '');
  if (finalEmpty && !(lineCode || software || plan || reason)) return null;
  return { row, lineCode, software, plan, final, reason };
}

function readRows(sheet: ExcelJS.Worksheet, headerRow: number, fields: VersionFormField[]): VersionFormRead {
  const [baseLabel, reserveLabel] = layout.totals.map(normalizeLabel);
  const rows: VersionFormRow[] = [];
  for (let row = headerRow + 1; row <= Math.min(sheet.rowCount, headerRow + 207); row++) {
    if (normalizeLabel(cellText(sheet.getCell(row, 3).value)) === baseLabel) {
      const reserveRow = row + 1;
      if (normalizeLabel(cellText(sheet.getCell(reserveRow, 3).value)) !== reserveLabel) {
        return unreadableVersionForm('NO_TOTAL_ROW', reserveRow);
      }
      return { kind: 'READ', fields, rows, reserveRow, reserve: sheet.getCell(reserveRow, 9).value, poolReserve: null };
    }
    const line = rowOf(sheet, row);
    if (line) rows.push(line);
    if (rows.length > VERSION_FORM_LINES_MAX) return unreadableVersionForm('TOO_MANY_LINES');
  }
  return unreadableVersionForm('NO_TOTAL_ROW');
}

export function readVersionForm(workbook: ExcelJS.Workbook, costCenterCode: string): VersionFormRead {
  const sheets = workbook.worksheets.filter((sheet) => sheet.name.startsWith(layout.sheetPrefix));
  const sheet =
    sheets.length === 1 ? sheets[0] : sheets.find((candidate) => fieldsOf(candidate)[1].value === costCenterCode);
  if (!sheet) return unreadableVersionForm('NOT_A_FORM');
  const header = headerOf(sheet);
  if (!header) return unreadableVersionForm('NOT_A_FORM');
  const missing = layout.columns.find((label, index) => header.values[index] !== normalizeLabel(label));
  if (missing) return unreadableVersionForm('MISSING_COLUMN', header.row, missing);
  const read = readRows(sheet, header.row, fieldsOf(sheet));
  if (read.kind === 'UNREADABLE') return read;

  const poolReserve = integerCell(workbook.getWorksheet('Kho')?.getCell('B3').value);
  return { ...read, poolReserve: poolReserve === null || poolReserve < 0n ? null : poolReserve };
}
