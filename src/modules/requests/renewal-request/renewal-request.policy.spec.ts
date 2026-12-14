import { renewalStartOf, termRunWithFlagOf } from '../../../core/term-limit';
import {
  checkRenewable,
  checkRenewalSender,
  monthsBetween,
  renewalTermMonthsOf,
  renewalWindowOf,
  routeRenewal,
} from './renewal-request.policy';

describe('the months of a renewal, rounded up (US-05-14 AC-1, AC-3)', () => {
  it('counts a whole month for a part of one', () => {
    expect(monthsBetween('2026-01-05', '2026-02-05')).toBe(1);
    expect(monthsBetween('2026-01-05', '2026-02-06')).toBe(2);
    expect(monthsBetween('2026-09-15', '2026-12-31')).toBe(4);
    expect(monthsBetween('2026-09-30', '2026-10-01')).toBe(1);
    expect(monthsBetween('2026-09-15', '2026-09-16')).toBe(1);
  });

  it('counts the last day of a month to the last day of a later month as whole months', () => {
    expect(monthsBetween('2026-09-30', '2026-12-31')).toBe(3);
    expect(monthsBetween('2026-01-31', '2026-02-28')).toBe(1);
    expect(monthsBetween('2026-01-31', '2026-04-30')).toBe(3);
    expect(monthsBetween('2026-09-30', '2027-01-31')).toBe(4);
    expect(monthsBetween('2026-09-30', '2026-12-30')).toBe(3);
  });

  it('is more than twelve when the right runs on for more than a year in all', () => {
    expect(monthsBetween('2026-10-05', '2027-08-31')).toBe(11);
    expect(monthsBetween('2026-10-05', '2027-10-05')).toBe(12);
    expect(monthsBetween('2026-10-05', '2027-10-06')).toBe(13);
    expect(monthsBetween('2026-10-05', '2027-12-31')).toBe(15);
  });
});

describe('who asks for the renewal of a right (US-05-14 AC-1, QĐ-100t)', () => {
  const facts = { actorEmployeeId: 'e1', holderEmployeeId: 'e1' };

  it('lets only the holder ask for themselves', () => {
    expect(checkRenewalSender(facts)).toEqual({ ok: true });
  });

  it('refuses anyone else, the head of the department of the holder included', () => {
    expect(checkRenewalSender({ ...facts, actorEmployeeId: 'e2' })).toEqual({ ok: false, refusal: 'NOT_HOLDER' });
    expect(checkRenewalSender({ ...facts, actorEmployeeId: 'head-of-holder-department' })).toEqual({
      ok: false,
      refusal: 'NOT_HOLDER',
    });
  });
});

describe('which right may be renewed (US-05-14)', () => {
  const renewable = {
    kind: 'PERSONAL' as const,
    hasSuccessor: false,
    open: true,
    expectedEndDate: '2026-09-30' as string | null,
    grant: 'COMPLETED' as const,
    revocationLive: false,
  };

  it('takes the personal record that is held, is the last of its chain and has an end date', () => {
    expect(checkRenewable(renewable)).toBeNull();
    expect(checkRenewable({ ...renewable, grant: 'NONE' })).toBeNull();
  });

  it('gives the first reason it cannot be renewed', () => {
    expect(checkRenewable({ ...renewable, kind: 'SERVICE', open: false })).toBe('SERVICE_ACCOUNT');
    expect(checkRenewable({ ...renewable, hasSuccessor: true, open: false })).toBe('NOT_CURRENT');
    expect(checkRenewable({ ...renewable, open: false })).toBe('NOT_OPEN');
    expect(checkRenewable({ ...renewable, expectedEndDate: null, grant: 'NOT_COMPLETED' })).toBe('NO_END_DATE');
    expect(checkRenewable({ ...renewable, grant: 'NOT_COMPLETED', revocationLive: true })).toBe('GRANT_NOT_COMPLETED');
    expect(checkRenewable({ ...renewable, revocationLive: true })).toBe('REVOCATION_PENDING');
  });
});

