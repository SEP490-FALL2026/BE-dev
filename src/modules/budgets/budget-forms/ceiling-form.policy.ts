import ExcelJS from 'exceljs';
import { cellText, integerCell, normalizeLabel } from '../../../infrastructure/spreadsheet/cells';

const LABELS = ['Năm ngân sách:', 'Trần ngân sách phần mềm năm (VND):', 'Dự phòng kho dùng chung (VND):'] as const;

export async function ceilingFormWorkbook(year: number): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('BM-13');
  sheet.getColumn(1).width = 44;
  sheet.getColumn(2).width = 20;
  sheet.getCell('A1').value = 'BM-13';
  LABELS.forEach((label, index) => {
    sheet.getCell(index + 3, 1).value = label;
  });
  sheet.getCell('B3').value = year;
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export function readCeilingForm(workbook: ExcelJS.Workbook) {
  const sheet = workbook.getWorksheet('BM-13');
  if (
    !sheet ||
    LABELS.some((label, index) => normalizeLabel(cellText(sheet.getCell(index + 3, 1).value)) !== normalizeLabel(label))
  ) {
    return null;
  }

  const [year, ceiling, reserve] = [3, 4, 5].map((row) => integerCell(sheet.getCell(row, 2).value));
  if (year === null || year < 0n || year > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  if (ceiling === null || ceiling < 0n || reserve === null || reserve < 0n) return null;
  return { year: Number(year), ceilingMinor: ceiling.toString(), reserveMinor: reserve.toString() };
}
