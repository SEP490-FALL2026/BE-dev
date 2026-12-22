import type ExcelJS from 'exceljs';

export function formulaCell(
  value: ExcelJS.CellValue,
): value is ExcelJS.CellFormulaValue | ExcelJS.CellSharedFormulaValue {
  return value != null && typeof value === 'object' && ('formula' in value || 'sharedFormula' in value);
}

export function integerCell(value: ExcelJS.CellValue): bigint | null {
  if (formulaCell(value)) {
    return typeof value.result === 'number' && Number.isInteger(value.result) ? BigInt(value.result) : null;
  }
  if (typeof value === 'number' && Number.isInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+)$/u.test(value)) {
    return BigInt(value.replace(/[.,]/gu, ''));
  }
  return null;
}

export function amountCell(value: ExcelJS.CellValue, calculated: bigint | null): bigint | null {
  return formulaCell(value) && value.result === undefined ? calculated : integerCell(value);
}

export function positiveIntegerCell(value: ExcelJS.CellValue): bigint | null {
  const integer = integerCell(value);
  return integer !== null && integer > 0n ? integer : null;
}

export function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (typeof value !== 'object') return String(value);
  if (value instanceof Date) return value.toISOString();
  if ('richText' in value) return value.richText.map(({ text }) => text).join('');
  if ('formula' in value || 'sharedFormula' in value) return cellText(value.result);
  if ('error' in value) return value.error;
  return value.text;
}

export function normalizeLabel(value: string): string {
  return value.trim().replace(/\s+/gu, ' ').toLowerCase();
}
