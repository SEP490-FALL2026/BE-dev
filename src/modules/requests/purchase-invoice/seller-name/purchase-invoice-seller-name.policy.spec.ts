import { sellerNameMatches } from './purchase-invoice-seller-name.policy';

describe('sellerNameMatches (VD-H2b)', () => {
  it('VD-H2b matches after normalizing accents, punctuation, and legal-entity affixes', () => {
    expect(sellerNameMatches('OpenAI OpCo, LLC', 'OpenAI')).toBe(true);
    expect(sellerNameMatches('OpenAI Inc.', 'OpenAI LLC')).toBe(true);
    expect(sellerNameMatches('Công ty TNHH Zoom', 'ZOOM')).toBe(true);
    expect(sellerNameMatches('Canvas Labs', 'Canva')).toBe(false);
  });

  it('treats names containing only legal-entity terms or empty text as matching', () => {
    expect(sellerNameMatches('Figma, Inc.', 'Công ty TNHH')).toBe(true);
    expect(sellerNameMatches('   ', 'Canva')).toBe(true);
    expect(sellerNameMatches('Công ty Cổ phần FPT Software', 'Figma')).toBe(false);
  });
});
