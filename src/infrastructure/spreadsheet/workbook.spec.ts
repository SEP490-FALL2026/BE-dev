import ExcelJS from 'exceljs';
import { openWorkbook } from './workbook';

describe('openWorkbook', () => {
  it('reads only the supplied view of a workbook', async () => {
    const source = new ExcelJS.Workbook();
    source.addWorksheet('Example').getCell('A1').value = 'Reference';
    const bytes = Buffer.from(await source.xlsx.writeBuffer());
    const padded = Buffer.concat([Buffer.alloc(7), bytes, Buffer.alloc(9)]);
    const workbook = await openWorkbook(padded.subarray(7, 7 + bytes.length), 1024 * 1024);
    expect(workbook.getWorksheet('Example')?.getCell('A1').value).toBe('Reference');
  });

  it('reports an invalid workbook for bytes without a ZIP signature', async () => {
    await expect(openWorkbook(Buffer.from('not a workbook'), 1024)).rejects.toMatchObject({
      name: 'SpreadsheetUnreadableError',
      reason: 'INVALID_XLSX',
    });
  });

  it('rejects a workbook above the requested uncompressed size', async () => {
    const source = new ExcelJS.Workbook();
    source.addWorksheet('Example').getCell('A1').value = 'Reference';
    const bytes = Buffer.from(await source.xlsx.writeBuffer());
    await expect(openWorkbook(bytes, 100)).rejects.toMatchObject({
      name: 'SpreadsheetUnreadableError',
      reason: 'UNCOMPRESSED_SIZE_EXCEEDED',
    });
  });
});
