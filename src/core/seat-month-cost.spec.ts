import {
  monthCostBefore,
  nextBillingBoundary,
  releaseOnLateGrant,
  releaseOnRevocation,
  seatHeldRange,
  seatLastDay,
} from './seat-month-cost';

describe('monthCostBefore (RV-07)', () => {
  it('costs nothing on day 1 of the month', () => {
    expect(monthCostBefore(200n, '2026-09-01')).toBe(0n);
  });

  it('is the share of the days before the day, in a 30-day month', () => {
    expect(monthCostBefore(300n, '2026-09-11')).toBe(100n);
  });

  it('rounds half up to the smallest unit', () => {
    // 100 over 30 days, 15 days before: exactly 50; 100 over 31 days, 15 days before: 48.38 -> 48; 10 over 30, 2 days: 0.67 -> 1.
    expect(monthCostBefore(100n, '2026-09-16')).toBe(50n);
    expect(monthCostBefore(100n, '2026-10-16')).toBe(48n);
    expect(monthCostBefore(10n, '2026-09-03')).toBe(1n);
    // 15 over 30, 1 day: 0.5 -> 1 (half up).
    expect(monthCostBefore(15n, '2026-09-02')).toBe(1n);
  });

  it('knows February of a leap year', () => {
    expect(monthCostBefore(290n, '2028-02-11')).toBe(100n);
  });
});

describe('releaseOnRevocation (RV-07, M-06)', () => {
  it('gives back the whole month and the months after when the right ends on day 1 (200 a month, 09 to 12: 800)', () => {
    expect(releaseOnRevocation({ monthlyMinor: 200n, endsOn: '2026-09-01', lastMonth: 12 })).toBe(800n);
  });

  it('keeps the days already used of the month of the end (200 a month, ends 11/09: 800 less the 10 days of 30 already used, 67)', () => {
    // 4 months (09..12) = 800, less the 10 days of 30 already used: 200 * 10 / 30 = 66.67 -> 67.
    expect(releaseOnRevocation({ monthlyMinor: 200n, endsOn: '2026-09-11', lastMonth: 12 })).toBe(733n);
  });

  it('gives back nothing when the last month committed is before the month of the end', () => {
    expect(releaseOnRevocation({ monthlyMinor: 200n, endsOn: '2026-10-05', lastMonth: 9 })).toBe(0n);
  });

  it('gives back the part of the last month not used when the end falls in it', () => {
    expect(releaseOnRevocation({ monthlyMinor: 300n, endsOn: '2026-09-11', lastMonth: 9 })).toBe(200n);
  });
});

describe('releaseOnLateGrant (M-10)', () => {
  it('gives back the months before the month of the grant and the days before it (15 a month, from 01, granted 14/07)', () => {
    // 6 months before July = 90, plus 13 days of 31 of 15 = 6.29 -> 6.
    expect(releaseOnLateGrant({ monthlyMinor: 15n, grantedOn: '2026-07-14', firstMonth: 1 })).toBe(96n);
  });

  it('gives back nothing for a grant on day 1 of the first month', () => {
    expect(releaseOnLateGrant({ monthlyMinor: 15n, grantedOn: '2026-01-01', firstMonth: 1 })).toBe(0n);
  });
});

