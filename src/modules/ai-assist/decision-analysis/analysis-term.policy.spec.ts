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
    ['cần báo cáo ngày 1 tháng 3', 12, 'SILENT', null],
    ['Bắt đầu từ 1 tháng 3', 12, 'SILENT', null],
    ['từ 15 tháng 11 đến hết dự án', 36, 'SILENT', null],
    ['tu 1 thang 3 den het nam', 12, 'SILENT', null],
    ['triển khai sau tháng 12', 24, 'SILENT', null],
    ['triển khai tháng 3 năm 2027', 12, 'SILENT', null],
    ['trien khai thang 3 2027', 12, 'SILENT', null],
    ['triển khai tháng 6 năm sau', 24, 'SILENT', null],
    ['triển khai tháng 12 năm nay', 36, 'SILENT', null],
    ['Dùng 1 tháng, gia hạn đến tháng 6 năm sau', 12, 'CONTRADICTS', '1 tháng'],
    ['Dùng 2 tháng, gia hạn đến thang 6 nam toi', 12, 'CONTRADICTS', '2 tháng'],
    ['tháng 2 năm trước, tháng 8 năm ngoái', 12, 'SILENT', null],
    ['từ ngày 1 tháng 3, cần dùng hai tháng', 6, 'CONTRADICTS', 'hai tháng'],
    ['cần dùng sáu tháng', 12, 'CONSISTENT', 'sáu tháng'],
    ['cần dùng năm ngày', 2, 'CONTRADICTS', 'năm ngày'],
    ['từ 1 tháng 3', 12, 'SILENT', null],
    ['cần dùng khoảng một tuần', 9, 'CONTRADICTS', 'khoảng một tuần'],
    ['need it for around a week', 9, 'CONTRADICTS', 'around a week'],
    ['dùng khoảng hai tháng', 6, 'SILENT', null],
    ['cần ít nhất một tuần', 9, 'SILENT', null],
    ['khoảng 2 năm', 60, 'SILENT', null],
    ['1 year', 36, 'CONTRADICTS', '1 year'],
    ['dung sau thang', 12, 'SILENT', null],
    ['nam 2027', 12, 'SILENT', null],
    ['tháng 6 năm sau', 12, 'SILENT', null],
    ['no term in the reason', 12, 'SILENT', null],
    ['2 tháng', null, 'SILENT', null],
  ] as const)('%s with requested term %s', (reason, months, relation, quote) => {
    expect(termRelationOf(reason, months)).toEqual({ relation, quote });
  });

  it.each([
    ['Review once a month with the design team', 12],
    ['một tuần 3 lần', 12],
    ['mot tuan 3 lan', 12],
    ['một tuần ba lần', 12],
    ['họp mỗi tháng một lần', 12],
  ] as const)('VD-N14a ignores frequency phrase: %s', (reason, months) => {
    expect(termRelationOf(reason, months)).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['2 lần một tuần', 12],
    ['2 lan mot tuan', 12],
    ['họp 1 tháng / lần', 12],
    ['hop 1 thang/lan', 12],
  ] as const)('N14 ignores SPEC frequency forms: %s', (reason, months) => {
    expect(termRelationOf(reason, months)).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['Dự án 3 tháng, họp một tuần 2 lần', 12, '3 tháng'],
    ['Dự án kéo dài 3 tháng, họp mỗi tuần một lần', 12, '3 tháng'],
    ['Dự án cho khách hàng 3 tháng', 12, '3 tháng'],
    ['Cấp cho Lan 3 tháng', 12, '3 tháng'],
    ['Du an moi 3 thang', 12, '3 thang'],
  ] as const)('VD-N14b keeps real duration alongside frequency or look-alike words: %s', (reason, months, quote) => {
    expect(termRelationOf(reason, months)).toEqual({ relation: 'CONTRADICTS', quote });
  });

  it.each([
    ['Dự án Ba Lan 3 tháng', 12, '3 tháng'],
    ['Em làm dự án cho khách Ba Lan 6 tuần', 12, '6 tuần'],
    ['Em cần 3 tháng sau Lan nghỉ', 12, '3 tháng'],
    ['Em thay chị Năm Lan 3 tháng', 12, '3 tháng'],
    ['Dự án 3 tháng sau lần họp đầu', 12, '3 tháng'],
    ['mot thang 2 lan, lam trong 3 thang', 12, '3 thang'],
  ] as const)(
    'VD-N14c distinguishes Vietnamese diacritics so proper nouns and look-alikes stay durations: %s',
    (reason, months, quote) => {
      expect(termRelationOf(reason, months)).toEqual({ relation: 'CONTRADICTS', quote });
    },
  );

  it.each([
    ['sau tuan mot lan', 12],
    ['năm lần một tháng', 12],
    ['Xin cấp 3 tháng một lần duy nhất', 12],
  ] as const)('VD-N14d ignores unaccented and accented frequency forms: %s', (reason, months) => {
    expect(termRelationOf(reason, months)).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['Em dùng 3 ngày/tuần', 12],
    ['3 ngày mỗi tuần', 12],
    ['3 ngay/tuan', 12],
    ['3 days per week', 12],
  ] as const)('VD-N14e ignores unit-per-unit frequency forms: %s', (reason, months) => {
    expect(termRelationOf(reason, months)).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['Em dùng 3 ngày/tuần trong 6 tháng', 12, 'CONSISTENT', '6 tháng'],
    ['Họp 1 lần/tuần trong 3 tháng', 12, 'CONTRADICTS', '3 tháng'],
    ['Chi 10 USD/tháng trong 3 tháng', 12, 'CONTRADICTS', '3 tháng'],
  ] as const)(
    'VD-N14e keeps real duration alongside unit-per-unit frequency: %s',
    (reason, months, relation, quote) => {
      expect(termRelationOf(reason, months)).toEqual({ relation, quote });
    },
  );

  it.each([
    ['Dùng 3 tháng mỗi tuần 2 buổi', 12, 'CONTRADICTS', '3 tháng'],
    ['dung 3 thang moi tuan 2 buoi', 12, 'CONTRADICTS', '3 thang'],
    ['Dự án 6 tháng mỗi tháng một lần báo cáo', 12, 'CONSISTENT', '6 tháng'],
    ['Cần 3 tháng/năm 2027', 12, 'CONTRADICTS', '3 tháng'],
    ['Dự án 2 tháng/tháng 3 bắt đầu', 12, 'CONTRADICTS', '2 tháng'],
    ['Project runs 3 months each week has a demo', 12, 'CONTRADICTS', '3 months'],
  ] as const)(
    'VD-N14f keeps duration when second unit is not larger or is followed by a number: %s',
    (reason, months, relation, quote) => {
      expect(termRelationOf(reason, months)).toEqual({ relation, quote });
    },
  );
});
