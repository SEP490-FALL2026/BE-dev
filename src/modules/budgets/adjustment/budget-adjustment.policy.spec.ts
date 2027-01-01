import { judgeAdjustment, requestMismatchOf, shapeRefusalOf } from './budget-adjustment.policy';
import type { AdjustmentKind, CostCenterPosition } from './budget-adjustment.types';

const M = 1_000_000n;
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

/** T-AD1: the Cost Center of Hành chính, base 180 tr, reserve 18 tr, 80 tr spent and 30 tr held (110 tr used, 88 tr left of the 198 tr), a forecast of the end of the year of 110 tr. */
const admin: CostCenterPosition = {
  baseMinor: 180n * M,
  reserveMinor: 18n * M,
  usedMinor: 110n * M,
  forecastMinor: 110n * M,
};
const judge = (kind: AdjustmentKind, amountTr: bigint, extra: Partial<Parameters<typeof judgeAdjustment>[0]> = {}) =>
  judgeAdjustment({
    shape: {
      kind,
      amountMinor: amountTr * M,
      fromCostCenterId: kind === 'TRANSFER' || kind === 'TO_SHARED_POOL' ? A : null,
      toCostCenterId: kind === 'TRANSFER' || kind === 'FROM_SHARED_POOL' ? B : null,
      transferReason: null,
    },
    pool: null,
    from: admin,
    ...extra,
  });

describe('the source of a transfer keeps the forecast of the end of the year on the base alone (QĐ-116ao, R-40)', () => {
  it('moves 20 tr from Hành chính: 160 tr base is not below the forecast of 110 tr', () => {
    expect(judge('TRANSFER', 20n).kind).toBe('OK');
  });

  it('refuses 90 tr: 90 tr base is below the forecast of 110 tr, and says by how much', () => {
    expect(judge('TRANSFER', 90n)).toEqual({
      kind: 'BELOW_FORECAST_FLOOR',
      costCenterId: A,
      floorMinor: 110n * M,
      afterMinor: 90n * M,
    });
  });

  it('keeps the edge at one dong on the base: 70 tr leaves exactly 110 tr and passes, 70 tr + 1 dong leaves 109.999.999 and does not', () => {
    const judgeDong = (kind: AdjustmentKind, amountMinor: bigint) =>
      judgeAdjustment({
        shape: {
          kind,
          amountMinor,
          fromCostCenterId: A,
          toCostCenterId: kind === 'TRANSFER' ? B : null,
          transferReason: null,
        },
        pool: null,
        from: admin,
      });

    expect(judgeDong('TRANSFER', 70n * M).kind).toBe('OK');
    expect(judgeDong('TRANSFER', 70n * M + 1n)).toEqual({
      kind: 'BELOW_FORECAST_FLOOR',
      costCenterId: A,
      floorMinor: 110n * M,
      afterMinor: 110n * M - 1n,
    });
    expect(judge('TRANSFER', 71n)).toEqual({
      kind: 'BELOW_FORECAST_FLOOR',
      costCenterId: A,
      floorMinor: 110n * M,
      afterMinor: 109n * M,
    });
  });

  it('does not let the reserve rescue the floor: 88 tr would leave 92 tr base + 18 tr reserve = 110 tr, still refused at 92 tr', () => {
    expect(judge('TRANSFER', 88n)).toEqual({
      kind: 'BELOW_FORECAST_FLOOR',
      costCenterId: A,
      floorMinor: 110n * M,
      afterMinor: 92n * M,
    });
  });

  it('a Cost Center with no budget has nothing to give', () => {
    expect(judge('TRANSFER', 1n, { from: null })).toEqual({ kind: 'NO_BUDGET', costCenterId: A });
  });
});

