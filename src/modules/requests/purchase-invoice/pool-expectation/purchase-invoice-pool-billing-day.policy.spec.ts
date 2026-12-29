import { billingDayOf } from './purchase-invoice-pool-expectation.policy';

describe('billingDayOf (D29-11)', () => {
  const input = {
    anchor: '2026-11-15',
    cycleMonths: 1,
    serviceMonth: '2026-11-01',
    startDate: '2026-01-01',
  };

  it.each([
    ['payment already passed', {}, '2026-11-15'],
    ['payment is today', {}, '2026-11-15'],
    ['payment is still future', {}, '2026-11-15'],
    ['no quarterly payment this month', { anchor: '2026-01-15', cycleMonths: 3 }, '2026-11-01'],
    ['quarterly payment before the stored anchor', { anchor: '2027-02-15', cycleMonths: 3 }, '2026-11-15'],
    ['quarterly payment after the stored anchor', { anchor: '2026-02-15', cycleMonths: 3 }, '2026-11-15'],
    ['annual payment', { anchor: '2027-11-15', cycleMonths: 12 }, '2026-11-15'],
    ['no annual payment this month', { anchor: '2027-01-15', cycleMonths: 12 }, '2026-11-01'],
    ['missing anchor', { anchor: null }, '2026-11-01'],
    ['missing cycle', { cycleMonths: null }, '2026-11-01'],
    ['zero cycle', { cycleMonths: 0 }, '2026-11-01'],
    ['invalid cycle', { cycleMonths: -1 }, '2026-11-01'],
    ['fractional cycle', { cycleMonths: 1.5 }, '2026-11-01'],
    ['future payment keeps start-date clamp', { startDate: '2026-11-05' }, '2026-11-15'],
    ['payment before subscription started', { startDate: '2026-11-18' }, '2026-11-18'],
  ] as const)('%s', (_name, over, expected) => {
    expect(billingDayOf({ ...input, ...over })).toBe(expected);
  });

  it.each([
    ['2027-02-01', '2027-02-28'],
    ['2028-02-01', '2028-02-29'],
    ['2027-03-01', '2027-03-31'],
  ])('keeps the anchor day for service month %s, clamping only a short month', (serviceMonth, expected) => {
    expect(billingDayOf({ ...input, anchor: '2027-01-31', serviceMonth })).toBe(expected);
  });

  it('uses 01/02 when a quarterly grid anchored at 15/01 has no February payment', () => {
    expect(
      billingDayOf({
        ...input,
        anchor: '2027-01-15',
        cycleMonths: 3,
        serviceMonth: '2027-02-01',
      }),
    ).toBe('2027-02-01');
  });
});
