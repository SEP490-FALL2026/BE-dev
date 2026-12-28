import { kpi1Of } from './kpi1.policy';

describe('kpi1Of (SPEC-D6-I I6)', () => {
  it('VD-I6b(a): returns null ratioBp when P + C + K equals 0', () => {
    expect(kpi1Of({ departmentMinor: 0n, withoutCostCenterMinor: 0n, poolMinor: 0n })).toEqual({
      ratioBp: null,
      poolMinor: 0n,
    });
  });

  it('VD-I6b(b): clamps negative poolMinor to 0 and evaluates ratio against P + C', () => {
    expect(kpi1Of({ departmentMinor: 10_000_000n, withoutCostCenterMinor: 0n, poolMinor: -1_000_000n })).toEqual({
      ratioBp: 10_000,
      poolMinor: 0n,
    });
  });

  it('computes floored basis points matching 92M / (92M + 2M + 6M) = 9200 and floors fractional bp', () => {
    expect(kpi1Of({ departmentMinor: 92_000_000n, withoutCostCenterMinor: 2_000_000n, poolMinor: 6_000_000n })).toEqual(
      {
        ratioBp: 9200,
        poolMinor: 6_000_000n,
      },
    );
    expect(kpi1Of({ departmentMinor: 1n, withoutCostCenterMinor: 2n, poolMinor: 0n })).toEqual({
      ratioBp: 3333,
      poolMinor: 0n,
    });
  });
});
