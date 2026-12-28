import { monthsOfAmount, settledNextYearOf, unusedApprovalMonthsOf } from './settled-next-year.policy';

describe('approved seat months carried into the next budget year', () => {
  const k2 = {
    kind: 'K2',
    year: 2027,
    approvedMonths: 3,
    savedMonths: 1,
    invoicedMonthsBeforeGrant: 0,
    monthlyMinor: 300_000n,
    grantedOn: '2026-12-10',
    lastDay: '2027-03-09',
  } as const;

  it('VD-F14 transfers one extra month at the price Finance approved', () => {
    expect(settledNextYearOf(k2)).toEqual({
      months: 2,
      amountMinor: 600_000n,
      monthlyMinor: 300_000n,
      extraMonths: 1,
      grantedOn: '2026-12-10',
    });
  });

  it('VD-F14b respects January 31 as the recorded final day', () => {
    expect(settledNextYearOf({ ...k2, lastDay: '2027-01-31' })).toMatchObject({ months: 1, extraMonths: 0 });
  });

  it('VD-F14h counts each group beneficiary using their own approval', () => {
    const a = settledNextYearOf({ ...k2, approvedMonths: 2, savedMonths: 0 });
    const b = settledNextYearOf(k2);
    expect([a.months, b.months]).toEqual([1, 2]);
  });

  it('VD-F14i holds only January for an ungranted employee whose contract ends January 31', () => {
    const timelyGrant = settledNextYearOf({ ...k2, grantedOn: null, lastDay: null });
    const clipped = settledNextYearOf({ ...k2, grantedOn: null, lastDay: '2027-01-31' });
    expect(timelyGrant.months).toBe(3);
    expect(clipped.months).toBe(1);
  });

  it('VD-F14l holds nothing for the few January days after two used months of a two-month approval', () => {
    expect(
      settledNextYearOf({
        ...k2,
        approvedMonths: 2,
        savedMonths: 0,
        grantedOn: '2026-11-05',
        lastDay: '2027-01-04',
      }).months,
    ).toBe(0);
  });

  const k1 = { ...k2, kind: 'K1', monthlyMinor: 500_000n } as const;

  it('VD-F14z2 holds nothing when a monthly K1 right ends before its January anniversary', () => {
    expect(settledNextYearOf({ ...k1, lastDay: '2027-01-09' }).months).toBe(0);
  });

  it('VD-F14z3 counts December as used once its K1 invoice was signed', () => {
    const grant = { ...k1, grantedOn: '2027-01-05', lastDay: '2027-03-27', invoicedMonthsBeforeGrant: 1 };
    expect(settledNextYearOf(grant).amountMinor).toBe(1_000_000n);
    expect(unusedApprovalMonthsOf({ ...grant, heldMonths: 2, approvalYear: 2026 })).toBe(1);
  });

  it('VD-F14y preserves all paid K1 months when a late grant still uses the whole term in the approval year', () => {
    expect(
      unusedApprovalMonthsOf({
        heldMonths: 3,
        invoicedMonthsBeforeGrant: 0,
        grantedOn: '2026-04-20',
        lastDay: '2026-07-19',
        approvalYear: 2026,
      }),
    ).toBe(0);
  });

  it('only expresses approved money in whole months at the same price', () => {
    expect(monthsOfAmount(600_000n, 300_000n)).toBe(2);
    expect(monthsOfAmount(0n, 300_000n)).toBe(0);
    expect(monthsOfAmount(600_001n, 300_000n)).toBeNull();
    expect(monthsOfAmount(600_000n, 0n)).toBeNull();
  });
});
