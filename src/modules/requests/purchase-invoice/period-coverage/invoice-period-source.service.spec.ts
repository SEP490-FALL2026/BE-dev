import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { PurchaseInvoiceMissingPeriodsQueryService } from '../purchase-invoice-missing-periods-query.service';
import type { PurchaseInvoiceCoverageService } from './purchase-invoice-period-coverage.service';
import { InvoicePeriodSourceService } from './invoice-period-source.service';

describe('InvoicePeriodSourceService (T1a.7, F-4)', () => {
  const tx = { __tag: 'tx' } as unknown as DbTx;

  it('forwards unpaidPeriods, periodStates (keyed by invoicePeriodKeyOf), and unpaidLots with tx', async () => {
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
    const lots = [{ lotId: 'lot-1', planId: 'plan-k4', purchasedOn: '2026-11-01', dueOn: '2026-11-05' }];
    const unpaidPeriods = jest.fn().mockResolvedValue(unpaid);
    const periodStates = jest.fn().mockResolvedValue(statesMap);
    const unpaidLots = jest.fn().mockResolvedValue(lots);
    const missingPeriods = { unpaidPeriods, periodStates } as unknown as PurchaseInvoiceMissingPeriodsQueryService;
    const coverage = { unpaidLots } as unknown as PurchaseInvoiceCoverageService;

    const service = new InvoicePeriodSourceService(missingPeriods, coverage);

    expect(await service.unpaidPeriods(tx)).toEqual(unpaid);
    expect(unpaidPeriods).toHaveBeenCalledWith(tx);

    const keys = [{ kind: 'SUBSCRIPTION' as const, subjectId: 'sub-1', paymentDate: '2026-11-05' }];
    const states = await service.periodStates(keys, tx);
    expect(periodStates).toHaveBeenCalledWith(keys, tx);
    expect(states.get('SUBSCRIPTION:sub-1:2026-11-05')).toBe('UNPAID');

    expect(await service.unpaidLots('2026-11-10', tx)).toEqual(lots);
    expect(unpaidLots).toHaveBeenCalledWith('2026-11-10', tx);
  });
});
