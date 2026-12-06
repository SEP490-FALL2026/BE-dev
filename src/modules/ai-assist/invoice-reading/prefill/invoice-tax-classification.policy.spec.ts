import { classifyTaxes } from './invoice-tax-classification.policy';

describe('classifyTaxes (SPEC §3.5 / R3-I5)', () => {
  it('always marks every read tax line non-deductible with SAFE_DEFAULT and CHECK review', () => {
    const out = classifyTaxes([
      { label: 'Thuế GTGT 10%', ratePercent: '10', amountOriginal: '1000000', amountVnd: '1000000' },
      { label: 'GST', ratePercent: '5', amountOriginal: '5.00', amountVnd: '131750' },
    ]);
    expect(out).toEqual([
      {
        label: 'Thuế GTGT 10%',
        ratePercent: '10',
        amountOriginal: '1000000',
        amountVnd: '1000000',
        deductible: false,
        basis: 'SAFE_DEFAULT',
        review: 'CHECK',
      },
      {
        label: 'GST',
        ratePercent: '5',
        amountOriginal: '5.00',
        amountVnd: '131750',
        deductible: false,
        basis: 'SAFE_DEFAULT',
        review: 'CHECK',
      },
    ]);
  });

  it('returns an empty list when no tax lines are present', () => {
    expect(classifyTaxes([])).toEqual([]);
  });
});
