import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { BudgetFactsRepo } from '../budget/budget-facts.repo';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import { toBudgetApiException } from '../budget/budget.http-errors';
import type { VersionRecord, VersionRepo } from '../budget/version.repo';
import type { CycleRecord, CycleRepo } from '../cycle/cycle.repo';
import { VersionAccessService } from './version-access.service';

const version = (id: string, baseMinor: bigint): VersionRecord =>
  ({
    id,
    costCenterId: id,
    organizationId: 'org',
    year: 2027,
    number: 1,
    state: 'APPROVED',
    baseMinor,
    reserveMinor: 0n,
    currency: 'VND',
  }) as VersionRecord;
describe('version submission counts effective pool reserve', () => {
  const service = new VersionAccessService(
    {
      countedInYear: () =>
        Promise.resolve([version('ENG', 600_000_000n), version('FIN', 500_000_000n), version('ITO', 500_000_000n)]),
    } as unknown as VersionRepo,
    {} as BudgetFactsService,
    {} as CycleRepo,
    {
      sharedPoolDeltaOfYear: () => Promise.resolve(30_000_000n),
      adjustmentsOf: () => Promise.resolve(new Map([['ENG', -30_000_000n]])),
    } as unknown as BudgetFactsRepo,
  );
  const cycle = {
    organizationId: 'org',
    year: 2027,
    currency: 'VND',
    annualCeilingMinor: 2_000_000_000n,
    sharedPoolReserveMinor: 200_000_000n,
  } as CycleRecord;
  it('VD-12: rejects 1.775 billion against the effective available 1.770 billion', async () => {
    const result = await service.requireWithinAnnualCeiling({} as DbTx, cycle, version('DES', 205_000_000n)).then(
      () => null,
      (error: unknown) => toBudgetApiException(error),
    );
    expect(result).toBeInstanceOf(ApiException);
    expect((result as ApiException).getResponse()).toMatchObject({
      code: 'BUDGET_VERSION.OVER_CEILING',
      details: { availableMinor: '1770000000', overBy: '5000000' },
    });
  });
  it('VD-12: accepts 1.765 billion after the transfer to the pool', async () => {
    await expect(
      service.requireWithinAnnualCeiling({} as DbTx, cycle, version('DES', 195_000_000n)),
    ).resolves.toBeUndefined();
  });
});
