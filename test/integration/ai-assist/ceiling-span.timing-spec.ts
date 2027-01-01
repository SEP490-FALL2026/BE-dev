import { verifyCeilingSpans } from '../../../src/modules/ai-assist/ceiling-document/ceiling-span.policy';

// Đo giờ thực nên nằm ở nhóm chạy tuần tự: cạnh worker khác, số đo là tải của máy, không phải của mã.
describe('ceiling-span.policy speed (VD-A1a, VD-C4a, VD-C4b, timing)', () => {
  it.each(['đ', 'a', 'ế'])(
    'VD-A1a keeps verifyCeilingSpans median under 200ms on 11,900 repeated "%s" after "2027 1/"',
    (ch) => {
      const sourceText = `2027 1/${ch.repeat(11_900)}`;
      const times: number[] = [];
      let lastResult: ReturnType<typeof verifyCeilingSpans> | undefined;
      for (let i = 0; i < 5; i += 1) {
        const start = performance.now();
        lastResult = verifyCeilingSpans({ year: { text: '2027' }, ceilingAmount: null, signedOn: null }, sourceText);
        times.push(performance.now() - start);
      }
      times.sort((a, b) => a - b);
      expect(times[2]).toBeLessThan(200);
      expect(lastResult?.year).toEqual({ value: 2027, status: 'VERIFIED' });
    },
    30_000,
  );

  it('VD-C4a keeps signedOn reference-prefix check median under 500ms on repeated "so " and dates', () => {
    const sourceText = `${'so '.repeat(2_000)}${'1/1/2027 '.repeat(660)}`.slice(0, 12_000);
    const times: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      verifyCeilingSpans({ year: null, ceilingAmount: null, signedOn: { text: '1/1/2027' } }, sourceText);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(500);
  }, 60_000);

  it('VD-C4b keeps ceilingAmount window expansion median under 200ms on 2,400 repeated "1 tỷ "', () => {
    const sourceText = '1 tỷ '.repeat(2_400);
    const times: number[] = [];
    let lastResult: ReturnType<typeof verifyCeilingSpans> | undefined;
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      lastResult = verifyCeilingSpans({ year: null, ceilingAmount: { text: '1' }, signedOn: null }, sourceText);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(200);
    expect(lastResult?.ceilingAmountMinor).toEqual({ value: null, status: 'NEEDS_CHECK' });
  }, 60_000);
});
