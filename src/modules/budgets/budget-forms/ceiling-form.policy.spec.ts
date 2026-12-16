import ExcelJS from 'exceljs';
import { ceilingFormWorkbook, readCeilingForm } from './ceiling-form.policy';

describe('BM-13 workbook', () => {
  it('leaves the amounts empty and reads country-formatted whole dong amounts', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Uint8Array.from(await ceilingFormWorkbook(2027)).buffer);
    const sheet = workbook.getWorksheet('BM-13')!;
    expect(readCeilingForm(workbook)).toBeNull();
    sheet.getCell('B4').value = '1.000.000.000';
    sheet.getCell('B5').value = 60_000_000;
    expect(readCeilingForm(workbook)).toEqual({ year: 2027, ceilingMinor: '1000000000', reserveMinor: '60000000' });
  });

  it('refuses negative amounts and an incomplete header', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Uint8Array.from(await ceilingFormWorkbook(2027)).buffer);
    const sheet = workbook.getWorksheet('BM-13')!;
    sheet.getCell('B4').value = 1_000_000_000;
    sheet.getCell('B5').value = -1;
    expect(readCeilingForm(workbook)).toBeNull();
    sheet.getCell('B5').value = 0;
    sheet.getCell('A4').value = '';
    expect(readCeilingForm(workbook)).toBeNull();
  });
});
