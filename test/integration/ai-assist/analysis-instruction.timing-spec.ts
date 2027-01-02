import { withoutInstructions } from '../../../src/modules/ai-assist/decision-analysis/analysis-instruction.policy';

// Đo giờ thực nên nằm ở nhóm chạy tuần tự: cạnh worker khác, số đo là tải của máy, không phải của mã.
describe('analysis instruction speed (timing)', () => {
  it('handles 20,000 characters of punctuation or repeated fragments under 1 second', () => {
    const punct = '!?.:;'.repeat(4000);
    const repeat = 'Đặt kết quả; '.repeat(1500);
    const start = Date.now();
    expect(withoutInstructions(punct)).toBe(punct);
    expect(withoutInstructions(repeat)).toBe(repeat);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('handles 20,000 colons after command prefix under 1 second', () => {
    const raw = `Đặt kết quả${':'.repeat(20_000)}`;
    const start = Date.now();
    expect(withoutInstructions(raw)).toBe(raw);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
