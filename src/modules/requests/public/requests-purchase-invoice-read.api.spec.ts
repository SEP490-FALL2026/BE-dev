import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { FinanceApi } from '../../finance/public/finance.api';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { PurchaseInvoicePlanService } from '../purchase-invoice/purchase-invoice-plan.service';
import { PurchaseInvoiceRepo } from '../purchase-invoice/purchase-invoice.repo';
import { RequestsPurchaseInvoiceReadApi } from './requests-purchase-invoice-read.api';

describe('RequestsPurchaseInvoiceReadApi', () => {
  const invoice = {
    id: 'invoice',
    requestId: 'request',
    linkKind: 'REQUEST',
    state: 'SUBMITTED',
    quantity: 3,
    expectedQuantity: 2,
    unitPriceOriginalMinor: 1234n,
    unitPriceOriginalCurrency: 'USD',
    expectedUnitPriceOriginalMinor: 1234n,
    expectedUnitPriceOriginalCurrency: 'USD',
    netMinor: 1050n,
    deductibleTaxMinor: 12n,
    nonDeductibleTaxMinor: 0n,
    issuedOn: new Date('2026-11-29'),
    serviceMonth: new Date('2026-12-01'),
    flags: ['OVER_APPROVED'],
    matchResult: 'PRICE_QUANTITY_EXCEPTION',
  };

  function setup(override: Partial<typeof invoice> = {}) {
    const find = jest.fn().mockResolvedValue({ ...invoice, ...override });
    const committedByRequests = jest.fn().mockResolvedValue([
      { requestId: 'request', amountMinor: 4000n, currency: 'VND', year: 2025 },
      { requestId: 'request', amountMinor: 3000n, currency: 'VND', year: 2026 },
    ]);
    const findCurrency = jest.fn().mockResolvedValue({ minorUnit: 2 });
    const api = new RequestsPurchaseInvoiceReadApi(
      { find, documentsOf: jest.fn().mockResolvedValue(new Map()) } as unknown as PurchaseInvoiceRepo,
      { committedByRequests } as unknown as BudgetsApi,
      { findCurrency } as unknown as FinanceApi,
      {
        poolExpectationFactsOf: jest.fn().mockResolvedValue({
          isK2: true,
          source: { kind: 'SUBSCRIPTION', billingCycle: 'MONTHLY', purchasedQuantity: 1, monthlyPriceMinor: 1000n },
        }),
      } as unknown as PurchaseInvoicePlanService,
      { getValue: jest.fn().mockResolvedValue(5) } as unknown as OperatingParametersApi,
      { getPurchaseFacts: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionPeriodApi,
      { findLot: jest.fn().mockResolvedValue(null) } as unknown as LicenseLotApi,
    );
    return { api, find, findCurrency, committedByRequests };
  }

  it('returns null for an unknown invoice before looking up commitments', async () => {
    const { api, find, committedByRequests } = setup();
    find.mockResolvedValueOnce(null);
    await expect(api.reconciliationSource('missing')).resolves.toBeNull();
    expect(committedByRequests).not.toHaveBeenCalled();
  });

  it.each([
    [1050n, false],
    [1051n, true],
    [949n, true],
  ])('uses the existing K2 threshold at net amount %s', async (netMinor, netMismatch) => {
    const { api } = setup({ netMinor });
    await expect(api.reconciliationSource('invoice')).resolves.toMatchObject({
      committed: { amount: '3000', currency: 'VND' },
      unitPriceOriginal: { amount: '12.34', currency: 'USD' },
      quantityMismatch: true,
      unitPriceMismatch: false,
      netMismatch,
      serviceMonth: '2026-12',
      flags: ['OVER_APPROVED'],
    });
  });

  it.each(['SUBSCRIPTION', 'LICENSE_LOT'])('has no commitment amount for a %s invoice', async (linkKind) => {
    const { api, committedByRequests } = setup({ linkKind });
    await expect(api.reconciliationSource('invoice')).resolves.toMatchObject({
      expectedQuantity: 2,
      committed: null,
    });
    expect(committedByRequests).not.toHaveBeenCalled();
  });

  it('fails if the original currency has no minor unit definition', async () => {
    const { api, findCurrency } = setup();
    findCurrency.mockResolvedValue(null);
    await expect(api.reconciliationSource('invoice')).rejects.toThrow('USD');
  });
});
