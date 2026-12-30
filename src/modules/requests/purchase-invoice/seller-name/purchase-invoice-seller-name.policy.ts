const LEGAL_TERMS: readonly (readonly string[])[] = [
  ['trach', 'nhiem', 'huu', 'han'],
  ['joint', 'stock', 'company'],
  ['mot', 'thanh', 'vien'],
  ['cong', 'ty'],
  ['co', 'phan'],
  ['incorporated'],
  ['corporation'],
  ['limited'],
  ['company'],
  ['tnhh'],
  ['corp'],
  ['gmbh'],
  ['opco'],
  ['inc'],
  ['llc'],
  ['ltd'],
  ['jsc'],
  ['pte'],
  ['pty'],
  ['pbc'],
  ['plc'],
  ['mtv'],
  ['co'],
  ['cp'],
];

function normalizeTokens(raw: string): string[] {
  const tokens = raw
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let changed = true;
  while (changed && tokens.length > 0) {
    changed = false;
    for (const term of LEGAL_TERMS) {
      if (tokens.length < term.length) continue;
      if (term.every((word, i) => tokens[i] === word)) {
        tokens.splice(0, term.length);
        changed = true;
        break;
      }
      const start = tokens.length - term.length;
      if (term.every((word, i) => tokens[start + i] === word)) {
        tokens.splice(start, term.length);
        changed = true;
        break;
      }
    }
  }
  return tokens;
}

function containsTokenSequence(haystack: readonly string[], needle: readonly string[]): boolean {
  for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    if (needle.every((word, j) => haystack[i + j] === word)) return true;
  }
  return false;
}

/**
 * Compares the invoice seller name against the vendor name after folding accents, punctuation,
 * and leading/trailing legal-entity terms (SPEC H2). Empty normalized names are treated as matching.
 */
export function sellerNameMatches(seller: string, vendor: string): boolean {
  const a = normalizeTokens(seller);
  const b = normalizeTokens(vendor);
  if (a.length === 0 || b.length === 0) return true;
  return a.length >= b.length ? containsTokenSequence(a, b) : containsTokenSequence(b, a);
}
