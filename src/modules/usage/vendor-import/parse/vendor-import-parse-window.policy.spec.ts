import { UsageImportFileError } from '../vendor-import.errors';
import { parseReport } from './vendor-import-parse.policy';
import type { ParseInput } from './vendor-import-parse.types';

const header = 'Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code';
const leaderboard: ParseInput = {
  format: 'CSV',
  text: `${header}\n1,1,User,one@example.com,0,0,USD,120,0`,
  source: {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: { columns: { identifier: 'Email', activityAmount: 'Tokens' }, eventClasses: {} },
    capabilities: { memberList: false, lastActivity: false, eventDetail: false, maxHistoryDays: null },
  },
  declared: { from: '2026-12-01', to: '2026-12-03' },
  today: '2026-12-04',
};

function fileProblem(input: ParseInput): Pick<UsageImportFileError, 'problem' | 'details'> {
  try {
    parseReport(input);
  } catch (error) {
    if (error instanceof UsageImportFileError) return { problem: error.problem, details: error.details };
    throw error;
  }
  throw new Error('Expected the report to be refused');
}

describe('parseReport for a ChatGPT leaderboard', () => {
  it('records the bounds of the window for an amount above the threshold', () => {
    expect(parseReport(leaderboard).rows[0].days).toEqual([
      { date: '2026-12-03', eventClass: 'VALUE', basis: 'ACTIVE_IN_WINDOW', windowFrom: '2026-12-01' },
    ]);
  });

  it.each(['0', '', '100'])('keeps no day for amount %p when the threshold is 100', (raw) => {
    const { source } = leaderboard;
    const parsed = parseReport({
      ...leaderboard,
      source: { ...source, template: { ...source.template, activityThreshold: 100 } },
      text: `${header}\n1,1,User,one@example.com,0,0,USD,${raw},0`,
    });
    expect(parsed.rows[0]).toMatchObject({ days: [], errors: [] });
  });

  it('reports grouped digits as a fault of the row without retaining the amount', () => {
    const parsed = parseReport({ ...leaderboard, text: `${header}\n1,1,User,one@example.com,0,0,USD,"1,840,000",0` });
    expect(parsed.rows[0]).toMatchObject({ days: [], errors: [{ code: 'AMOUNT_INVALID' }] });
  });

  it('requires the amount column, declared window and CSV format', () => {
    expect(fileProblem({ ...leaderboard, text: 'Email\none@example.com' })).toEqual({
      problem: 'FILE_MISSING_COLUMNS',
      details: { missing: ['Tokens'] },
    });
    expect(fileProblem({ ...leaderboard, declared: {} }).problem).toBe('WINDOW_REQUIRED');
    expect(fileProblem({ ...leaderboard, format: 'JSON' })).toEqual({
      problem: 'REPORT_INVALID',
      details: { reason: 'CSV_ONLY_SOURCE' },
    });
  });

  it('still records appearances for a Members export with a BOM and CRLF', () => {
    const { source } = leaderboard;
    const parsed = parseReport({
      ...leaderboard,
      text: '\uFEFFName,Email\r\nUser,one@example.com\r\n',
      source: {
        ...source,
        template: { columns: { identifier: 'Email' }, eventClasses: {} },
        capabilities: { ...source.capabilities, memberList: true },
      },
    });
    expect(parsed.rows[0].days).toEqual([{ date: '2026-12-03', eventClass: 'AUTH_ONLY', basis: 'ACTIVE_DATE' }]);
  });
});
