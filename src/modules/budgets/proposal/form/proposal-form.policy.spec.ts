import ExcelJS from 'exceljs';
import { checkProposalForm, readProposalForm, readProposalFormBytes } from './proposal-form.policy';

const HEADERS = [
  'Phần mềm',
  'Gói',
  'Số seat',
  'Đơn giá / seat / tháng (VND, chưa thuế)',
  'Số tháng',
  'Thành tiền (VND, chưa thuế)',
  'Lý do cần',
];

function example() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('BM-10');
  sheet.addRow(['Đề nghị ngân sách']);
  sheet.addRow(HEADERS);
  sheet.addRow(['Figma', 'Professional', 6, 375000, 12, 27000000, 'Thiết kế']);
  sheet.addRow(['Jira', 'Standard', 20, 180000, 12, 43200000, 'Theo dõi công việc']);
  sheet.addRow(['Tổng cộng', null, null, null, null, 70200000]);
  const check = (requested: bigint | null = 70200000n) => checkProposalForm(readProposalForm(workbook), requested);
  return { sheet, check };
}

describe('BM-10 workbook', () => {
  it('VD-31 reads two rows and recalculates their amounts', () => {
    expect(example().check()).toEqual({
      lines: [
        {
          row: 3,
          software: 'Figma',
          plan: 'Professional',
          seats: 6,
          monthlyPriceMinor: '375000',
          months: 12,
          amountMinor: '27000000',
          reason: 'Thiết kế',
        },
        {
          row: 4,
          software: 'Jira',
          plan: 'Standard',
          seats: 20,
          monthlyPriceMinor: '180000',
          months: 12,
          amountMinor: '43200000',
          reason: 'Theo dõi công việc',
        },
      ],
      linesTotalMinor: '70200000',
      formTotalMinor: '70200000',
      problems: [],
      truncated: false,
    });
  });

  it('VD-32 reports the form total against the amount requested', () => {
    expect(example().check(70000000n).problems).toEqual([
      { kind: 'TOTAL_MISMATCH', row: null, column: null, expected: '70000000', actual: '70200000' },
    ]);
  });

  it('VD-33 reports all three mismatches in order', () => {
    const { sheet, check } = example();
    sheet.getCell('F3').value = 27500000;
    sheet.getCell('F5').value = 70700000;
    expect(check().problems).toEqual([
      { kind: 'TOTAL_MISMATCH', row: null, column: null, expected: '70200000', actual: '70700000' },
      { kind: 'LINE_MISMATCH', row: 3, column: HEADERS[5], expected: '27000000', actual: '27500000' },
      { kind: 'TOTAL_ROW_MISMATCH', row: 5, column: HEADERS[5], expected: '70200000', actual: '70700000' },
    ]);
  });

  it('VD-34 still checks a wrong total when the line sum equals the requested amount', () => {
    const { sheet, check } = example();
    sheet.getCell('F5').value = 70000000;
    expect(check().problems).toEqual([
      { kind: 'TOTAL_MISMATCH', row: null, column: null, expected: '70200000', actual: '70000000' },
      { kind: 'TOTAL_ROW_MISMATCH', row: 5, column: HEADERS[5], expected: '70200000', actual: '70000000' },
    ]);
    expect(check(null).problems.map(({ kind }) => kind)).toEqual(['TOTAL_ROW_MISMATCH']);
  });

  it('VD-35 reports a PDF as an unreadable form', async () => {
    const read = await readProposalFormBytes(Buffer.from('%PDF-1.7'));
    expect(checkProposalForm(read, null).problems).toEqual([
      { kind: 'FILE_UNREADABLE', row: null, column: null, expected: null, actual: null },
    ]);
  });

  it('VD-37 reports a missing column before inspecting invalid rows', () => {
    const { sheet, check } = example();
    sheet.getCell('C2').value = null;
    sheet.getCell('D3').value = 'bad';
    expect(check()).toEqual({
      problems: [{ kind: 'MISSING_COLUMN', row: null, column: 'Số seat', expected: null, actual: null }],
      lines: [],
      truncated: false,
      linesTotalMinor: '0',
      formTotalMinor: null,
    });
  });

  it.each(['375.000', '375,000', '375000'])('VD-38 parses the integer price %s', (value) => {
    const { sheet, check } = example();
    sheet.getCell('D3').value = value;
    expect(check().lines[0].monthlyPriceMinor).toBe('375000');
    expect(check().problems).toEqual([]);
  });

  it('VD-38b refuses a price using a decimal fraction', () => {
    const { sheet, check } = example();
    sheet.getCell('D4').value = '100.5';
    expect(check().problems).toContainEqual({
      kind: 'WRONG_TYPE',
      row: 4,
      column: HEADERS[3],
      expected: null,
      actual: '100.5',
    });
  });

  it('VD-39 uses the cached integer of an amount formula', () => {
    const { sheet, check } = example();
    sheet.getCell('F3').value = { formula: 'C3*D3*E3', result: 27000000 };
    expect(check().problems).toEqual([]);
    sheet.getCell('F3').value = { formula: 'C3*D3*E3', result: 1 };
    expect(check().problems).toContainEqual({
      kind: 'LINE_MISMATCH',
      row: 3,
      column: HEADERS[5],
      expected: '27000000',
      actual: '1',
    });
  });

  it('VD-39a preserves the row number of a blank line between two data rows', () => {
    const { sheet, check } = example();
    sheet.insertRow(4, []);
    expect(check().problems).toEqual([{ kind: 'BLANK_ROW', row: 4, column: null, expected: null, actual: null }]);
    expect(check().lines.map(({ row }) => row)).toEqual([3, 5]);
  });

  it('VD-39b reports 13 months as out of range', () => {
    const { sheet, check } = example();
    sheet.getCell('E3').value = 13;
    expect(check().problems).toContainEqual({
      kind: 'MONTHS_OUT_OF_RANGE',
      row: 3,
      column: HEADERS[4],
      expected: null,
      actual: '13',
    });
  });

  it('VD-39c allows an empty plan', () => {
    const { sheet, check } = example();
    sheet.getCell('B3').value = null;
    expect(check().problems).toEqual([]);
  });

  it('VD-39d rejects an XLSX that exceeds the 5 MB expanded limit', async () => {
    const { sheet } = example();
    const notes = sheet.workbook.addWorksheet('Notes');
    for (let i = 1; i <= 180; i++) notes.addRow([`Note ${i} ${'x'.repeat(30000)}`]);
    const bytes = new Uint8Array(await sheet.workbook.xlsx.writeBuffer());
    const read = await readProposalFormBytes(bytes);
    expect(checkProposalForm(read, null).problems.map(({ kind }) => kind)).toEqual(['FILE_UNREADABLE']);
  });

  it('VD-39e ignores total rows past row 200', () => {
    const { sheet, check } = example();
    sheet.getRow(201).values = sheet.getRow(5).values;
    sheet.getRow(5).values = [];
    expect(check().problems.map(({ kind }) => kind)).toEqual(['NO_TOTAL_ROW']);
  });

  it('VD-39f bounds and sorts the response after collecting errors', () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('BM-10');
    sheet.addRow(HEADERS);
    for (let row = 0; row < 80; row++) sheet.addRow(['Figma', null, 1, 10, 1, 9]);
    sheet.addRow(['Tổng cộng', null, null, null, null, 800]);
    const result = checkProposalForm(readProposalForm(workbook), 800n);
    expect(result.truncated).toBe(true);
    expect(result.problems.map(({ kind, row }) => [kind, row])).toEqual(
      Array.from({ length: 50 }, (_, index) => ['LINE_MISMATCH', index + 2]),
    );
  });

  it('VD-39g matches normalized labels and ignores rows after the total', () => {
    const { sheet, check } = example();
    sheet.getCell('A2').value = { richText: [{ text: '  phần   ' }, { text: 'MỀM ' }] };
    sheet.getCell('A5').value = 'Tổng cộng';
    sheet.getCell('A6').value = 'Unrelated row';
    expect(check()).toMatchObject({ problems: [], formTotalMinor: '70200000' });
    expect(check().lines).toHaveLength(2);
  });

  it('VD-39h recalculates amount and total formulas without cached results', () => {
    const { sheet, check } = example();
    sheet.getCell('F3').value = { formula: 'C3*D3*E3' };
    sheet.getCell('F5').value = { formula: 'SUM(F3:F4)' };
    expect(check()).toMatchObject({ problems: [], formTotalMinor: '70200000', linesTotalMinor: '70200000' });
    expect(check().lines[0].amountMinor).toBe('27000000');
  });

  it('VD-39i refuses a form with no lines', () => {
    const { sheet, check } = example();
    sheet.spliceRows(3, 2);
    expect(check().problems.map(({ kind }) => kind)).toEqual(['NO_LINES']);
  });

  it('VD-39j requires the BM-10 sheet', () => {
    const { sheet, check } = example();
    sheet.name = 'Other sheet';
    expect(check().problems.map(({ kind }) => kind)).toEqual(['NOT_A_FORM']);
  });

  it('VD-39k rejects zero seats', () => {
    const { sheet, check } = example();
    sheet.getCell('C3').value = 0;
    expect(check().problems).toContainEqual({
      kind: 'WRONG_TYPE',
      row: 3,
      column: 'Số seat',
      expected: null,
      actual: '0',
    });
  });
});
