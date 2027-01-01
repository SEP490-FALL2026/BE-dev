import { isDirectPrefix } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-holding.policy';

// Đo giờ thực nên nằm ở nhóm chạy tuần tự: cạnh worker khác, số đo là tải của máy, không phải của mã.
describe('analysis holding direct prefix speed (VD-R25, timing)', () => {
  it('VD-R25 evaluates direct prefix linearly under 200ms for 1000-repetition strings', () => {
    expect(isDirectPrefix('Hiện nay em cũng')).toBe(true);
    for (const chunk of ['hiện nay ', 'em đang vẫn còn ', 'phòng a b ']) {
      const sample = chunk.repeat(1000);
      const start = performance.now();
      const matched = isDirectPrefix(sample);
      const elapsedMs = performance.now() - start;
      expect(matched).toBe(false);
      expect(elapsedMs).toBeLessThan(200);
    }
  });
});
