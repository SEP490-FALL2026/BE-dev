import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotReservedForRequestError } from '../../catalog/public/catalog.errors';
import type { LicenseLotStockApi } from '../../catalog/public/license-lot-stock.api';
import type { WorkspaceApi } from '../../catalog/public/workspace.api';
import type { GrantRequestGateHook } from '../public/licensing.extension-points';
import type { SharedPoolAvoidedCostRepo } from './shared-pool-avoided-cost.repo';
import type { SharedPoolCapacityRepo } from './shared-pool-capacity.repo';
import { SharedPoolService } from './shared-pool.service';
import type { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import type { SharedPoolPendingRepo } from './shared-pool-pending.repo';

describe('SharedPoolService K4 lots', () => {
  const tx = { kind: 'tx' } as unknown as DbTx;

  it('W3-24: K4 chooseLine selects lot via LicenseLotStockApi and throws LicenseLotReservedForRequestError on F11', async () => {
    const lotStock = {
      accountLotCandidates: jest.fn().mockResolvedValue([
        {
          id: 'lot-duc',
          purchasedOn: '2027-04-01',
          licenseCount: 3,
          unitPriceMinor: 12_000_000n,
          purpose: 'REQUEST',
          requestId: 'req-duc',
          legacySubscriptionId: null,
          free: 1,
          keysInStore: 1,
          openTasksWithoutKey: 0,
          grantable: 1,
          excessGrantable: 0,
        },
      ]),
      chooseAccountLot: jest.fn().mockResolvedValue({
        kind: 'RESERVED_FOR_REQUEST',
        lot: { id: 'lot-duc' },
      }),
    } as unknown as LicenseLotStockApi;
    const gate = {
      isBound: () => true,
      get: () => ({
        reservedForRequestLots: jest
          .fn()
          .mockResolvedValue(new Map([['lot-duc', { beneficiaries: 1, chargedExcess: 2 }]])),
      }),
    } as unknown as GrantRequestGateHook;

    const service = k4PoolService(lotStock, gate);

    await expect(
      service.chooseLine(tx, {
        planId: 'plan-cad',
        provisioningType: 'K4',
        today: '2027-04-10',
        requestId: 'req-minh',
      }),
    ).rejects.toBeInstanceOf(LicenseLotReservedForRequestError);
  });

  const k4PoolService = (lotStock: LicenseLotStockApi, gate: GrantRequestGateHook) =>
    new SharedPoolService(
      {} as unknown as CatalogApi,
      {} as unknown as SharedPoolCapacityRepo,
      {} as unknown as SharedPoolAvoidedCostRepo,
      {} as unknown as SeatLedgerApi,
      lotStock,
      gate,
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );

  it('F-17: K4 chooseLine takes purchase path (returns null) on RESERVED_FOR_REQUEST when allowPurchase is true', async () => {
    const lotStock = {
      accountLotCandidates: jest.fn().mockResolvedValue([
        {
          id: 'lot-duc',
          purchasedOn: '2027-04-01',
          licenseCount: 3,
          unitPriceMinor: 12_000_000n,
          purpose: 'REQUEST',
          requestId: 'req-duc',
          legacySubscriptionId: null,
          free: 1,
          keysInStore: 1,
          openTasksWithoutKey: 0,
          grantable: 1,
          excessGrantable: 0,
        },
      ]),
      chooseAccountLot: jest.fn().mockResolvedValue({
        kind: 'RESERVED_FOR_REQUEST',
        lot: { id: 'lot-duc' },
      }),
    } as unknown as LicenseLotStockApi;
    const gate = {
      isBound: () => true,
      get: () => ({
        reservedForRequestLots: jest
          .fn()
          .mockResolvedValue(new Map([['lot-duc', { beneficiaries: 1, chargedExcess: 2 }]])),
      }),
    } as unknown as GrantRequestGateHook;

    const service = k4PoolService(lotStock, gate);

    await expect(
      service.chooseLine(tx, {
        planId: 'plan-cad',
        provisioningType: 'K4',
        today: '2027-04-10',
        requestId: 'req-minh',
        allowPurchase: true,
      }),
    ).resolves.toBeNull();
  });

  it('F-17: assertK4LotGrantable throws LicenseLotReservedForRequestError when named REQUEST lot has excessGrantable <= 0 and loads all REQUEST lot reservations', async () => {
    const lot = (id: string, requestId: string, licenseCount: number, purchasedOn: string) => ({
      id,
      purchasedOn,
      licenseCount,
      unitPriceMinor: 12_000_000n,
      purpose: 'REQUEST' as const,
      requestId,
      legacySubscriptionId: null,
      free: licenseCount,
      keysInStore: licenseCount,
      openTasksWithoutKey: 1,
      beneficiaries: 2,
      chargedExcess: 0,
      grantable: licenseCount - 1,
      excessGrantable: 0,
    });
    const reservedForRequestLots = jest.fn().mockResolvedValue(
      new Map([
        ['lot-older', { beneficiaries: 2, chargedExcess: 0 }],
        ['lot-duc', { beneficiaries: 2, chargedExcess: 0 }],
      ]),
    );
    const lotStock = {
      accountLotCandidates: jest
        .fn()
        .mockResolvedValue([
          lot('lot-older', 'req-older', 3, '2027-03-01'),
          lot('lot-duc', 'req-duc', 2, '2027-04-01'),
        ]),
    } as unknown as LicenseLotStockApi;
    const gate = {
      isBound: () => true,
      get: () => ({ reservedForRequestLots }),
    } as unknown as GrantRequestGateHook;

    const service = k4PoolService(lotStock, gate);

    await expect(
      service.assertK4LotGrantable(tx, {
        planId: 'plan-cad',
        lotId: 'lot-duc',
        requestId: 'req-minh',
        afterKeyAssigned: false,
      }),
    ).rejects.toBeInstanceOf(LicenseLotReservedForRequestError);
    expect(reservedForRequestLots).toHaveBeenCalledWith(
      [
        { lotId: 'lot-older', requestId: 'req-older' },
        { lotId: 'lot-duc', requestId: 'req-duc' },
      ],
      tx,
    );

    const depleted = lotStock as unknown as { accountLotCandidates: jest.Mock };
    depleted.accountLotCandidates.mockResolvedValue([
      { ...lot('lot-duc', 'req-duc', 2, '2027-04-01'), grantable: 0, excessGrantable: 0 },
    ]);
    await expect(
      service.assertK4LotGrantable(tx, {
        planId: 'plan-cad',
        lotId: 'lot-duc',
        requestId: 'req-minh',
        afterKeyAssigned: true,
      }),
    ).rejects.toBeInstanceOf(LicenseLotReservedForRequestError);
  });

  it('G-4: lotReservationsOf fails loudly when GrantRequestGateHook is unbound', async () => {
    const { GrantRequestGateHook: HookClass } = await import('../public/licensing.extension-points');
    const service = new SharedPoolService(
      {} as unknown as CatalogApi,
      {} as unknown as SharedPoolCapacityRepo,
      {} as unknown as SharedPoolAvoidedCostRepo,
      {} as unknown as SeatLedgerApi,
      {} as unknown as LicenseLotStockApi,
      new HookClass(),
      {} as WorkspaceApi,
      {} as SharedPoolPendingRepo,
    );
    const c = {
      id: 'lot-duc',
      purchasedOn: '2027-04-01',
      licenseCount: 3,
      unitPriceMinor: 12_000_000n,
      purpose: 'REQUEST' as const,
      requestId: 'req-duc',
      legacySubscriptionId: null,
      free: 1,
      keysInStore: 1,
      openTasksWithoutKey: 0,
      grantable: 1,
      excessGrantable: 2,
    };
    await expect(service.lotReservationsOf([c], tx)).rejects.toThrow('not bound');
  });
});
