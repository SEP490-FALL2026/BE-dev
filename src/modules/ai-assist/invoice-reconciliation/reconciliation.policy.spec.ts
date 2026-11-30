import { reconciliationOf } from './reconciliation.policy';

describe('reconciliationOf', () => {
  const source = {
    quantity: 3,
    expectedQuantity: 2,
    unitPriceOriginal: { amount: '10.00', currency: 'USD' },
    expectedUnitPriceOriginal: { amount: '10.00', currency: 'USD' },
    net: { amount: '750000', currency: 'VND' },
    committed: { amount: '720000', currency: 'VND' },
    deductibleTax: { amount: '75000', currency: 'VND' },
    nonDeductibleTax: { amount: '0', currency: 'VND' },
    issuedOn: '2026-11-29',
    serviceMonth: '2026-11',
    flags: ['NO_EXPECTED_AMOUNT'],
    quantityMismatch: true,
    unitPriceMismatch: false,
    netMismatch: false,
    documents: [],
  };

  it.each([
    ['quantity', 3, 2, true],
    ['unitPriceOriginal', { amount: '10.00', currency: 'USD' }, { amount: '10.00', currency: 'USD' }, false],
    ['net', { amount: '750000', currency: 'VND' }, { amount: '720000', currency: 'VND' }, false],
    ['deductibleTax', { amount: '75000', currency: 'VND' }, null, false],
    ['nonDeductibleTax', { amount: '0', currency: 'VND' }, null, false],
    ['issuedOn', '2026-11-29', null, false],
    ['serviceMonth', '2026-11', null, false],
  ])('returns the two rule columns for %s', (field, entered, approved, mismatch) => {
    expect(reconciliationOf(source, null).find((row) => row.field === field)).toEqual({
      field,
      entered,
      approved,
      mismatch,
      file: null,
      fileMismatch: false,
    });
  });

  it('uses the upstream K2 threshold result even with no commitment', () => {
    expect(reconciliationOf({ ...source, committed: null, netMismatch: true }, null)).toContainEqual({
      field: 'net',
      entered: { amount: '750000', currency: 'VND' },
      approved: null,
      mismatch: true,
      file: null,
      fileMismatch: false,
    });
  });
});
