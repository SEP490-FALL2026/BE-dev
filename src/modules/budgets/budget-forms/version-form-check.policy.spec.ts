import ExcelJS from 'exceljs';
import type { ProposalFormLine } from '../budget/budget.dto';
import { checkVersionForm } from './version-form-check.policy';
import { readVersionForm } from './version-form-reader.policy';
import { addVersionFormSheet } from './version-form-template.policy';
import type { VersionFormFacts, VersionFormTemplateInput } from './version-form.types';

const proposalLines: ProposalFormLine[] = [
  {
    row: 6,
    software: 'Figma',
    plan: 'Pro',
    seats: 3,
    monthlyPriceMinor: '1000000',
    months: 12,
    amountMinor: '36000000',
    reason: '',
  },
  {
    row: 7,
    software: 'Jira',
    plan: 'Standard',
    seats: 1,
    monthlyPriceMinor: '1000000',
    months: 12,
    amountMinor: '12000000',
    reason: '',
  },
];
const input: VersionFormTemplateInput = {
  year: 2027,
  versionId: 'ENG-v1',
  costCenterCode: 'ENG',
  departmentName: 'Engineering',
  reserveMinor: 5_000_000n,
  carriedRows: [
    { lineCode: 'CS-Slack', group: 'APPROVED', software: 'Slack', plan: null, amountMinor: 6_000_000n },
    { lineCode: 'CP-Notion', group: 'PENDING_SPEND', software: 'Notion', plan: null, amountMinor: 3_000_000n },
  ],
  proposalLines,
};
const facts: VersionFormFacts = {
  year: input.year,
  costCenterCode: input.costCenterCode,
  versionId: input.versionId,
  baseMinor: 57_000_000n,
  reserveMinor: input.reserveMinor,
  carriedOver: input.carriedRows,
  proposalLines,
  poolReserveMinor: null,
};
const approvedNotion = [
  facts.carriedOver[0],
  { lineCode: 'CS-Notion', software: 'Notion', plan: null, amountMinor: 3_000_000n },
];

async function check(
  edit: (sheet: ExcelJS.Worksheet) => void = () => undefined,
  changes: Partial<VersionFormFacts> = {},
) {
  const workbook = new ExcelJS.Workbook();
  edit(await addVersionFormSheet(workbook, input));
  return checkVersionForm(readVersionForm(workbook, 'ENG'), { ...facts, ...changes });
}