describe('a transfer made because the department changed its Cost Center moves what is left, with no floor of the forecast (R-40, QĐ-111bh, AC-10)', () => {
  const change = (amountTr: bigint, from: CostCenterPosition = admin) =>
    judgeAdjustment({
      shape: {
        kind: 'TRANSFER',
        amountMinor: amountTr * M,
        fromCostCenterId: A,
        toCostCenterId: B,
        transferReason: 'COST_CENTER_CHANGE',
      },
      pool: null,
      from,
    });

  it('moves what is left of the effective budget, 198 - 110 used = 88 tr: 88 passes although 92 + 18 = 110 tr is not above the forecast, 89 does not', () => {
    expect(change(88n).kind).toBe('OK');
    expect(change(89n)).toEqual({
      kind: 'OVER_REMAINING',
      costCenterId: A,
      remainingMinor: 88n * M,
      usedMinor: 110n * M,
    });
  });

  it('the boundary is one dong: exactly what is left (88.000.000) passes and one dong more is OVER_REMAINING', () => {
    const changeDong = (amountMinor: bigint) =>
      judgeAdjustment({
        shape: {
          kind: 'TRANSFER',
          amountMinor,
          fromCostCenterId: A,
          toCostCenterId: B,
          transferReason: 'COST_CENTER_CHANGE',
        },
        pool: null,
        from: admin,
      });

    expect(changeDong(88n * M).kind).toBe('OK');
    expect(changeDong(88n * M + 1n)).toEqual({
      kind: 'OVER_REMAINING',
      costCenterId: A,
      remainingMinor: 88n * M,
      usedMinor: 110n * M,
    });
  });

  it('refuses 170 tr, which the base of 180 tr would allow: the Cost Center would be left with 28 tr under the 110 tr it used', () => {
    expect(change(170n)).toEqual({
      kind: 'OVER_REMAINING',
      costCenterId: A,
      remainingMinor: 88n * M,
      usedMinor: 110n * M,
    });
  });

  it('is not held to the forecast: a Cost Center that used 80 tr and is forecast to use 110 tr gives 118 tr of its 198 tr', () => {
    expect(change(118n, { ...admin, usedMinor: 80n * M }).kind).toBe('OK');
    expect(change(119n, { ...admin, usedMinor: 80n * M }).kind).toBe('OVER_REMAINING');
  });

  it('gives nothing when it used more than it has (it was over budget), and says that nothing is left', () => {
    expect(change(1n, { ...admin, usedMinor: 200n * M })).toEqual({
      kind: 'OVER_REMAINING',
      costCenterId: A,
      remainingMinor: 0n,
      usedMinor: 200n * M,
    });
  });

  it('still cannot give more than the base the Cost Center has, and says so before what is left', () => {
    expect(change(181n)).toEqual({ kind: 'OVER_BASE', costCenterId: A, baseMinor: 180n * M });
    expect(change(10n, { baseMinor: 10n * M, reserveMinor: 50n * M, usedMinor: 0n, forecastMinor: 0n }).kind).toBe(
      'OK',
    );
    expect(change(11n, { baseMinor: 10n * M, reserveMinor: 50n * M, usedMinor: 0n, forecastMinor: 0n }).kind).toBe(
      'OVER_BASE',
    );
  });
});

describe('the base of a Cost Center is never taken below nothing', () => {
  it('refuses a transfer of more than the base even when the reserve would cover the forecast', () => {
    const thin: CostCenterPosition = { baseMinor: 10n * M, reserveMinor: 50n * M, usedMinor: 0n, forecastMinor: 0n };

    expect(judge('TRANSFER', 11n, { from: thin })).toEqual({ kind: 'OVER_BASE', costCenterId: A, baseMinor: 10n * M });
    expect(judge('TRANSFER', 10n, { from: thin }).kind).toBe('OK');
  });
});

describe('the shape of an adjustment (C-1)', () => {
  const shape = (over: Partial<Parameters<typeof shapeRefusalOf>[0]>) =>
    shapeRefusalOf({
      kind: 'TRANSFER',
      amountMinor: 1n,
      fromCostCenterId: A,
      toCostCenterId: B,
      transferReason: null,
      ...over,
    });

  it('accepts a transfer as it is meant', () => {
    expect(shape({})).toBeNull();
    expect(shape({ transferReason: 'COST_CENTER_CHANGE' })).toBeNull();
  });

  it('refuses a missing or a stray Cost Center, the same one twice, and an amount that is not above nothing', () => {
    expect(shape({ fromCostCenterId: null })).toBe('FROM_REQUIRED');
    expect(shape({ toCostCenterId: null })).toBe('TO_REQUIRED');
    expect(shape({ toCostCenterId: A })).toBe('SAME_COST_CENTER');
    expect(shape({ amountMinor: 0n })).toBe('AMOUNT_NOT_POSITIVE');
    expect(shape({ amountMinor: -1n })).toBe('AMOUNT_NOT_POSITIVE');
  });
});

