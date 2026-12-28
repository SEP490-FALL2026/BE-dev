/**
 * Computes Super Admin KPI-1 (`SPEC-D6-I` I6, `D27-5`): ratio in basis points (floored) of department spend over
 * total annual spend (`P + C + K`), clamping negative pool variance `K` to 0 and returning `null` when total is 0.
 */
export function kpi1Of(split: { departmentMinor: bigint; withoutCostCenterMinor: bigint; poolMinor: bigint }): {
  ratioBp: number | null;
  poolMinor: bigint;
} {
  const poolMinor = split.poolMinor < 0n ? 0n : split.poolMinor;
  const denominator = split.departmentMinor + split.withoutCostCenterMinor + poolMinor;
  if (denominator === 0n) return { ratioBp: null, poolMinor };

  return {
    ratioBp: Number((split.departmentMinor * 10_000n) / denominator),
    poolMinor,
  };
}
