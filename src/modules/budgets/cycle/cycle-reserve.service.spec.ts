import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { BudgetFactsRepo } from '../budget/budget-facts.repo';
import { toBudgetApiException } from '../budget/budget.http-errors';
import type { VersionRepo } from '../budget/version.repo';
import { CarriedOverContributions } from '../public/budgets.extension-points';
import type { CycleRecord } from './cycle.repo';
import { CycleReserveService } from './cycle-reserve.service';

describe('reserve allocation under the cycle lock', () => {
  const service = new CycleReserveService(
    { getValue: (key: string) => Promise.resolve(key.includes('WARN') ? 10 : 25) } as OperatingParametersApi,
    {} as OrganizationReadApi,
    {
      allocatedOfYear: () => Promise.resolve(1_750_000_000n),
      sharedPoolDeltaOfYear: () => Promise.resolve(0n),
    } as unknown as BudgetFactsRepo,
    {} as VersionRepo,
    new CarriedOverContributions(),
  );
  const cycle = {
    annualCeilingMinor: 2_000_000_000n,
    sharedPoolReserveMinor: 200_000_000n,
    organizationId: 'org',
    year: 2027,
  } as CycleRecord;
  const plan = {
    kind: 'CHANGE',
    reserveChanged: true,
    ceilingChanged: false,
    submissionMoved: false,
    submission: '2026-12-01',
    decision: '2026-12-15',
  } as const;
  it('VD-2: refuses 260 million reserve against 1.75 billion allocated with the exact code and figures', async () => {
    const result = await service
      .requireChange({} as DbTx, cycle, { sharedPoolReserveMinor: 260_000_000n }, plan, 'LOCKED')
      .then(
        () => null,
        (error: unknown) => toBudgetApiException(error),
      );
    expect(result).toBeInstanceOf(ApiException);
    expect((result as ApiException).getResponse()).toMatchObject({
      code: 'BUDGET_CYCLE.RESERVE_OVER_ALLOCATION',
      details: { allocated: '1750000000', available: '1740000000' },
    });
  });
  it('accepts allocation equal to what is available', async () => {
    await expect(
      service.requireChange({} as DbTx, cycle, { sharedPoolReserveMinor: 250_000_000n }, plan, 'LOCKED'),
    ).resolves.toBeUndefined();
  });

  it('delegates inReview and inReviewYearsOf to VersionRepo.yearsWithVersionInReview', async () => {
    const yearsWithVersionInReview = jest.fn().mockResolvedValue(new Set([2027]));
    const reviewService = new CycleReserveService(
      {} as OperatingParametersApi,
      {} as OrganizationReadApi,
      {} as BudgetFactsRepo,
      { yearsWithVersionInReview } as unknown as VersionRepo,
      new CarriedOverContributions(),
    );
    expect(await reviewService.inReview(cycle)).toBe(true);
    expect(yearsWithVersionInReview).toHaveBeenCalledWith('org', [2027], undefined);
    expect(await reviewService.inReviewYearsOf([cycle, { ...cycle, year: 2028 }])).toEqual(new Set([2027]));
    expect(await reviewService.inReviewYearsOf([])).toEqual(new Set());
  });
});
