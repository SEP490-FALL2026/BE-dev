import { fold, isUnaccented, matchesAccentedWord, normalizeApostrophes, stripMarks } from './text-fold.policy';

describe('AI text folding', () => {
  it.each([
    ['ＡＢＣ  Test\nText', false, 'abc test text'],
    ['du\u200byệt', false, 'duyệt'],
    ['du\u200byệt', true, 'du yệt'],
    ['оерасхуіѕј', false, 'oepacxyisj'],
  ] as const)('normalizes %s while preserving the requested separator handling', (input, separators, expected) => {
    expect(fold(input, separators)).toBe(expected);
  });

  it('strips Vietnamese marks only when asked, preserving the original fold for quote checks', () => {
    expect(fold('NÊN ĐƯỢC DUYỆT', false)).toBe('nên được duyệt');
    expect(stripMarks(fold('NÊN ĐƯỢC DUYỆT', false))).toBe('nen duoc duyet');
  });

  it('normalizes curly apostrophes and detects unaccented text consistently', () => {
    expect(normalizeApostrophes('An’s ‘Canva’')).toBe("An's 'Canva'");
    expect(isUnaccented('Em khong co Canva')).toBe(true);
    expect(isUnaccented('Em không có Canva')).toBe(false);
    expect(isUnaccented('Đang dùng')).toBe(false);
  });

  it('matches accented words strictly when text carries marks and plainly when unaccented', () => {
    const plain = /(?<![\p{L}\p{N}])(?:ngoai|tru)(?![\p{L}\p{N}])/u;
    const accented = /^(?:ngoài|trừ)(?![\p{L}\p{N}])/u;
    expect(matchesAccentedWord(plain, 'ngoài canva', false, accented)).toBe(true);
    expect(matchesAccentedWord(plain, 'đối ngoại canva', false, accented)).toBe(false);
    expect(matchesAccentedWord(plain, 'ngoai canva', true, accented)).toBe(true);
  });
});
