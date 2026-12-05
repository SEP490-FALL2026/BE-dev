import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import type { PurchaseInvoiceMissingPeriodsQueryService } from '../purchase-invoice-missing-periods-query.service';
import { InvoicePeriodSourceService } from './invoice-period-source.service';

describe('InvoicePeriodSourceService (T1a.7, F-4)', () => {
  const tx = { __tag: 'tx' } as unknown as DbTx;

  it('forwards unpaidPeriods, periodStates (keyed by invoicePeriodKeyOf), and listLotsPurchasedSince with tx', async () => {
    const unpaid = [
      {
        kind: 'SUBSCRIPTION' as const,
        subjectId: 'sub-1',
        paymentDate: '2026-11-05',
        planId: 'plan-1',
        departmentId: null,
        serviceMonth: '2026-11-01',
        months: 1,
        dueDate: '2026-11-11',
      },
    ];
    const statesMap = new Map([['SUBSCRIPTION:sub-1:2026-11-05', 'UNPAID' as const]]);
    const lots = [
      {
        id: 'lot-1',
        planId: 'plan-k4',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: 'it-1',
        purchasedOn: '2026-11-01',
      },
    ];
    const unpaidPeriods = jest.fn().mockResolvedValue(unpaid);
    const periodStates = jest.fn().mockResolvedValue(statesMap);
    const listLotsPurchasedSince = jest.fn().mockResolvedValue(lots);
    const missingPeriods = { unpaidPeriods, periodStates } as unknown as PurchaseInvoiceMissingPeriodsQueryService;
    const lotApi = { listLotsPurchasedSince } as unknown as LicenseLotApi;

    const service = new InvoicePeriodSourceService(missingPeriods, lotApi);

    expect(await service.unpaidPeriods(tx)).toEqual(unpaid);
    expect(unpaidPeriods).toHaveBeenCalledWith(tx);

    const keys = [{ kind: 'SUBSCRIPTION' as const, subjectId: 'sub-1', paymentDate: '2026-11-05' }];
    const states = await service.periodStates(keys, tx);
    expect(periodStates).toHaveBeenCalledWith(keys, tx);
    expect(states.get('SUBSCRIPTION:sub-1:2026-11-05')).toBe('UNPAID');

    expect(await service.listLotsPurchasedSince('2025-12-01', tx)).toEqual(lots);
    expect(listLotsPurchasedSince).toHaveBeenCalledWith('2025-12-01', tx);
  });
});
