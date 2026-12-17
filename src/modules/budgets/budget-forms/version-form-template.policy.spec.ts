import ExcelJS from 'exceljs';
import type { CarriedOverRow } from '../public/budgets.extension-points';
import { addVersionFormSheet, carriedFormRows, versionFormSheetName } from './version-form-template.policy';

describe('BM-12 template', () => {
  it('C-1 writes the header, four source rows and cached totals', async () => {
    const workbook = new ExcelJS.Workbook();
    const rows: CarriedOverRow[] = [
      { requestId: 'notion', group: 'PENDING_SPEND', applicationName: 'Notion', amountMinor: 3_000_000n },
      { requestId: 'slack', group: 'APPROVED', applicationName: 'Slack', amountMinor: 6_000_000n },
      { requestId: 'zero', group: 'APPROVED', applicationName: 'Zero', amountMinor: 0n },
    ].map((row) => ({
      ...row,
      costCenterId: 'eng',
      planName: null,
      departmentId: 'eng-dept',
      state: '',
    })) as CarriedOverRow[];
    const sheet = await addVersionFormSheet(workbook, {
      year: 2027,
      versionId: 'version',
      costCenterCode: 'ENG',
      departmentName: 'Engineering',
      reserveMinor: 5_000_000n,
      carriedRows: carriedFormRows(rows, 'eng'),
      proposalLines: [
        { row: 7, software: 'Jira', plan: 'Standard', amountMinor: '12000000' },
        { row: 6, software: 'Figma', plan: 'Pro', amountMinor: '36000000' },
      ].map((line) => ({ ...line, seats: 1, months: 12, monthlyPriceMinor: '1000000', reason: '' })),
    });

    expect(sheet.name).toBe('BM-12 ENG');
    expect(sheet.getCell('B5').value).toBe('Engineering');
    expect([9, 10, 11, 12].map((row) => sheet.getCell(row, 1).value)).toEqual([
      'CS-slack',
      'CP-notion',
      'BM10-6',
      'BM10-7',
    ]);
    expect(sheet.getCell('I13').value).toEqual({ formula: 'SUM(I9:I12)', result: 57_000_000 });
    expect(sheet.getCell('I14').value).toBe(5_000_000);
    expect(sheet.getCell('I15').value).toEqual({ formula: 'I13+I14', result: 62_000_000 });
  });

  it('C-R2 writes a worksheet without sheet protection', async () => {
    const workbook = new ExcelJS.Workbook();
    await addVersionFormSheet(workbook, {
      year: 2027,
      versionId: 'version',
      costCenterCode: 'ENG',
      departmentName: 'Engineering',
      reserveMinor: 0n,
      carriedRows: [],
      proposalLines: [],
    });
    const reopened = new ExcelJS.Workbook();
    await reopened.xlsx.load(await workbook.xlsx.writeBuffer());
    expect(reopened.getWorksheet('BM-12 ENG')?.model).toHaveProperty('sheetProtection', undefined);
  });

  it('limits a worksheet name to Excel’s 31 characters', () => {
    expect(versionFormSheetName('A'.repeat(30))).toBe(`BM-12 ${'A'.repeat(25)}`);
  });

  it('C-47 suffixes truncated collisions without regard to case', () => {
    const used = new Set<string>();
    const first = versionFormSheetName('ENGINEERING-PLATFORM-SERVICES1', used);
    const second = versionFormSheetName('engineering-platform-services2', used);
    expect(first).toHaveLength(31);
    expect(second).toHaveLength(31);
    expect(second.endsWith('~2')).toBe(true);
  });
});
