import { termRelationOf } from './analysis-term.policy';

describe('deterministic term relation', () => {
  it.each([
    ['cần dùng một tuần', 12, 'CONTRADICTS', 'một tuần'],
    ['2 tháng', 3, 'CONSISTENT', '2 tháng'],
    ['2 months', 6, 'CONTRADICTS', '2 months'],
    ['hai tuần', 1, 'CONSISTENT', 'hai tuần'],
    ['nửa năm', 12, 'CONSISTENT', 'nửa năm'],
    ['1 năm', 24, 'CONSISTENT', '1 năm'],
    ['10 ngày', 1, 'CONSISTENT', '10 ngày'],
    ['a week', 4, 'CONTRADICTS', 'a week'],
    ['hai tháng rồi thêm 3 tháng', 12, 'SILENT', null],
    ['1–2 tháng', 12, 'SILENT', null],
    ['no term in the reason', 12, 'SILENT', null],
    ['2 tháng', null, 'SILENT', null],
  ] as const)('%s with requested term %s', (reason, months, relation, quote) => {
    expect(termRelationOf(reason, months)).toEqual({ relation, quote });
  });
});
