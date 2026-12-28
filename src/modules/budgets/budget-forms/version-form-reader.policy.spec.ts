import ExcelJS from 'exceljs';
import { readVersionForm } from './version-form-reader.policy';
import { BUDGET_VERSION_FORM_TEMPLATE as layout } from './version-form-template.policy';

function workbookWithLines(count = 1) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('BM-12 ENG');
  sheet.getRow(4).values = ['Cost Center:', 'ENG'];
  sheet.getRow(8).values = [...layout.columns];
  for (let row = 9; row < 9 + count; row++) {
    sheet.getCell(row, 3).value = 'Figma';
    sheet.getCell(row, 9).value = 0;
  }
  sheet.getCell(9 + count, 3).value = 'Số cơ sở';
  sheet.getCell(10 + count, 3).value = 'Dự phòng';
  return { workbook, sheet };
}

describe('readVersionForm (BM-12)', () => {
  it('C-14 refuses a workbook without a BM-12 worksheet', () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Kho');
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({ kind: 'UNREADABLE', problem: { kind: 'NOT_A_FORM' } });
  });

  it('C-14 names the missing final amount column', () => {
    const { workbook, sheet } = workbookWithLines();
    sheet.getCell('I8').value = null;
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({
      kind: 'UNREADABLE',
      problem: { kind: 'MISSING_COLUMN', column: 'Số chốt (VND)' },
    });
  });

  it('C-R1 reports the expected header when the system and final amount columns are swapped', () => {
    const { workbook, sheet } = workbookWithLines();
    sheet.getCell('H8').value = layout.columns[8];
    sheet.getCell('I8').value = layout.columns[7];
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({
      kind: 'UNREADABLE',
      problem: { kind: 'MISSING_COLUMN', row: 8, column: 'Số hệ thống (VND)' },
    });
  });

  it('C-X1 reports the missing line code header when it is moved outside A:J', () => {
    const { workbook, sheet } = workbookWithLines();
    sheet.getCell('K8').value = sheet.getCell('A8').value;
    sheet.getCell('A8').value = null;
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({
      kind: 'UNREADABLE',
      problem: { kind: 'MISSING_COLUMN', row: 8, column: 'Mã dòng' },
    });
  });

  it('C-14 refuses a sheet without the base row', () => {
    const { workbook, sheet } = workbookWithLines();
    sheet.getCell('C10').value = 'Total';
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({ kind: 'UNREADABLE', problem: { kind: 'NO_TOTAL_ROW' } });
  });

  it('C-14 refuses a sheet with 201 lines', () => {
    const { workbook } = workbookWithLines(201);
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({ kind: 'UNREADABLE', problem: { kind: 'TOO_MANY_LINES' } });
  });

  it('ignores blank data rows and requires the reserve immediately after the base', () => {
    const { workbook, sheet } = workbookWithLines(2);
    sheet.getRow(9).values = [];
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({ kind: 'READ', rows: [{ row: 10 }] });
    sheet.getCell('C12').value = null;
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({ kind: 'UNREADABLE', problem: { kind: 'NO_TOTAL_ROW' } });
  });

  it.each([
    [20, 'READ'],
    [21, 'UNREADABLE'],
  ])('looks for the BM-12 header through row 20 (row %i)', (headerRow, kind) => {
    const { workbook, sheet } = workbookWithLines();
    sheet.spliceRows(8, 0, ...Array.from({ length: headerRow - 8 }, () => []));
    expect(readVersionForm(workbook, 'ENG')).toMatchObject(
      kind === 'READ' ? { kind } : { kind, problem: { kind: 'NOT_A_FORM' } },
    );
  });

  it.each([
    [1, 'NOT_A_FORM'],
    [2, 'MISSING_COLUMN'],
  ])('requires at least two recognized labels to locate a partial BM-12 header (%i)', (labels, kind) => {
    const { workbook, sheet } = workbookWithLines();
    sheet.getRow(8).values = layout.columns.slice(0, labels);
    expect(readVersionForm(workbook, 'ENG')).toMatchObject({ kind: 'UNREADABLE', problem: { kind } });
  });
});
