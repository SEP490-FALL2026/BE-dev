import type ExcelJS from 'exceljs';
import { SpreadsheetUnreadableError } from '../../../../infrastructure/spreadsheet/spreadsheet.errors';
import { openWorkbook } from '../../../../infrastructure/spreadsheet/workbook';
import { MAX_UNCOMPRESSED_ZIP_BYTES } from '../../../../infrastructure/spreadsheet/zip-guard';
import { EMPLOYEE_COLUMNS } from '../employee-import-row.types';
import { ImportFileInvalidError, ImportFileUnreadableError } from '../employee-import.errors';
import { employeeTableToRows, MAX_DATA_ROWS, readEmployeeFile } from './employee-import-file.policy';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if ('formula' in value || 'sharedFormula' in value) return cellText(value.result ?? null);
  // A hyperlink's text may itself be rich text: read it like any other value, never hand an object on.
  if ('text' in value) return cellText(value.text);
  if ('richText' in value) return value.richText.map((part) => part.text).join('');
  return '';
}

export async function readUploadedEmployeeFile(file: { fileName: string; mimeType?: string; bytes: Buffer }) {
  const extension = file.fileName.toLowerCase();
  if (extension.endsWith('.xls')) throw new ImportFileInvalidError('FILE_FORMAT_UNSUPPORTED');
  const xlsx = extension.endsWith('.xlsx') || file.mimeType === XLSX_MIME;
  if (!xlsx) {
    if (!extension.endsWith('.csv')) throw new ImportFileInvalidError('FILE_FORMAT_UNSUPPORTED');
    return readEmployeeFile(file.bytes);
  }
  let workbook: ExcelJS.Workbook;
  try {
    workbook = await openWorkbook(file.bytes, MAX_UNCOMPRESSED_ZIP_BYTES);
  } catch (error) {
    if (error instanceof SpreadsheetUnreadableError) throw new ImportFileUnreadableError(error.reason, undefined);
    throw error;
  }
  return readSheet(workbook.worksheets[0]);
}

function readSheet(sheet: ExcelJS.Worksheet | undefined) {
  if (!sheet || sheet.rowCount === 0) throw new ImportFileInvalidError('FILE_EMPTY');
  let lastNonEmpty = 0;
  sheet.eachRow((row, index) => {
    if (row.hasValues) lastNonEmpty = index;
  });
  if (!lastNonEmpty) throw new ImportFileInvalidError('FILE_EMPTY');
  if (lastNonEmpty > MAX_DATA_ROWS + 1)
    throw new ImportFileInvalidError('FILE_TOO_MANY_ROWS', { maxRows: MAX_DATA_ROWS });
  const rows = [];
  for (let index = 1; index <= lastNonEmpty; index++) {
    const row = sheet.getRow(index);
    const cells: string[] = [];
    for (let col = 1; col <= Math.max(row.cellCount, EMPLOYEE_COLUMNS.length); col++)
      cells.push(cellText(row.getCell(col).value));
    rows.push({ line: index, cells });
  }
  // Blank rows are skipped, as the CSV reader skips them; the header goes through the same column mapping as CSV
  // (aliases, optional work_email, department_code and job_title).
  return employeeTableToRows(rows.filter((row, index) => index === 0 || row.cells.some((cell) => cell.trim() !== '')));
}
