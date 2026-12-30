import { Logger } from '@nestjs/common';
import { SettledNextYearService } from './settled-next-year.service';

it('VD-F14h keeps each group member’s approval when their December grants now have the same end', async () => {
  const repo = {
    approvedGroupAmounts: jest.fn().mockResolvedValue([
      { requestId: 'request', employeeId: 'a', budgetYear: 2026, amountMinor: 600_000n, currency: 'VND' },
      { requestId: 'request', employeeId: 'b', budgetYear: 2026, amountMinor: 600_000n, currency: 'VND' },
      { requestId: 'request', employeeId: 'b', budgetYear: 2027, amountMinor: 300_000n, currency: 'VND' },
    ]),
    approvedGroupBeneficiaries: jest.fn().mockResolvedValue([
      { requestId: 'request', employeeId: 'a' },
      { requestId: 'request', employeeId: 'b' },
    ]),
    confirmedServiceMonths: jest.fn().mockResolvedValue([]),
  };
  const pricing = { findPlanSeatTargets: jest.fn().mockResolvedValue([{ planId: 'plan', provisioningType: 'K2' }]) };
  const licensing = {
    listSeatTermsOfRequests: jest.fn().mockResolvedValue(
      ['a', 'b'].map((employeeId) => ({
        requestId: 'request',
        employeeId,
        grantedOn: '2026-12-10',
        expectedEndDate: '2027-03-09',
      })),
    ),
  };
  const organization = { getEmployees: jest.fn().mockResolvedValue([]) };
  const service = new SettledNextYearService(
    repo as never,
    pricing as never,
    licensing as never,
    organization as never,
  );
  const lookup = await service.settledOf(
    [
      {
        id: 'request',
        type: 'GROUP_GRANT',
        planId: 'plan',
        termMonths: 3,
        amountMonths: 4,
        expectedEndDate: null,
        budgetYear: 2026,
        nextYearAmountMinor: 300_000n,
        monthlyPriceMinor: 300_000n,
        amountCurrency: 'VND',
      },
    ],
    { year: 2027, today: '2027-01-01' },
  );

  expect(lookup.of('request', 'a')?.months).toBe(1);
  expect(lookup.of('request', 'b')?.months).toBe(2);
});

it('VD-F14q falls back for the whole request when one approved line is not divisible by the monthly price', async () => {
  const repo = {
    approvedGroupAmounts: jest.fn().mockResolvedValue([
      { requestId: 'request', employeeId: 'whole', budgetYear: 2026, amountMinor: 600_000n, currency: 'VND' },
      { requestId: 'request', employeeId: 'fractional', budgetYear: 2026, amountMinor: 620_000n, currency: 'VND' },
    ]),
    approvedGroupBeneficiaries: jest.fn().mockResolvedValue([]),
    confirmedServiceMonths: jest.fn().mockResolvedValue([]),
  };
  const pricing = { findPlanSeatTargets: jest.fn().mockResolvedValue([{ planId: 'plan', provisioningType: 'K2' }]) };
  const licensing = { listSeatTermsOfRequests: jest.fn().mockResolvedValue([]) };
  const organization = { getEmployees: jest.fn().mockResolvedValue([]) };
  const service = new SettledNextYearService(
    repo as never,
    pricing as never,
    licensing as never,
    organization as never,
  );
  const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  try {
    const lookup = await service.settledOf(
      [
        {
          id: 'request',
          type: 'GROUP_GRANT',
          planId: 'plan',
          termMonths: 3,
          expectedEndDate: null,
          budgetYear: 2026,
          nextYearAmountMinor: 600_000n,
          monthlyPriceMinor: 300_000n,
          amountCurrency: 'VND',
        },
      ],
      { year: 2027, today: '2027-01-01' },
    );

    expect(lookup.of('request', 'whole')).toBeNull();
    expect(lookup.of('request', 'fractional')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('incomplete monthly approval facts'));
  } finally {
    warn.mockRestore();
  }
});
