import { taxLabelOf } from './invoice-tax-label.policy';

describe('tax label display normalization', () => {
  it.each([
    ['Tax (8.25%):', '8.25', 'Tax'],
    ['VAT, 20%', '20', 'VAT'],
    ['GST at 18%', '18', 'GST'],
    ['incl. GST 5%', '5', 'incl. GST'],
    ['VAT 10', '21', 'VAT 10'],
  ])('normalizes %s without altering review status', (value, rate, expected) => {
    expect(
      taxLabelOf({ status: 'NEEDS_CHECK', reason: 'OCR', value }, { value: rate }, (text) => String(Number(text))),
    ).toEqual({ status: 'NEEDS_CHECK', reason: 'OCR', value: expected });
  });
});
