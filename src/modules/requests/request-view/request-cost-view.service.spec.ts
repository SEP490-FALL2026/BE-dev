import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { PricingRecord } from '../access-request/access-request.types';
import { SpendDecisionRepo } from '../spend/spend-decision.repo';
import { PricingViewService } from './pricing-view.service';
import { RequestCostViewService } from './request-cost-view.service';

/**
 * The cost by the year of a request that was sent (`QĐ-111j`, `QĐ-111k`, R-38, R-39) is read from what the request keeps, never from the day it
 * is looked at: the months and the cut say the same today, next month and after 01/01, and agree with the amounts beside them.
 */
describe('RequestCostViewService', () => {
  const employees = new Map<string, { contractEndDate: string | null }>();
  const organization = {
    getEmployee: jest.fn((id: string) => Promise.resolve(employees.get(id) ?? null)),
    getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
    businessToday: jest.fn(),
  };
  const finance = { findCurrency: jest.fn(() => Promise.resolve({ minorUnit: 0 })) };
  const licensing = { listSeatTermsOfRequests: jest.fn().mockResolvedValue([]) };
  const spendDecisions = { latest: jest.fn().mockResolvedValue(null) };
  const service = new RequestCostViewService(
    organization as unknown as OrganizationReadApi,
    new PricingViewService(finance as never, { getVendorChargeContext: jest.fn().mockResolvedValue(null) } as never),
    { adjustedCostOf: jest.fn().mockResolvedValue(null) } as never,
    licensing as unknown as LicensingSeatMonthApi,
    spendDecisions as unknown as SpendDecisionRepo,
  );

  const dong = (amountMinor: bigint) => ({ amountMinor, currency: 'VND' });
  /** 600.000 a month; K1 of 9 months worked out on 15/11/2026: 2 months this year (1.200.000) and 7 the next (4.200.000). */
  const priced = (over: Partial<PricingRecord> = {}): PricingRecord => ({
    status: 'PRICED',
    missingReason: null,
    kind: 'RECURRING',
    expectedEndDate: null,
    amountMonths: 2,
    budgetYear: 2026,
    amount: dong(1_200_000n),
    unitPrice: dong(600_000n),
    billingCycle: 'MONTHLY',
    nextYearAmount: dong(4_200_000n),
    ...over,
  });
  const one = { type: 'GRANT' as const, termMonths: 9, expectedEndDate: null, beneficiaryEmployeeIds: ['e-1'] };

  beforeEach(() => {
    employees.clear();
    employees.set('e-1', { contractEndDate: null });
    organization.businessToday.mockClear();
    licensing.listSeatTermsOfRequests.mockResolvedValue([]);
    spendDecisions.latest.mockResolvedValue(null);
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('T-RQ2: reads 9 months of K1 from what is kept: 2 this year, 7 the next, whatever day it is looked at', async () => {
    for (const day of ['2026-11-16', '2027-01-02', '2027-09-01']) {
      jest.setSystemTime(new Date(`${day}T03:00:00Z`));

      expect(await service.of(one, priced())).toEqual({
        currentYear: { year: 2026, months: 2, amount: { amount: '1200000', currency: 'VND' } },
        nextYear: { from: '2027-01-01', months: 7, amount: { amount: '4200000', currency: 'VND' }, estimate: true },
        termCutAt: null,
        months: 9,
      });
    }
    expect(organization.businessToday).not.toHaveBeenCalled();
  });

  it('T-R38: an intern whose contract ends 31/01/2027 has 3 months begun of the 9 asked, so the term was cut at the contract: 1.200.000 and 600.000', async () => {
    employees.set('e-1', { contractEndDate: '2027-01-31' });
    jest.setSystemTime(new Date('2027-06-01T03:00:00Z'));

    expect(await service.of(one, priced({ nextYearAmount: dong(600_000n) }))).toEqual({
      currentYear: { year: 2026, months: 2, amount: { amount: '1200000', currency: 'VND' } },
      nextYear: { from: '2027-01-01', months: 1, amount: { amount: '600000', currency: 'VND' }, estimate: true },
      termCutAt: '2027-01-31',
      months: 3,
    });
  });

  it('a term that was not cut shows no cut even when the person has a contract date: every month asked has begun', async () => {
    employees.set('e-1', { contractEndDate: '2028-12-31' });

    expect(await service.of(one, priced())).toMatchObject({ termCutAt: null, months: 9 });
  });

  it('R-46: a right with no end keeps twelve months of the next year and counts no months of the term', async () => {
    const view = await service.of(
      { ...one, termMonths: null },
      priced({ amount: dong(750_000n), unitPrice: dong(375_000n), nextYearAmount: dong(4_500_000n) }),
    );

    expect(view).toMatchObject({
      nextYear: { months: 12, amount: { amount: '4500000' } },
      termCutAt: null,
      months: null,
    });
  });

  it('counts the months of a yearly price from the amount kept, rounded up as the amount was: 240.000 a year, 7 months is 140.000', async () => {
    const view = await service.of(
      one,
      priced({
        billingCycle: 'ANNUAL',
        unitPrice: dong(240_000n),
        amount: dong(40_000n),
        amountMonths: 2,
        nextYearAmount: dong(140_000n),
      }),
    );

    expect(view).toMatchObject({ nextYear: { months: 7 }, months: 9 });
  });

  it('a group shows the amounts and no months or cut: each person has their own, so a count of months of the whole would sit beside money that was cut', async () => {
    employees.set('e-1', { contractEndDate: '2027-01-31' });

    expect(await service.of({ ...one, type: 'GROUP_GRANT' }, priced())).toEqual({
      currentYear: { year: 2026, months: null, amount: { amount: '1200000', currency: 'VND' } },
      nextYear: { from: '2027-01-01', months: null, amount: { amount: '4200000', currency: 'VND' }, estimate: true },
      termCutAt: null,
      months: null,
    });
  });

  it('a request of an older release that carries an end date shows the amounts and no run', async () => {
    const view = await service.of({ ...one, termMonths: null, expectedEndDate: '2027-03-31' }, priced());

    expect(view).toMatchObject({
      currentYear: { months: 2 },
      nextYear: { months: null },
      termCutAt: null,
      months: null,
    });
  });

  it('shows nothing for a price that is not by the month or is missing', async () => {
    expect(await service.of(one, priced({ kind: 'ONE_TIME' }))).toBeNull();
    expect(await service.of(one, priced({ status: 'MISSING', amount: null }))).toBeNull();
  });

  describe('K2/K1 startedMonths cap & contract cut (VD-1..VD-6)', () => {
    const twelve = { ...one, termMonths: 12 };
    const k2Priced = (nextYearAmount: bigint) =>
      priced({
        amountMonths: 1,
        amount: dong(625_000n),
        unitPrice: dong(625_000n),
        nextYearAmount: dong(nextYearAmount),
      });

    it('VD-1: K2 starting mid-month (1 + 12 calendar months) caps startedMonths at 12, keeps money and cutAt null', async () => {
      employees.set('e-1', { contractEndDate: '2028-12-31' });

      expect(await service.of(twelve, k2Priced(7_500_000n))).toEqual({
        currentYear: { year: 2026, months: 1, amount: { amount: '625000', currency: 'VND' } },
        nextYear: { from: '2027-01-01', months: 12, amount: { amount: '7500000', currency: 'VND' }, estimate: true },
        termCutAt: null,
        months: 12,
      });
    });

    it('VD-2: K2 starting on the 1st (1 + 11 months) keeps startedMonths = 12 and cutAt null', async () => {
      employees.set('e-1', { contractEndDate: '2028-12-31' });

      expect(await service.of(twelve, k2Priced(6_875_000n))).toMatchObject({ months: 12, termCutAt: null });
    });

    it('VD-3: K1 (1 + 11 months, 12 asked) keeps startedMonths = 12 and cutAt null', async () => {
      employees.set('e-1', { contractEndDate: '2028-12-31' });

      expect(await service.of(twelve, k2Priced(6_875_000n))).toMatchObject({ months: 12, termCutAt: null });
    });

    it('VD-4: K1 cut by contract (1 + 4 months of 12 asked) keeps startedMonths = 5 and cutAt = contractEndDate', async () => {
      employees.set('e-1', { contractEndDate: '2027-04-30' });

      expect(await service.of(twelve, k2Priced(2_500_000n))).toMatchObject({ months: 5, termCutAt: '2027-04-30' });
    });

    it('VD-5: K2 cut by contract (1 + 4 calendar months of 12 asked) keeps startedMonths = 5 and cutAt = contractEndDate', async () => {
      employees.set('e-1', { contractEndDate: '2027-04-30' });

      expect(await service.of(twelve, k2Priced(2_500_000n))).toMatchObject({ months: 5, termCutAt: '2027-04-30' });
    });

    it('VD-6: open-ended right (termMonths = null) keeps startedMonths = null', async () => {
      expect(await service.of({ ...one, termMonths: null }, k2Priced(7_500_000n))).toMatchObject({
        nextYear: { months: 12 },
        termCutAt: null,
        months: null,
      });
    });

    it('VD-H5 / VD-H5b: uses termRunWithFlagOf(grantedOn -> approvedOn -> submittedOn) for termCutAt', async () => {
      const k2TwoMonths = priced({
        amountMonths: 2,
        amount: dong(1_000_000n),
        unitPrice: dong(500_000n),
        nextYearAmount: dong(0n),
      });
      const req = {
        ...one,
        id: 'req-h5',
        termMonths: 2,
        termUntilYearEnd: false,
        submittedAt: new Date('2026-11-10T03:00:00Z'),
      };
      spendDecisions.latest.mockResolvedValue({ decision: 'APPROVED', decidedAt: new Date('2026-11-15T03:00:00Z') });

      employees.set('e-1', { contractEndDate: '2026-12-14' });
      expect(await service.of(req, k2TwoMonths)).toMatchObject({ termCutAt: '2026-12-14', months: 2 });

      employees.set('e-1', { contractEndDate: '2027-01-31' });
      expect(await service.of(req, k2TwoMonths)).toMatchObject({ termCutAt: null, months: 2 });

      licensing.listSeatTermsOfRequests.mockResolvedValue([
        { requestId: 'req-h5b', employeeId: 'e-1', grantedOn: '2026-12-10', expectedEndDate: '2026-12-31' },
      ]);
      employees.set('e-1', { contractEndDate: '2027-01-15' });
      expect(
        await service.of(
          {
            ...req,
            id: 'req-h5b',
            termMonths: 2,
            termUntilYearEnd: true,
            submittedAt: new Date('2026-11-15T03:00:00Z'),
          },
          k2TwoMonths,
        ),
      ).toMatchObject({ termCutAt: null });
    });
  });
});
