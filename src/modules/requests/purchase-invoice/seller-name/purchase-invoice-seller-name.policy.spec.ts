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

  it('VD-H2h matches extended legal-entity affixes while keeping distinct names apart', () => {
    expect(sellerNameMatches('Atlassian Pty Ltd', 'Atlassian Corporation')).toBe(true);
    expect(sellerNameMatches('Anthropic Ireland, Limited', 'Anthropic, PBC')).toBe(true);
    expect(sellerNameMatches('MISA Joint Stock Company', 'MISA JSC')).toBe(true);
    expect(sellerNameMatches('Công ty TNHH MTV Phần mềm FPT', 'Công ty Trách nhiệm hữu hạn Phần mềm FPT')).toBe(true);
    expect(sellerNameMatches('Microsoft Ireland Operations Limited', 'Microsoft Corporation')).toBe(true);
    expect(sellerNameMatches('FPT Software', 'Figma')).toBe(false);
    expect(sellerNameMatches('Zoom Communications', 'Zoom Video Communications')).toBe(false);
  });
});
