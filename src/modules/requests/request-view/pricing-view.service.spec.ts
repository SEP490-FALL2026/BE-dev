import type { PricingRecord } from '../access-request/access-request.types';
import { PricingViewService } from './pricing-view.service';

/**
 * The tax estimate block of a request (`FR-5.13`, `QĐ-60a`). A vendor with no tax profile is not estimated (Owner
 * 02/12/2026, replaces part of `QĐ-60b`): the block has no group, zero tax and the estimated cost and the total payable equal to the price before tax (Owner 03/12/2026).
 */
describe('PricingViewService.costEstimate', () => {
  const dong = (amountMinor: bigint) => ({ amountMinor, currency: 'VND' });
  const pricing = (over: Partial<PricingRecord> = {}): PricingRecord => ({
    status: 'PRICED',
    missingReason: null,
    kind: 'RECURRING',
    expectedEndDate: null,
    amountMonths: 1,
    budgetYear: 2026,
    amount: dong(1_000_000n),
    unitPrice: dong(1_000_000n),
    billingCycle: 'MONTHLY',
    nextYearAmount: null,
    ...over,
  });
  const estimateTax = jest.fn();
  const service = new PricingViewService(
    { estimateTax, findCurrency: jest.fn(() => Promise.resolve({ minorUnit: 0 })) } as never,
    { getVendorChargeContext: jest.fn().mockResolvedValue(null) } as never,
  );

  beforeEach(() => estimateTax.mockReset());

  it('estimates by the profile: VAT 10% deductible and CIT 5% not deductible on 1.000.000 giving the six numbers', async () => {
    estimateTax.mockResolvedValue({
      basis: 'PROFILE',
      group: 'T2',
      lines: [],
      taxMinor: 150_000n,
      deductibleMinor: 100_000n,
      nonDeductibleMinor: 50_000n,
      estimatedCostMinor: 1_050_000n,
    });

    await expect(service.costEstimate(pricing(), 'vendor-1')).resolves.toEqual({
      label: 'ESTIMATE',
      basis: 'PROFILE',
      taxGroup: 'T2',
      preTax: { amount: '1000000', currency: 'VND' },
      tax: { amount: '150000', currency: 'VND' },
      deductibleTax: { amount: '100000', currency: 'VND' },
      nonDeductibleTax: { amount: '50000', currency: 'VND' },
      estimatedCost: { amount: '1050000', currency: 'VND' },
      totalPayable: { amount: '1150000', currency: 'VND' },
    });
  });

  it('answers NO_PROFILE with the group null and zero tax, the estimated cost and the total payable equal to the price when the vendor has no profile', async () => {
    estimateTax.mockResolvedValue({
      basis: 'NO_PROFILE',
      group: null,
      lines: [],
      taxMinor: 0n,
      deductibleMinor: 0n,
      nonDeductibleMinor: 0n,
      estimatedCostMinor: 1000000n,
    });

    await expect(service.costEstimate(pricing(), 'vendor-1')).resolves.toEqual({
      label: 'NO_PROFILE',
      basis: 'NO_PROFILE',
      taxGroup: null,
      preTax: { amount: '1000000', currency: 'VND' },
      tax: { amount: '0', currency: 'VND' },
      deductibleTax: { amount: '0', currency: 'VND' },
      nonDeductibleTax: { amount: '0', currency: 'VND' },
      estimatedCost: { amount: '1000000', currency: 'VND' },
      totalPayable: { amount: '1000000', currency: 'VND' },
    });
  });

  const zeroMoney = { amount: '0', currency: 'VND' };

  it('answers NO_PRICE with every amount 0, without asking finance, when the request has no price yet', async () => {
    await expect(service.costEstimate(pricing({ status: 'MISSING', amount: null }), 'vendor-1')).resolves.toEqual({
      label: 'NO_PRICE',
      basis: 'NO_PRICE',
      taxGroup: null,
      preTax: zeroMoney,
      tax: zeroMoney,
      deductibleTax: zeroMoney,
      nonDeductibleTax: zeroMoney,
      estimatedCost: zeroMoney,
      totalPayable: zeroMoney,
    });
    expect(estimateTax).not.toHaveBeenCalled();
  });

  it('answers NOT_APPLICABLE with every amount 0, without asking finance, for internal software', async () => {
    await expect(service.costEstimate(pricing({ status: 'NOT_APPLICABLE', amount: null }), null)).resolves.toEqual({
      label: 'NOT_APPLICABLE',
      basis: 'NOT_APPLICABLE',
      taxGroup: null,
      preTax: zeroMoney,
      tax: zeroMoney,
      deductibleTax: zeroMoney,
      nonDeductibleTax: zeroMoney,
      estimatedCost: zeroMoney,
      totalPayable: zeroMoney,
    });
    expect(estimateTax).not.toHaveBeenCalled();
  });

  it('answers NO_PROFILE with the real preTax and zero tax, without asking finance, when a priced request has no vendor', async () => {
    await expect(service.costEstimate(pricing(), null)).resolves.toEqual({
      label: 'NO_PROFILE',
      basis: 'NO_PROFILE',
      taxGroup: null,
      preTax: { amount: '1000000', currency: 'VND' },
      tax: zeroMoney,
      deductibleTax: zeroMoney,
      nonDeductibleTax: zeroMoney,
      estimatedCost: { amount: '1000000', currency: 'VND' },
      totalPayable: { amount: '1000000', currency: 'VND' },
    });
    expect(estimateTax).not.toHaveBeenCalled();
  });

  it('VD-S9k forwards startDate from poolStock.getVendorChargeContext to vendorChargeUntilRenewalOf', async () => {
    const viewSvc = new PricingViewService(
      { estimateTax, findCurrency: jest.fn(() => Promise.resolve({ minorUnit: 0 })) } as never,
      {
        getVendorChargeContext: jest.fn().mockResolvedValue({
          today: '2026-12-20',
          free: 0,
          commitmentTermMonths: 12,
          billingCycle: 'MONTHLY',
          startDate: '2026-11-05',
          renewalDate: null,
          endDate: null,
          monthlyUnitPriceMinor: 310_000n,
          minimumSeats: null,
          seatsToday: 5,
        }),
      } as never,
    );
    await expect(viewSvc.vendorChargeUntilRenewalOf('plan-1')).resolves.toEqual({
      until: '2027-01-05',
      amount: { amount: '160000', currency: 'VND' },
      mode: 'MONTHLY',
    });
  });
});
