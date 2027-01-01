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

  // Every legal term of SPEC H2 rule 3, written here apart from the code. Where one name keeps the term at the front and the other at the
  // end, the two match once the term is removed from either of them; the pair below with the same ending keeps names apart only if the term
  // is removed from both ends.
  it.each([
    'inc',
    'incorporated',
    'llc',
    'ltd',
    'limited',
    'co',
    'company',
    'joint stock company',
    'corp',
    'corporation',
    'jsc',
    'pte',
    'pty',
    'pbc',
    'plc',
    'gmbh',
    'công ty',
    'trách nhiệm hữu hạn',
    'tnhh',
    'một thành viên',
    'mtv',
    'cổ phần',
    'cp',
    'opco',
  ])('VD-H2m ignores the legal term "%s" at either end of a name', (term) => {
    expect(sellerNameMatches(`${term} Acme Cloud`, `Acme Cloud ${term}`)).toBe(true);
    expect(sellerNameMatches(`Acme Cloud ${term}`, `Beta Soft ${term}`)).toBe(false);
  });

  // The other name ends with a word of its own, so containment holds only when the whole term is cut off the end of the first name.
  it.each(['joint stock company', 'công ty', 'trách nhiệm hữu hạn', 'một thành viên', 'cổ phần'])(
    'VD-H2m removes the multi-word term "%s" from the end of a name',
    (term) => {
      expect(sellerNameMatches(`Acme Cloud ${term}`, 'Acme Cloud Software')).toBe(true);
    },
  );

  it('VD-H2m matches names that differ only by their legal-entity suffixes', () => {
    expect(sellerNameMatches('Acme Cloud Limited', 'Acme Cloud Plc')).toBe(true);
    expect(sellerNameMatches('Công ty TNHH Một thành viên Sao Mai', 'Công ty Cổ phần Sao Mai')).toBe(true);
  });
});
