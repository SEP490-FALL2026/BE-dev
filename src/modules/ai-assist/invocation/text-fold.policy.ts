/** Cyrillic look-alikes are folded too, so hidden format characters and homoglyphs cannot bypass text checks. */
const CONFUSABLES: Readonly<Record<string, string>> = {
  о: 'o',
  е: 'e',
  а: 'a',
  р: 'p',
  с: 'c',
  х: 'x',
  у: 'y',
  і: 'i',
  ѕ: 's',
  ј: 'j',
  т: 't',
};
const CONFUSABLE = new RegExp(`[${Object.keys(CONFUSABLES).join('')}]`, 'gu');

export function fold(text: string, separators: boolean): string {
  return text
    .normalize('NFKC')
    .replace(/[\uFE00-\uFE0F]/gu, '')
    .replace(/\p{Cf}/gu, separators ? ' ' : '')
    .replace(/\s+/gu, ' ')
    .toLowerCase()
    .replace(CONFUSABLE, (letter) => CONFUSABLES[letter] ?? letter);
}

export const stripMarks = (folded: string): string =>
  folded
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/đ/gu, 'd');

export const normalizeApostrophes = (text: string): string => text.replace(/[‘’]/gu, "'");

export function isUnaccented(text: string): boolean {
  const folded = fold(text, true);
  return stripMarks(folded) === folded;
}

export function matchesAccentedWord(plainPattern: RegExp, marked: string, plain: boolean, accented: RegExp): boolean {
  const clean = marked.normalize('NFKC').replace(/\p{Mn}/gu, '');
  const norm = stripMarks(clean);
  if (plain) return plainPattern.test(norm);
  if (clean.length !== norm.length) return false;
  for (const match of norm.matchAll(new RegExp(plainPattern.source, 'gu'))) {
    if (accented.test(clean.slice(match.index, match.index + match[0].length))) return true;
  }
  return false;
}

export const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
