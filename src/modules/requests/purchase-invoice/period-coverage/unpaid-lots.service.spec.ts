import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { PurchaseInvoiceCoverageRepo } from './purchase-invoice-period-coverage.repo';
import { lotInvoiceStateOf, UnpaidLotsService } from './unpaid-lots.service';

describe('UnpaidLotsService & lotInvoiceStateOf (H1)', () => {
  const tx = { __tag: 'tx' } as unknown as DbTx;

  it('lotInvoiceStateOf checks missing -> covered -> free (0) -> unpaid in order', () => {
    expect(lotInvoiceStateOf(undefined, false)).toBe('NOT_OWED');
    expect(lotInvoiceStateOf(undefined, true)).toBe('NOT_OWED');
    expect(lotInvoiceStateOf({ unitPriceMinor: 0n }, true)).toBe('COVERED');
    expect(lotInvoiceStateOf({ unitPriceMinor: 1000n }, true)).toBe('COVERED');
    expect(lotInvoiceStateOf({ unitPriceMinor: 0n }, false)).toBe('NOT_OWED');
    expect(lotInvoiceStateOf({ unitPriceMinor: 1000n }, false)).toBe('UNPAID');
  });

  it('unpaidLots filters 12m lookback <= today, excludes 0-price & covered lots, and computes dueOn with holidays', async () => {
    const listLotsPurchasedSince = jest.fn().mockResolvedValue([
      {
        id: 'lot-paid',
        planId: 'p1',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it1',
        purchasedOn: '2026-12-07',
      },
      {
        id: 'lot-free',
        planId: 'p1',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it1',
        purchasedOn: '2026-12-07',
      },
      {
        id: 'lot-cov',
        planId: 'p1',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it1',
        purchasedOn: '2026-12-07',
      },
      {
        id: 'lot-future',
        planId: 'p1',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it1',
        purchasedOn: '2026-12-10',
      },
    ]);
    const findLotsByIds = jest.fn().mockResolvedValue(
      new Map([
        ['lot-paid', { id: 'lot-paid', purpose: 'STOCK', requestId: null, unitPriceMinor: 1_000_000n }],
        ['lot-free', { id: 'lot-free', purpose: 'STOCK', requestId: null, unitPriceMinor: 0n }],
        ['lot-cov', { id: 'lot-cov', purpose: 'STOCK', requestId: null, unitPriceMinor: 500_000n }],
      ]),
    );
    const coveredLotIds = jest.fn().mockResolvedValue(new Set(['lot-cov']));
    const getNonWorkingDates = jest.fn().mockResolvedValue(new Set(['2026-12-09']));

    const service = new UnpaidLotsService(
      { coveredLotIds } as unknown as PurchaseInvoiceCoverageRepo,
      { listLotsPurchasedSince, findLotsByIds } as unknown as LicenseLotApi,
      { getNonWorkingDates } as unknown as OperatingParametersApi,
    );

    const unpaid = await service.unpaidLots('2026-12-07', tx);

    expect(listLotsPurchasedSince).toHaveBeenCalledWith('2025-12-07', tx);
    expect(unpaid).toEqual([{ lotId: 'lot-paid', planId: 'p1', purchasedOn: '2026-12-07', dueOn: '2026-12-14' }]);
  });
});
