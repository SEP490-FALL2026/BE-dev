import { stripNegationExceptions } from './analysis-negation.policy';

describe('analysis-negation.policy', () => {
  it.each([
    ['tôi không chỉ dùng ChartPulse', 'tôi   dùng ChartPulse'],
    ['toi khong chi dung ChartPulse', 'toi   dung ChartPulse'],
    ['em không những dùng Figma', 'em   dùng Figma'],
    ['chưa kể em dùng Figma', '  em dùng Figma'],
    ['không gian làm việc', '  làm việc'],
    ['tối thiểu 2 gói', '  2 gói'],
    ['ticket no. 2', 'ticket  '],
  ])('strips negation exception phrase from %s', (input, expected) => {
    expect(stripNegationExceptions(input)).toBe(expected);
  });

  it('keeps genuine negation words intact', () => {
    expect(stripNegationExceptions('em không dùng Figma')).toBe('em không dùng Figma');
    expect(stripNegationExceptions('em chưa dùng Figma')).toBe('em chưa dùng Figma');
  });
});
