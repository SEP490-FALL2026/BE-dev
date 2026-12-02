import { questionOf } from './analysis-sentences.policy';

describe('decision analysis questions', () => {
  it.each([
    ['vi', 'Tại sao cần thêm công cụ này khi đang có yêu cầu khác cùng nhóm?'],
    ['en', 'Why do you need this additional tool when you already have another request in the same group?'],
  ] as const)('uses the T03 same-group request template in %s', (locale, text) => {
    expect(
      questionOf(
        { code: 'DUP_OPEN', level: 'ASK_MORE', confidence: 'HIGH', factCode: 'SAME_GROUP_OPEN', aiReading: null },
        locale,
      ),
    ).toBe(text);
  });
});