describe('a transfer made from the request of a head answers it (budget-review-v2 R2, AC-10, Q-7 = A)', () => {
  const give = { year: 2026, direction: 'GIVE' as const, costCenterId: A };
  const ask = { year: 2026, direction: 'ASK' as const, costCenterId: B };
  const transfer = (fromCostCenterId: string, toCostCenterId: string, year = 2026) => ({
    year,
    fromCostCenterId,
    toCostCenterId,
  });
  const C = '33333333-3333-4333-8333-333333333333';

  it('GIVE: the Cost Center of the request gives, whoever receives', () => {
    expect(requestMismatchOf(give, transfer(A, B))).toBeNull();
    expect(requestMismatchOf(give, transfer(A, C))).toBeNull();
    expect(requestMismatchOf(give, transfer(C, A))).toBe('fromCostCenterId');
  });

  it('ASK: the Cost Center of the request receives, whoever gives', () => {
    expect(requestMismatchOf(ask, transfer(A, B))).toBeNull();
    expect(requestMismatchOf(ask, transfer(C, B))).toBeNull();
    expect(requestMismatchOf(ask, transfer(B, C))).toBe('toCostCenterId');
    const fromPool = { ...transfer(A, B), fromCostCenterId: null };
    expect(requestMismatchOf(ask, fromPool)).toBeNull();
    expect(requestMismatchOf(give, fromPool)).toBe('fromCostCenterId');
  });

  it('names the year first when it differs', () => {
    expect(requestMismatchOf(give, transfer(C, A, 2027))).toBe('year');
  });
});

describe('department and shared-pool transfers', () => {
  const toPool = {
    kind: 'TO_SHARED_POOL',
    fromCostCenterId: A,
    toCostCenterId: null,
    transferReason: null,
    amountMinor: 30_000_000n,
  } as const;
  const fromPool = {
    kind: 'FROM_SHARED_POOL',
    fromCostCenterId: null,
    toCostCenterId: B,
    transferReason: null,
    amountMinor: 120_000_000n,
  } as const;
  const source = { baseMinor: 600_000_000n, reserveMinor: 0n, usedMinor: 0n, forecastMinor: 550_000_000n };
  it('VD-7: moves 30 million from a 600 million base without crossing the 550 million forecast', () => {
    expect(shapeRefusalOf(toPool)).toBeNull();
    expect(judgeAdjustment({ shape: toPool, from: source, pool: null })).toEqual({ kind: 'OK' });
  });
  it('VD-8: refuses 60 million when 540 million would be below the 550 million forecast', () => {
    expect(
      judgeAdjustment({
        shape: { ...toPool, amountMinor: 60_000_000n },
        from: source,
        pool: null,
      }),
    ).toMatchObject({ kind: 'BELOW_FORECAST_FLOOR', floorMinor: 550_000_000n, afterMinor: 540_000_000n });
  });
  it('VD-9: allows exactly 120 million of pool remaining after 80 million spent, refuses one dong more, and needs no source budget', () => {
    const input = {
      shape: fromPool,
      from: null,
      pool: { remainingMinor: 120_000_000n, spentMinor: 80_000_000n, runningMonthEstimateMinor: 10_000_000n },
    };
    expect(judgeAdjustment(input)).toEqual({ kind: 'OK' });
    expect(judgeAdjustment({ ...input, shape: { ...fromPool, amountMinor: 120_000_001n } })).toEqual({
      kind: 'OVER_POOL_REMAINING',
      remainingMinor: 120_000_000n,
      spentMinor: 80_000_000n,
      runningMonthEstimateMinor: 10_000_000n,
    });
  });
  it('refuses a pool withdrawal when reserve was never entered and remaining is zero', () => {
    expect(
      judgeAdjustment({
        shape: { ...fromPool, amountMinor: 1n },
        from: null,
        pool: { remainingMinor: 0n, spentMinor: 0n, runningMonthEstimateMinor: 0n },
      }),
    ).toEqual({ kind: 'OVER_POOL_REMAINING', remainingMinor: 0n, spentMinor: 0n, runningMonthEstimateMinor: 0n });
  });
  it('VD-11: accepts exactly one department side and rejects transferReason for pool kinds', () => {
    expect(shapeRefusalOf(fromPool)).toBeNull();
    expect(shapeRefusalOf({ ...toPool, toCostCenterId: B })).toBe('TO_NOT_ALLOWED');
    expect(shapeRefusalOf({ ...fromPool, toCostCenterId: null })).toBe('TO_REQUIRED');
    expect(shapeRefusalOf({ ...toPool, transferReason: 'COST_CENTER_CHANGE' })).toBe('TRANSFER_REASON_NOT_ALLOWED');
    expect(shapeRefusalOf({ ...fromPool, transferReason: 'COST_CENTER_CHANGE' })).toBe('TRANSFER_REASON_NOT_ALLOWED');
  });
});