describe('seatHeldRange (SM-1.3)', () => {
  it('starts on the day the right begins (the grant completed), not the day the seat was decided, and stays open with no end', () => {
    expect(seatHeldRange({ validFrom: '2026-10-05', grantedOn: '2026-10-09', validUntil: null })).toEqual({
      from: '2026-10-09',
      until: null,
    });
  });

  it('starts on the day the seat was decided when no grant task gave a day, and ends the first day it no longer holds', () => {
    expect(seatHeldRange({ validFrom: '2026-01-05', grantedOn: null, validUntil: '2026-11-16' })).toEqual({
      from: '2026-01-05',
      until: '2026-11-16',
    });
  });

  it('SM1-02: is nothing for a seat a Request asked for until the grant is completed, and begins on the day it was, whatever day the seat was decided', () => {
    const waiting = { validFrom: '2026-03-25', grantedOn: null, validUntil: null, needsGrant: true };

    expect(seatHeldRange(waiting)).toBeNull();
    expect(seatHeldRange({ ...waiting, grantedOn: '2026-04-02' })).toEqual({ from: '2026-04-02', until: null });
    // A seat no Request asked for (the baseline, a renewal, a handover) is in force from the day it was decided.
    expect(seatHeldRange({ ...waiting, needsGrant: false })).toEqual({ from: '2026-03-25', until: null });
  });

  it('is nothing for a seat whose period is empty: taken back on or before the day the right would have begun', () => {
    expect(seatHeldRange({ validFrom: '2026-10-05', grantedOn: '2026-10-09', validUntil: '2026-10-09' })).toBeNull();
    expect(seatHeldRange({ validFrom: '2026-10-05', grantedOn: null, validUntil: '2026-10-05' })).toBeNull();
  });
});

describe('seatLastDay (redesign W8 B1)', () => {
  it('is the day before the period closes when the seat has no expected end', () => {
    expect(seatLastDay({ heldUntil: '2027-03-01', expectedEndOn: null })).toBe('2027-02-28');
  });

  it('is the expected end when the period is open', () => {
    expect(seatLastDay({ heldUntil: null, expectedEndOn: '2026-12-09' })).toBe('2026-12-09');
  });

  it('is the earlier of the two when both are known', () => {
    expect(seatLastDay({ heldUntil: '2027-03-01', expectedEndOn: '2027-06-30' })).toBe('2027-02-28');
    expect(seatLastDay({ heldUntil: '2027-09-01', expectedEndOn: '2027-04-10' })).toBe('2027-04-10');
  });

  it('is null for a seat with no end at all', () => {
    expect(seatLastDay({ heldUntil: null, expectedEndOn: null })).toBeNull();
  });
});

describe('nextBillingBoundary (S9 startDate fallback)', () => {
  it('VD-S9g uses startDate grid (1, 3, 12 months) strictly after fromDate when renewalDate and endDate are absent', () => {
    const bare = { renewalDate: null, endDate: null };
    expect(
      nextBillingBoundary({ ...bare, billingCycle: 'ANNUAL', startDate: '2026-11-05', fromDate: '2026-12-20' }),
    ).toBe('2027-11-05');
    expect(
      nextBillingBoundary({ ...bare, billingCycle: 'QUARTERLY', startDate: '2026-11-05', fromDate: '2026-12-20' }),
    ).toBe('2027-02-05');
    expect(
      nextBillingBoundary({ ...bare, billingCycle: 'MONTHLY', startDate: '2026-10-31', fromDate: '2027-02-15' }),
    ).toBe('2027-02-28');
    expect(
      nextBillingBoundary({ ...bare, billingCycle: 'MONTHLY', startDate: '2026-10-31', fromDate: '2027-02-28' }),
    ).toBe('2027-03-31');
    expect(
      nextBillingBoundary({ ...bare, billingCycle: 'MONTHLY', startDate: '2026-11-05', fromDate: '2026-12-05' }),
    ).toBe('2027-01-05');
  });

  it('VD-S9h keeps renewalDate and endDate priority over startDate', () => {
    expect(
      nextBillingBoundary({
        billingCycle: 'MONTHLY',
        startDate: '2026-11-05',
        renewalDate: '2027-01-20',
        endDate: null,
        fromDate: '2026-12-20',
      }),
    ).toBe('2027-01-20');
    expect(
      nextBillingBoundary({
        billingCycle: 'MONTHLY',
        startDate: '2026-11-05',
        renewalDate: null,
        endDate: '2027-01-15',
        fromDate: '2026-12-20',
      }),
    ).toBe('2027-01-15');
  });
});
