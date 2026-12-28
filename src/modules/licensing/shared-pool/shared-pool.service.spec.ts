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

describe('SharedPoolService (ledger seats & chooseLine)', () => {
  const tx = { kind: 'tx' } as unknown as DbTx;

  it('reads K2 line seats from SeatLedgerApi.seatsOnDays and occupancy per plan', async () => {
    const catalog = {
      getGrantableSubscriptions: jest.fn().mockResolvedValue([
        {
          subscriptionId: 'sub-1',
          workspaceId: null,
          subscriptionLineId: 'line-1',
          lineCreatedAt: new Date('2026-07-01T00:00:00.000Z'),
          purchasedQuantity: 5,
          isPrimaryForPlan: false,
        },
      ]),
    };
    const capacityRepo = {
      endingAmong: jest.fn().mockResolvedValue(new Set()),
      occupancyOfPlan: jest.fn().mockResolvedValue(new Map([['sub-1', { occupied: 10, inRevocation: 0 }]])),
    };
    const seatLedger = {
      seatsOnDays: jest.fn().mockResolvedValue(new Map([['line-1', new Map([['2026-11-21', 12]])]])),
    };

    const gate = {
      isBound: () => true,
      get: () => ({ reservedForRequestLots: jest.fn().mockResolvedValue(new Map()) }),
    } as unknown as GrantRequestGateHook;

    const service = new SharedPoolService(
      catalog as unknown as CatalogApi,
      capacityRepo as unknown as SharedPoolCapacityRepo,
      {} as unknown as SharedPoolAvoidedCostRepo,
      seatLedger as unknown as SeatLedgerApi,
      {
        accountLotCandidates: jest.fn().mockResolvedValue([]),
        chooseAccountLot: jest.fn(),
      } as unknown as LicenseLotStockApi,
      gate,
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );

    const stock = await service.stockOf(tx, 'plan-1', '2026-11-21', 'K2');

    expect(capacityRepo.occupancyOfPlan).toHaveBeenCalledWith(tx, ['sub-1'], 'plan-1', '2026-11-21');
    expect(seatLedger.seatsOnDays).toHaveBeenCalledWith(['line-1'], '2026-11-21', '2026-11-21', tx);
    expect(stock.free).toBe(2);
  });

  it('chooseLine selects the line with free seats before an older full line', async () => {
    const catalog = {
      getGrantableSubscriptions: jest.fn().mockResolvedValue([
        {
          subscriptionId: 'sub-old',
          workspaceId: null,
          subscriptionLineId: 'line-old',
          lineCreatedAt: new Date('2026-01-01T00:00:00.000Z'),
          purchasedQuantity: 2,
          isPrimaryForPlan: true,
        },
        {
          subscriptionId: 'sub-new',
          workspaceId: null,
          subscriptionLineId: 'line-new',
          lineCreatedAt: new Date('2026-06-01T00:00:00.000Z'),
          purchasedQuantity: 3,
          isPrimaryForPlan: false,
        },
      ]),
    };
    const capacityRepo = {
      endingAmong: jest.fn().mockResolvedValue(new Set()),
      occupancyOfPlan: jest.fn().mockResolvedValue(
        new Map([
          ['sub-old', { occupied: 2, inRevocation: 0 }],
          ['sub-new', { occupied: 1, inRevocation: 0 }],
        ]),
      ),
    };
    const seatLedger = {
      seatsOnDays: jest.fn().mockResolvedValue(
        new Map([
          ['line-old', new Map([['2026-11-21', 2]])],
          ['line-new', new Map([['2026-11-21', 3]])],
        ]),
      ),
    };

    const gate = {
      isBound: () => true,
      get: () => ({ reservedForRequestLots: jest.fn().mockResolvedValue(new Map()) }),
    } as unknown as GrantRequestGateHook;

    const service = new SharedPoolService(
      catalog as unknown as CatalogApi,
      capacityRepo as unknown as SharedPoolCapacityRepo,
      {} as unknown as SharedPoolAvoidedCostRepo,
      seatLedger as unknown as SeatLedgerApi,
      {
        accountLotCandidates: jest.fn().mockResolvedValue([]),
        chooseAccountLot: jest.fn(),
      } as unknown as LicenseLotStockApi,
      gate,
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );

    const chosen = await service.chooseLine(tx, {
      planId: 'plan-1',
      provisioningType: 'K2',
      today: '2026-11-21',
    });

    expect(chosen).toBe('sub-new');
  });

  it('P13a W3-17: K1 skips closed/legacy K1 subscriptions in chooseLine and stockOf', async () => {
    const getGrantableSubscriptions = jest.fn();
    const service = new SharedPoolService(
      { getGrantableSubscriptions } as unknown as CatalogApi,
      {} as unknown as SharedPoolCapacityRepo,
      {} as unknown as SharedPoolAvoidedCostRepo,
      {} as unknown as SeatLedgerApi,
      {
        accountLotCandidates: jest.fn().mockResolvedValue([]),
        chooseAccountLot: jest.fn(),
      } as unknown as LicenseLotStockApi,
      { isBound: () => true, get: () => ({ reservedForRequestLots: jest.fn() }) } as unknown as GrantRequestGateHook,
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );

    expect(await service.chooseLine(tx, { planId: 'plan-k1', provisioningType: 'K1', today: '2026-11-21' })).toBeNull();
    const stock = await service.stockOf(tx, 'plan-k1', '2026-11-21', 'K1');
    expect(stock.free).toBe(0);
    expect(stock.freeSubscriptionIds).toEqual([]);
    expect(getGrantableSubscriptions).not.toHaveBeenCalled();
  });

  it('chosenLinesOfPlans resolves the chosen line per plan in batch', async () => {
    const catalog = {
      getGrantableSubscriptionsOfPlans: jest.fn().mockResolvedValue(
        new Map([
          [
            'plan-1',
            [
              {
                subscriptionId: 'sub-full',
                workspaceId: null,
                subscriptionLineId: 'line-full',
                lineCreatedAt: new Date('2026-01-01T00:00:00.000Z'),
                purchasedQuantity: 2,
                isPrimaryForPlan: false,
              },
              {
                subscriptionId: 'sub-free',
                workspaceId: null,
                subscriptionLineId: 'line-free',
                lineCreatedAt: new Date('2026-06-01T00:00:00.000Z'),
                purchasedQuantity: 5,
                isPrimaryForPlan: false,
              },
            ],
          ],
        ]),
      ),
    };
    const capacityRepo = {
      endingAmong: jest.fn().mockResolvedValue(new Set()),
      occupancyOfPlanPairs: jest.fn().mockResolvedValue(
        new Map([
          ['sub-full:plan-1', { occupied: 2, inRevocation: 0 }],
          ['sub-free:plan-1', { occupied: 1, inRevocation: 0 }],
        ]),
      ),
    };
    const seatLedger = {
      seatsOnDays: jest.fn().mockResolvedValue(
        new Map([
          ['line-full', new Map([['2026-11-21', 2]])],
          ['line-free', new Map([['2026-11-21', 5]])],
        ]),
      ),
    };
    const gate = {
      isBound: () => true,
      get: () => ({ reservedForRequestLots: jest.fn().mockResolvedValue(new Map()) }),
    } as unknown as GrantRequestGateHook;

    const service = new SharedPoolService(
      catalog as unknown as CatalogApi,
      capacityRepo as unknown as SharedPoolCapacityRepo,
      {} as unknown as SharedPoolAvoidedCostRepo,
      seatLedger as unknown as SeatLedgerApi,
      {
        accountLotCandidates: jest.fn().mockResolvedValue([]),
        chooseAccountLot: jest.fn(),
      } as unknown as LicenseLotStockApi,
      gate,
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );

    const chosen = await service.chosenLinesOfPlans(['plan-1'], '2026-11-21', tx);

    expect(chosen.get('plan-1')).toEqual({ subscriptionId: 'sub-free', subscriptionLineId: 'line-free' });
  });
});
