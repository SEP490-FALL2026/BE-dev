import { amountCell, cellText, formulaCell, integerCell, normalizeLabel, positiveIntegerCell } from './cells';

describe('spreadsheet cells (C-27)', () => {
  it('reads numbers and grouped integer text without accepting decimals or mixed separators', () => {
    expect(integerCell(0)).toBe(0n);
    expect(integerCell('12.345.678')).toBe(12_345_678n);
    expect(integerCell('12,345,678')).toBe(12_345_678n);
    expect(integerCell('12.345,678')).toBeNull();
    expect(integerCell(1.5)).toBeNull();
    expect(positiveIntegerCell(0)).toBeNull();
    expect(positiveIntegerCell('1')).toBe(1n);
  });

  it('uses calculated amounts only for formulas without cached results', () => {
    expect(formulaCell({ sharedFormula: 'A1' })).toBe(true);
    expect(amountCell({ formula: 'B1*C1' }, 5n)).toBe(5n);
    expect(amountCell({ formula: 'B1*C1', result: 0 }, 5n)).toBe(0n);
    expect(amountCell({ formula: 'B1*C1', result: '5' }, 5n)).toBeNull();
    expect(amountCell(null, 5n)).toBeNull();
  });

  it('reads rich text and formula results and normalizes label spacing and case', () => {
    expect(cellText({ richText: [{ text: 'Tổng' }, { text: ' cộng' }] })).toBe('Tổng cộng');
    expect(cellText({ formula: 'A1', result: 0 })).toBe('0');
    expect(cellText({ formula: 'A1' })).toBe('');
    expect(normalizeLabel('  TỔNG\t CỘNG ')).toBe('tổng cộng');
  });
});
