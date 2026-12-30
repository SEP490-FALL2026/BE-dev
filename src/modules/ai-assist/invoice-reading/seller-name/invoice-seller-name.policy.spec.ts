import { sellerNameField } from './invoice-seller-name.policy';

describe('sellerNameField (H2)', () => {
  it('verifies a verbatim seller name from PDF_TEXT', () => {
    expect(sellerNameField({ text: 'Figma, Inc.' }, 'Seller: Figma, Inc.\nTotal: 100', 'PDF_TEXT')).toEqual({
      status: 'VERIFIED',
      value: 'Figma, Inc.',
    });
  });

  it('flags non-verbatim seller name as NEEDS_CHECK NOT_VERBATIM', () => {
    expect(sellerNameField({ text: 'Canva Pty Ltd' }, 'Seller: Figma, Inc.', 'PDF_TEXT')).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
      reason: 'NOT_VERBATIM',
    });
  });

  it('returns NOT_FOUND when AI did not return a seller name', () => {
    expect(sellerNameField(null, 'Seller: Figma, Inc.', 'PDF_TEXT')).toEqual({
      status: 'NOT_FOUND',
      value: null,
    });
  });

  it('downgrades verbatim OCR seller name to NEEDS_CHECK OCR', () => {
    expect(sellerNameField({ text: 'Figma, Inc.' }, 'Seller: Figma, Inc.', 'OCR')).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Figma, Inc.',
      reason: 'OCR',
    });
  });
});
