import { CurrencyNotSupportedError } from '../../../core/money/money.errors';
import { VendorTaxService } from './vendor-tax.service';

/**
 * The estimate route of a vendor (US-12-09). A vendor with no tax profile is not estimated (Owner 02/12/2026, replaces
 * part of `QĐ-60b`): the answer has no group, no lines and zero tax, and the estimated cost equals `netAmount` (Owner 03/12/2026); a vendor with a profile is estimated as before.
 */
describe('VendorTaxService', () => {
  const finance = {
    parseMoney: jest.fn(),
    findCurrency: jest.fn(),
    estimateTax: jest.fn(),
    taxProfileOf: jest.fn(),
  };
  const vendors = { require: jest.fn() };
  const service = new VendorTaxService(vendors as never, finance as never);

  beforeEach(() => {
    jest.resetAllMocks();
    vendors.require.mockResolvedValue(undefined);
    finance.parseMoney.mockResolvedValue({ amountMinor: 100_000n, currency: 'VND' });
    finance.findCurrency.mockResolvedValue({ code: 'VND', minorUnit: 0 });
  });

  it('estimates by the profile: group, amounts and one line per tax with the payer of the group', async () => {
    finance.estimateTax.mockResolvedValue({
      basis: 'PROFILE',
      group: 'T2',
      lines: [
        { taxType: 'GTGT', rateBp: 1000, deductible: true, taxMinor: 10_000n },
        { taxType: 'TNDN nhà thầu', rateBp: 500, deductible: false, taxMinor: 5_000n },
      ],
      taxMinor: 15_000n,
      deductibleMinor: 10_000n,
      nonDeductibleMinor: 5_000n,
      estimatedCostMinor: 105_000n,
    });

    await expect(service.estimate('v-1', { netAmount: '100000', currency: 'VND' })).resolves.toEqual({
      basis: 'PROFILE',
      label: 'ESTIMATE',
      group: 'T2',
      currency: 'VND',
      netAmount: '100000',
      taxAmount: '15000',
      deductibleTaxAmount: '10000',
      nonDeductibleTaxAmount: '5000',
      estimatedCost: '105000',
      lines: [
        { taxType: 'GTGT', ratePercent: '10', deductible: true, payer: 'BUYER_REMITS', taxAmount: '10000' },
        { taxType: 'TNDN nhà thầu', ratePercent: '5', deductible: false, payer: 'BUYER_REMITS', taxAmount: '5000' },
      ],
    });
  });

  it('answers NO_PROFILE with zero tax: group null, no lines, every tax amount 0 and the estimated cost equals netAmount', async () => {
    finance.estimateTax.mockResolvedValue({
      basis: 'NO_PROFILE',
      group: null,
      lines: [],
      taxMinor: 0n,
      deductibleMinor: 0n,
      nonDeductibleMinor: 0n,
      estimatedCostMinor: 100000n,
    });

    await expect(service.estimate('v-1', { netAmount: '100000', currency: 'VND' })).resolves.toEqual({
      basis: 'NO_PROFILE',
      label: 'NO_PROFILE',
      group: null,
      currency: 'VND',
      netAmount: '100000',
      taxAmount: '0',
      deductibleTaxAmount: '0',
      nonDeductibleTaxAmount: '0',
      estimatedCost: '100000',
      lines: [],
    });
  });

  it('keeps the error of an unsupported currency, estimating nothing', async () => {
    finance.findCurrency.mockResolvedValue(null);

    await expect(service.estimate('v-1', { netAmount: '100000', currency: 'XXX' })).rejects.toBeInstanceOf(
      CurrencyNotSupportedError,
    );
    expect(finance.estimateTax).not.toHaveBeenCalled();
  });

  it('gets the profile status with no default profile beside it', async () => {
    finance.taxProfileOf.mockResolvedValue({ status: 'MISSING', profile: null });

    const view = await service.get('v-1');

    expect(view).toEqual({ vendorId: 'v-1', status: 'MISSING', profile: null });
    expect(view).not.toHaveProperty('defaultProfile');
  });
});