describe('checkVersionForm (BM-12)', () => {
  it('C-2 reads the generated workbook without problems or warnings', async () => {
    expect(await check()).toMatchObject({ problems: [], warnings: [], suggestedBaseMinor: '57000000' });
  });

  it('C-R3 matches a pending workbook code to the currently approved request', async () => {
    const result = await check(undefined, { carriedOver: approvedNotion });
    expect(result.problems).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.lines).toContainEqual(
      expect.objectContaining({ lineCode: 'CP-Notion', source: 'CARRIED_OVER', requestedMinor: '3000000' }),
    );
  });

  it('C-R3 emits CARRIED_OVER_CHANGED when a pending workbook code matches an approved request whose system amount changed', async () => {
    const approvedNotionChanged = [
      facts.carriedOver[0],
      { lineCode: 'CS-Notion', software: 'Notion', plan: null, amountMinor: 4_000_000n },
    ];
    const result = await check(undefined, { carriedOver: approvedNotionChanged });
    expect(result.problems).toEqual([]);
    expect(result.lines).toContainEqual(
      expect.objectContaining({
        lineCode: 'CP-Notion',
        source: 'CARRIED_OVER',
        requestedMinor: '4000000',
        finalMinor: '3000000',
      }),
    );
    expect(result.warnings).toEqual([
      {
        code: 'CARRIED_OVER_CHANGED',
        lineCode: 'CP-Notion',
        expected: '4000000',
        actual: '3000000',
        reason: null,
      },
    ]);
  });

  it('C-R3 reports the second row when both prefixes identify the same request', async () => {
    const result = await check(
      (sheet) => sheet.insertRow(13, ['CS-Notion', null, 'Notion', null, null, null, null, null, 3_000_000]),
      { carriedOver: approvedNotion, baseMinor: 60_000_000n },
    );
    expect(result.problems).toEqual([expect.objectContaining({ kind: 'UNKNOWN_LINE_CODE', row: 13 })]);
  });

  it('C-R3 reports an unknown row when the request has left the carried set', async () => {
    const result = await check(undefined, { carriedOver: [facts.carriedOver[0]] });
    expect(result.problems).toEqual([
      expect.objectContaining({ kind: 'UNKNOWN_LINE_CODE', row: 10, actual: 'CP-Notion' }),
    ]);
  });

  it('trims surrounding spaces before matching a BM-10 line code', async () => {
    const result = await check((sheet) => {
      sheet.getCell('A11').value = ' BM10-6 ';
    });
    expect(result.problems).toEqual([]);
    expect(result.lines).toContainEqual(expect.objectContaining({ lineCode: 'BM10-6', source: 'PROPOSAL' }));
  });

  it.each([
    ['A10', 'cp-Notion', 'UNKNOWN_LINE_CODE'],
    ['A11', 'BM10-', 'UNKNOWN_LINE_CODE'],
  ])('keeps the existing validation of line code %s = %s', async (cell, code, expected) => {
    const result = await check((sheet) => {
      sheet.getCell(cell).value = code;
    });
    expect(result.problems.map(({ kind }) => kind)).toContain(expected);
  });

  it('C-7 compares the form reserve with the version reserve', async () => {
    const result = await check((sheet) => {
      sheet.getCell('I14').value = 4_000_000;
    });
    expect(result.problems).toEqual([
      expect.objectContaining({ kind: 'RESERVE_MISMATCH', expected: '5000000', actual: '4000000' }),
    ]);
  });

  it.each([
    ['C-9', 'đã hủy'],
    ['C-9b', null],
  ])('%s accepts zero for a carried row with reason %s', async (_example, reason) => {
    const result = await check(
      (sheet) => {
        sheet.getCell('I9').value = 0;
        sheet.getCell('J9').value = reason;
      },
      { baseMinor: 51_000_000n },
    );
    expect(result.problems).toEqual([]);
    expect(result.warnings).toEqual([
      { code: 'CARRIED_OVER_CHANGED', lineCode: 'CS-Slack', expected: '6000000', actual: '0', reason },
    ]);
  });

  it('C-10 reports a new carried amount missing from the workbook', async () => {
    const result = await check(undefined, {
      carriedOver: [
        ...facts.carriedOver,
        { lineCode: 'CS-Zoom', software: 'Zoom', plan: null, amountMinor: 2_000_000n },
      ],
    });
    expect(result.warnings).toEqual([
      { code: 'CARRIED_OVER_MISSING', lineCode: 'CS-Zoom', expected: '2000000', actual: null, reason: null },
    ]);
  });

  it.each([
    ['C-11', 'dự án mới'],
    ['C-12', null],
  ])('%s checks a Finance-added line with reason %s', async (_example, reason) => {
    const result = await check(
      (sheet) => {
        sheet.insertRow(13, [null, null, 'Miro', null, null, null, null, null, 2_400_000, reason]);
      },
      { baseMinor: 59_400_000n },
    );
    if (reason) {
      expect(result.problems).toEqual([]);
      expect(result.warnings).toEqual([
        { code: 'FINANCE_ADDED_LINE', lineCode: null, expected: null, actual: '2400000', reason },
      ]);
    } else {
      expect(result.problems).toEqual([expect.objectContaining({ kind: 'REASON_REQUIRED', row: 13 })]);
    }
  });

  it('C-13 reports each header, unknown code and repeated code in row order and still counts their amounts', async () => {
    const result = await check(
      (sheet) => {
        sheet.getCell('B3').value = 2026;
        sheet.getCell('B4').value = 'DES';
        sheet.getCell('B6').value = 'DES-v1';
        sheet.insertRows(13, [
          ['BM10-99', null, 'Unknown', null, null, null, null, null, 1_000_000, 'x'],
          ['BM10-6', null, 'Figma', null, null, null, null, null, 36_000_000],
        ]);
      },
      { baseMinor: 94_000_000n },
    );
    expect(result.suggestedBaseMinor).toBe('94000000');
    expect(result.problems.map(({ row, kind }) => [row, kind])).toEqual([
      [3, 'HEADER_MISMATCH'],
      [4, 'HEADER_MISMATCH'],
      [6, 'HEADER_MISMATCH'],
      [13, 'UNKNOWN_LINE_CODE'],
      [14, 'UNKNOWN_LINE_CODE'],
    ]);
  });

  it.each([
    ['I9', 'abc', 'WRONG_TYPE'],
    ['C9', null, 'REQUIRED_EMPTY'],
  ])('C-14 detects invalid cell %s', async (cell, value, kind) => {
    const result = await check((sheet) => {
      sheet.getCell(cell).value = value;
    });
    expect(result.problems).toEqual([expect.objectContaining({ kind, row: 9 })]);
  });

  it('VD-N16a: swapped codes emit two LINE_NAME_CHANGED warnings without blocking or changing total, and amount+name change emits both warnings', async () => {
    const swapped = await check(
      (sheet) => {
        sheet.getCell('A11').value = 'BM10-7';
        sheet.getCell('A12').value = 'BM10-6';
        sheet.getCell('I11').value = 12_000_000;
        sheet.getCell('I12').value = 36_000_000;
      },
      { baseMinor: 57_000_000n },
    );
    expect(swapped.problems).toEqual([]);
    expect(swapped.suggestedBaseMinor).toBe('57000000');
    expect(swapped.warnings).toEqual([
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'BM10-6',
        expected: 'Figma · Pro',
        actual: 'Jira · Standard',
        reason: null,
      },
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'BM10-7',
        expected: 'Jira · Standard',
        actual: 'Figma · Pro',
        reason: null,
      },
    ]);

    const bothChanged = await check(
      (sheet) => {
        sheet.getCell('C9').value = 'Canva';
        sheet.getCell('D9').value = 'Teams';
        sheet.getCell('I9').value = 5_000_000;
        sheet.getCell('J9').value = 'Đổi công cụ';
      },
      { baseMinor: 56_000_000n },
    );
    expect(bothChanged.problems).toEqual([]);
    expect(bothChanged.warnings).toEqual([
      {
        code: 'CARRIED_OVER_CHANGED',
        lineCode: 'CS-Slack',
        expected: '6000000',
        actual: '5000000',
        reason: 'Đổi công cụ',
      },
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'CS-Slack',
        expected: 'Slack',
        actual: 'Canva · Teams',
        reason: 'Đổi công cụ',
      },
    ]);
  });

  it('VD-N16b: ignores case/whitespace differences via normalizeLabel and skips Finance-added, unknown, duplicate, and empty-software rows', async () => {
    const normalized = await check(
      (sheet) => {
        sheet.getCell('C11').value = '  FIGMA  ';
        sheet.getCell('D11').value = '  pro  ';
        sheet.insertRow(13, [null, null, 'Miro', 'Business', null, null, null, null, 2_400_000, 'dự án mới']);
      },
      { baseMinor: 59_400_000n },
    );

    expect(normalized.problems).toEqual([]);
    expect(normalized.warnings).toEqual([
      { code: 'FINANCE_ADDED_LINE', lineCode: null, expected: null, actual: '2400000', reason: 'dự án mới' },
    ]);

    const emptySoftware = await check((sheet) => {
      sheet.getCell('C9').value = null;
    });
    expect(emptySoftware.problems).toEqual([expect.objectContaining({ kind: 'REQUIRED_EMPTY', row: 9 })]);
    expect(emptySoftware.warnings.some((w) => w.code === 'LINE_NAME_CHANGED')).toBe(false);
  });

  it('VD-N16c: covers plan-only, software-only, duplicate code, unknown code, and 30000-char truncation after comparison', async () => {
    const planOnly = await check((sheet) => {
      sheet.getCell('D11').value = 'Team';
    });
    expect(planOnly.problems).toEqual([]);
    expect(planOnly.warnings).toEqual([
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'BM10-6',
        expected: 'Figma · Pro',
        actual: 'Figma · Team',
        reason: null,
      },
    ]);

    const softwareOnly = await check((sheet) => {
      sheet.getCell('C11').value = 'Sketch';
    });
    expect(softwareOnly.problems).toEqual([]);
    expect(softwareOnly.warnings).toEqual([
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'BM10-6',
        expected: 'Figma · Pro',
        actual: 'Sketch · Pro',
        reason: null,
      },
    ]);

    const duplicateCode = await check(
      (sheet) => {
        sheet.insertRow(13, ['CS-Slack', null, 'Slack Renamed', null, null, null, null, null, 6_000_000]);
      },
      { baseMinor: 63_000_000n },
    );
    expect(duplicateCode.problems).toEqual([
      expect.objectContaining({ kind: 'UNKNOWN_LINE_CODE', row: 13, actual: 'CS-Slack' }),
    ]);
    expect(duplicateCode.warnings.filter((w) => w.code === 'LINE_NAME_CHANGED')).toEqual([]);

    const unknownCode = await check(
      (sheet) => {
        sheet.insertRow(13, ['CS-999', null, 'Unknown App', 'Pro', null, null, null, null, 1_000_000]);
      },
      { baseMinor: 58_000_000n },
    );
    expect(unknownCode.problems).toEqual([
      expect.objectContaining({ kind: 'UNKNOWN_LINE_CODE', row: 13, actual: 'CS-999' }),
    ]);
    expect(unknownCode.warnings.filter((w) => w.code === 'LINE_NAME_CHANGED')).toEqual([]);

    const longExpected = [
      { ...proposalLines[0], software: 'E'.repeat(30_000), plan: 'F'.repeat(30_000) },
      proposalLines[1],
    ];
    const truncated = await check(
      (sheet) => {
        sheet.getCell('C11').value = 'A'.repeat(30_000);
        sheet.getCell('D11').value = 'B'.repeat(30_000);
      },
      { proposalLines: longExpected },
    );
    expect(truncated.problems).toEqual([]);
    const truncatedWarnings = truncated.warnings.filter((w) => w.code === 'LINE_NAME_CHANGED');
    expect(truncatedWarnings).toHaveLength(1);
    const actualParts = (truncatedWarnings[0].actual ?? '').split(' · ');
    const expectedParts = (truncatedWarnings[0].expected ?? '').split(' · ');
    expect(actualParts).toEqual(['A'.repeat(200), 'B'.repeat(200)]);
    expect(expectedParts).toEqual(['E'.repeat(200), 'F'.repeat(200)]);

    const diffAfter200 = [
      { ...proposalLines[0], software: `${'S'.repeat(204)}X`, plan: `${'P'.repeat(204)}X` },
      proposalLines[1],
    ];
    const comparedBeforeSlice = await check(
      (sheet) => {
        sheet.getCell('C11').value = `${'S'.repeat(204)}Y`;
        sheet.getCell('D11').value = `${'P'.repeat(204)}X`;
      },
      { proposalLines: diffAfter200 },
    );
    const diffWarnings = comparedBeforeSlice.warnings.filter((w) => w.code === 'LINE_NAME_CHANGED');
    expect(diffWarnings).toHaveLength(1);
    expect((diffWarnings[0].actual ?? '').split(' · ').every((part) => part.length <= 200)).toBe(true);
    expect((diffWarnings[0].expected ?? '').split(' · ').every((part) => part.length <= 200)).toBe(true);
  });
});
