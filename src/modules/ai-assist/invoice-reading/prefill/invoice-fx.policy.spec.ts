import { convertToVnd } from './invoice-fx.policy';

describe('invoice-fx.policy (B5)', () => {
  it('converts USD to VND with half-up rounding and optional cardFeeBp (SPEC §10.1)', () => {
    expect(convertToVnd('20.00', '26350.5', 2, 0)).toBe('527010');
    // 20.00 * 26350.5 * 1.025 = 540185.25 -> 540185
    expect(convertToVnd('20.00', '26350.5', 2, 250)).toBe('540185');
    // 0.5 half-up -> 1
    expect(convertToVnd('1', '0.5', 0, 0)).toBe('1');
    // JPY minorUnit = 0: 1000 JPY * 172.35 = 172350 VND
    expect(convertToVnd('1000', '172.35', 0, 0)).toBe('172350');
  });
});
