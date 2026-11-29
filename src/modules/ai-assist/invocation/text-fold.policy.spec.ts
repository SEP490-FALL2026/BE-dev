import { fold, stripMarks } from './text-fold.policy';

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
});