describe('before or after the end (US-05-14 AC-4, AC-5)', () => {
  it('renews up to the end, today included, and asks again as a new request after it', () => {
    expect(routeRenewal({ today: '2026-09-25', previousEnd: '2026-09-30' })).toBe('RENEWAL');
    expect(routeRenewal({ today: '2026-09-30', previousEnd: '2026-09-30' })).toBe('RENEWAL');
    expect(routeRenewal({ today: '2026-10-01', previousEnd: '2026-09-30' })).toBe('NEW_REQUEST');
  });
});

describe('BR-MF1-08a QĐ-108b: the window of the renewal', () => {
  it.each([
    ['before it opens', '2026-05-30', false],
    ['the day it opens', '2026-05-31', true],
    ['the last day of the right', '2026-06-30', true],
  ])('a right ending 30/06 with a window of 30 days, sent %s', (_name, today, open) => {
    expect(renewalWindowOf({ today, previousEnd: '2026-06-30', windowDays: 30 })).toEqual({
      open,
      opensOn: '2026-05-31',
    });
  });

  it('a right ending 31/12 opens its window on 01/12', () => {
    expect(renewalWindowOf({ today: '2026-12-01', previousEnd: '2026-12-31', windowDays: 30 })).toEqual({
      open: true,
      opensOn: '2026-12-01',
    });
  });

  it('Q-34: with no recorded window and the parameter lowered, the window opens later', () => {
    expect(renewalWindowOf({ today: '2026-05-31', previousEnd: '2026-06-30', windowDays: 15 }).open).toBe(false);
  });
});

describe('T-RQ3: the window of a right that ends on 04/11/2026 opens 30 days before, on 05/10 (QĐ-111l)', () => {
  const facts = { previousEnd: '2026-11-04', windowDays: 30 };

  it('refuses a renewal sent on 04/10 and takes one sent on 05/10', () => {
    expect(renewalWindowOf({ ...facts, today: '2026-10-04' })).toEqual({ open: false, opensOn: '2026-10-05' });
    expect(renewalWindowOf({ ...facts, today: '2026-10-05' })).toEqual({ open: true, opensOn: '2026-10-05' });
  });
});

describe('the time of use a renewal asks for (QĐ-111l, QĐ-111i)', () => {
  it('is the months asked, or none for a right to go on with no end', () => {
    expect(renewalTermMonthsOf({ extensionMonths: 3 })).toBe(3);
    expect(renewalTermMonthsOf({ extensionMonths: 12 })).toBe(12);
    expect(renewalTermMonthsOf({ longTerm: true })).toBeNull();
  });

  it('QĐ-116d: fixes omitted K1 annual renewal to 12 months while leaving explicit non-12 values and K1 monthly intact', () => {
    const k1Annual = { provisioningType: 'K1' as const, referenceCommitmentMonths: 12 };
    const k1Monthly = { provisioningType: 'K1' as const, referenceCommitmentMonths: 1 };

    expect(renewalTermMonthsOf({}, k1Annual)).toBe(12);
    expect(renewalTermMonthsOf({ extensionMonths: 12 }, k1Annual)).toBe(12);
    expect(renewalTermMonthsOf({ extensionMonths: 6 }, k1Annual)).toBe(6);
    expect(renewalTermMonthsOf({ longTerm: true }, k1Annual)).toBeNull();
    expect(renewalTermMonthsOf({}, k1Monthly)).toBeUndefined();
    expect(renewalTermMonthsOf({ extensionMonths: 9 }, k1Monthly)).toBe(9);
  });

  it('VD-26 (MUT-13): omitted K2 renewal on 15/12/2026 for seat ending 31/12/2026 starts 01/01/2027 for 12 months', () => {
    const start = renewalStartOf({ previousEnd: '2026-12-31', today: '2026-12-15' });
    const run = termRunWithFlagOf({ start, months: 12, contractEndDate: null, termUntilYearEnd: true });
    expect(start).toBe('2027-01-01');
    expect(run).toMatchObject({ months: 12, end: '2027-12-31' });
  });
});
