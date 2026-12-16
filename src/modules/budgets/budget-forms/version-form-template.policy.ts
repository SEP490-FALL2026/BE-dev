import type ExcelJS from 'exceljs';
import type { CarriedOverRow } from '../public/budgets.extension-points';
import { BudgetVersionFormTooManyLinesError } from './budget-forms.errors';
import { VERSION_FORM_LINES_MAX, type CarriedFormRow, type VersionFormTemplateInput } from './version-form.types';

export const BUDGET_VERSION_FORM_TEMPLATE = {
  title: 'BM-12 — Bảng chốt ngân sách năm của phòng',
  sheetPrefix: 'BM-12',
  fields: ['Năm ngân sách:', 'Cost Center:', 'Phòng ban:', 'Phiên bản:'],
  columns: [
    'Mã dòng',
    'Nguồn',
    'Phần mềm',
    'Gói',
    'Số seat',
    'Đơn giá / seat / tháng (VND, chưa thuế)',
    'Số tháng',
    'Số hệ thống (VND)',
    'Số chốt (VND)',
    'Lý do điều chỉnh',
  ],
  totals: ['Số cơ sở', 'Dự phòng', 'Tổng ngân sách'],
  headerRow: 8,
} as const;

export function versionFormSheetName(code: string, used = new Set<string>()): string {
  const base = `${BUDGET_VERSION_FORM_TEMPLATE.sheetPrefix} ${code}`;
  let name = base.slice(0, 31);
  for (let index = 2; used.has(name.toLowerCase()); index++) {
    const suffix = `~${index}`;
    name = base.slice(0, 31 - suffix.length) + suffix;
  }
  used.add(name.toLowerCase());
  return name;
}

export function carriedFormRows(rows: readonly CarriedOverRow[], costCenterId: string): CarriedFormRow[] {
  return rows
    .filter((row) => row.costCenterId === costCenterId && row.amountMinor > 0n)
    .map((row) => ({
      lineCode: `${row.group === 'APPROVED' ? 'CS' : 'CP'}-${row.requestId}`,
      group: row.group,
      software: row.applicationName,
      plan: row.planName,
      amountMinor: row.amountMinor,
    }));
}

export async function addVersionFormSheet(
  workbook: ExcelJS.Workbook,
  input: VersionFormTemplateInput,
  sheetName = versionFormSheetName(input.costCenterCode),
): Promise<ExcelJS.Worksheet> {
  const layout = BUDGET_VERSION_FORM_TEMPLATE;
  if (input.carriedRows.length + input.proposalLines.length > VERSION_FORM_LINES_MAX) {
    throw new BudgetVersionFormTooManyLinesError();
  }
  const carried = [...input.carriedRows].sort(
    (left, right) => left.group.localeCompare(right.group) || left.software.localeCompare(right.software, 'vi'),
  );
  const proposals = [...input.proposalLines].sort((left, right) => left.row - right.row);
  const sheet = workbook.addWorksheet(sheetName);
  const widths = [43, 19, 27, 24, 11, 42, 11, 22, 22, 32];
  sheet.columns = widths.map((width, index) => ({ width, style: { protection: { locked: index === 0 } } }));
  sheet.getCell('A1').value = layout.title;
  sheet.getCell('A1').font = { bold: true, size: 14 };
  const values = [input.year, input.costCenterCode, input.departmentName, input.versionId];
  layout.fields.forEach((label, index) => {
    sheet.getRow(index + 3).values = [label, values[index]];
  });
  sheet.getRow(layout.headerRow).values = [...layout.columns];
  sheet.getRow(layout.headerRow).font = { bold: true };
  for (const row of carried) {
    const amount = Number(row.amountMinor);
    const source = row.group === 'APPROVED' ? 'Chạy sang' : 'Chờ duyệt chi';
    sheet.addRow([row.lineCode, source, row.software, row.plan, null, null, null, amount, amount]);
  }
  for (const line of proposals) {
    const amount = Number(line.amountMinor);
    sheet.addRow([
      `BM10-${line.row}`,
      'Đề nghị',
      line.software,
      line.plan,
      line.seats,
      Number(line.monthlyPriceMinor),
      line.months,
      amount,
      amount,
    ]);
  }
  const base =
    carried.reduce((sum, row) => sum + row.amountMinor, 0n) +
    proposals.reduce((sum, line) => sum + BigInt(line.amountMinor), 0n);
  const baseRow = sheet.rowCount + 1;
  const firstAmountRow = Math.min(layout.headerRow + 1, baseRow - 1);
  const totals: ExcelJS.CellValue[] = [
    { formula: `SUM(I${firstAmountRow}:I${baseRow - 1})`, result: Number(base) },
    Number(input.reserveMinor),
    { formula: `I${baseRow}+I${baseRow + 1}`, result: Number(base + input.reserveMinor) },
  ];
  layout.totals.forEach((label, index) => {
    sheet.getCell(baseRow + index, 3).value = label;
    sheet.getCell(baseRow + index, 9).value = totals[index];
  });
  await sheet.protect('', { insertRows: true, deleteRows: true });
  return sheet;
}
