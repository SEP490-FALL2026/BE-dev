import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { LicenseLotStockApi } from '../../catalog/public/license-lot-stock.api';
import type { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import type { WorkspaceApi } from '../../catalog/public/workspace.api';
import type { SharedPoolPendingRepo } from './shared-pool-pending.repo';
import type { GrantRequestGateHook } from '../public/licensing.extension-points';
import type { SharedPoolAvoidedCostRepo } from './shared-pool-avoided-cost.repo';
import type { SharedPoolCapacityRepo } from './shared-pool-capacity.repo';
import { SharedPoolService } from './shared-pool.service';

describe('SharedPoolService.isEnding', () => {
  it('uses the cancellation decisions in the current transaction', async () => {
    const tx = {} as DbTx;
    const endingAmong = jest.fn().mockResolvedValue(new Set(['ending']));
    const service = new SharedPoolService(
      {} as CatalogApi,
      { endingAmong } as unknown as SharedPoolCapacityRepo,
      {} as SharedPoolAvoidedCostRepo,
      {} as SeatLedgerApi,
      {} as LicenseLotStockApi,
      {} as GrantRequestGateHook,
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );

    await expect(service.isEnding(tx, 'ending')).resolves.toBe(true);
    await expect(service.isEnding(tx, 'active')).resolves.toBe(false);
    expect(endingAmong.mock.calls).toEqual([
      [['ending'], tx],
      [['active'], tx],
    ]);
  });
});
