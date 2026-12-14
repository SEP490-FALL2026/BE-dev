import ExcelJS from 'exceljs';
import { SpreadsheetUnreadableError } from './spreadsheet.errors';
import { assertZipUncompressedSize } from './zip-guard';

export async function openWorkbook(bytes: Uint8Array, maxUncompressedBytes: number): Promise<ExcelJS.Workbook> {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    throw new SpreadsheetUnreadableError('INVALID_XLSX');
  }
  assertZipUncompressedSize(bytes, maxUncompressedBytes);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(Uint8Array.from(bytes).buffer);
  } catch {
    throw new SpreadsheetUnreadableError('INVALID_XLSX');
  }
  return workbook;
}
