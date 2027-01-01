import { Test } from '@nestjs/testing';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { CheckResult } from '../spend/budget-check.policy';
import { BudgetCheckService } from '../spend/budget-check.service';
import { SpendQueueOutcomeService } from './spend-queue-outcome.service';

const makeService = async (result: Partial<CheckResult>): Promise<SpendQueueOutcomeService> => {
  const tx = {} as DbTx;
  const moduleRef = await Test.createTestingModule({
    providers: [
      SpendQueueOutcomeService,
      { provide: TransactionRunner, useValue: { run: jest.fn((fn: (t: DbTx) => Promise<void>) => fn(tx)) } },
      { provide: AccessRequestRepo, useValue: { findById: jest.fn().mockResolvedValue({ id: 'req-1' }) } },
      {
        provide: BudgetCheckService,
        useValue: {
          compute: jest.fn().mockResolvedValue({
            status: 'COMPUTED',
            currency: 'VND',
            result: {
              years: [],
              outcome: 'BLOCKED',
              blockReasons: ['RESERVE_DRAW_OVER_CAP'],
              overBaseByMinor: null,
              overByMinor: null,
              reserveDrawMinor: 5_000_000n,
              staleCostEvidence: false,
              route: 'BLOCKED',
              ...result,
            },
          }),
        },
      },
    ],
  }).compile();

  return moduleRef.get(SpendQueueOutcomeService);
};

describe('SpendQueueOutcomeService (SPEC S6)', () => {
  it('falls back to reserveDrawMinor when blocked only by ticket reserve cap and overBaseByMinor is null', async () => {
    const service = await makeService({ overByMinor: null, overBaseByMinor: null, reserveDrawMinor: 5_000_000n });
    const found = await service.expectedFor(['req-1']);

    expect(found.get('req-1')).toEqual({
      outcome: 'BLOCKED',
      blockedReasons: ['RESERVE_DRAW_OVER_CAP'],
      overByMinor: 5_000_000n,
      currency: 'VND',
    });
  });

  it('prefers overByMinor over overBaseByMinor over reserveDrawMinor', async () => {
    const overReserve = await (
      await makeService({ overByMinor: 1n, overBaseByMinor: 11n, reserveDrawMinor: null })
    ).expectedFor(['req-1']);
    expect(overReserve.get('req-1')?.overByMinor).toBe(1n);

    const overBase = await (
      await makeService({ overByMinor: null, overBaseByMinor: 5n, reserveDrawMinor: 15n })
    ).expectedFor(['req-1']);
    expect(overBase.get('req-1')?.overByMinor).toBe(5n);
  });
});
