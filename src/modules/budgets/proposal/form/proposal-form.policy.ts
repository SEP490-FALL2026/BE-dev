import type ExcelJS from 'exceljs';
import { SpreadsheetUnreadableError } from '../../../../infrastructure/spreadsheet/spreadsheet.errors';
import { openWorkbook } from '../../../../infrastructure/spreadsheet/workbook';
import { cellText, isBlankRow, labelOf, readWorkbookForm } from './proposal-form-reader.policy';
import {
  PROPOSAL_FORM_PROBLEMS_MAX,
  type FormColumn,
  type FormLine,
  type FormProblem,
  type FormProblemKind,
  type FormRow,
  type ProposalFormCheck,
  type ProposalFormRead,
} from './proposal-form.types';

const BM10_MAX_UNCOMPRESSED_BYTES = 5_242_880;

export function readProposalForm(workbook: ExcelJS.Workbook): ProposalFormRead {
  return readWorkbookForm(workbook);
}

export async function readProposalFormBytes(bytes: Uint8Array): Promise<ProposalFormRead> {
  let workbook: ExcelJS.Workbook;
  try {
    workbook = await openWorkbook(bytes, BM10_MAX_UNCOMPRESSED_BYTES);
  } catch (error) {
    if (error instanceof SpreadsheetUnreadableError) {
      return { kind: 'UNREADABLE', problem: 'FILE_UNREADABLE', column: null };
    }
    throw error;
  }
  return readProposalForm(workbook);
}

function problem(kind: FormProblemKind, fields: Partial<Omit<FormProblem, 'kind'>> = {}): FormProblem {
  return { kind, row: null, column: null, expected: null, actual: null, ...fields };
}

function cellProblem(kind: FormProblemKind, row: number, column: FormColumn, value: ExcelJS.CellValue): FormProblem {
  return problem(kind, { row, column: labelOf(column), actual: cellText(value).slice(0, 100) });
}

function formulaCell(value: ExcelJS.CellValue): value is ExcelJS.CellFormulaValue | ExcelJS.CellSharedFormulaValue {
  return value != null && typeof value === 'object' && ('formula' in value || 'sharedFormula' in value);
}

function integerCell(value: ExcelJS.CellValue): bigint | null {
  if (formulaCell(value)) {
    return typeof value.result === 'number' && Number.isInteger(value.result) ? BigInt(value.result) : null;
  }
  if (typeof value === 'number' && Number.isInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+)$/u.test(value)) {
    return BigInt(value.replace(/[.,]/gu, ''));
  }
  return null;
}

function amountCell(value: ExcelJS.CellValue, calculated: bigint | null): bigint | null {
  return formulaCell(value) && value.result === undefined ? calculated : integerCell(value);
}

function positiveIntegerCell(value: ExcelJS.CellValue): bigint | null {
  const integer = integerCell(value);
  return integer !== null && integer > 0n ? integer : null;
}

function mismatch(
  kind: 'LINE_MISMATCH' | 'TOTAL_ROW_MISMATCH' | 'TOTAL_MISMATCH',
  expected: bigint,
  actual: bigint,
  row: number | null = null,
): FormProblem {
  return problem(kind, {
    row,
    column: row === null ? null : labelOf('amount_vnd'),
    expected: expected.toString(),
    actual: actual.toString(),
  });
}

function factorsOf(line: FormRow, problems: FormProblem[]) {
  const { row } = line;
  const seats = positiveIntegerCell(line.seats);
  const price = positiveIntegerCell(line.monthly_price_vnd);
  const months = integerCell(line.months);
  const validSeats = seats !== null && seats <= BigInt(Number.MAX_SAFE_INTEGER);
  const validMonths = months !== null && months >= 1n && months <= 12n;
  if (!validSeats) problems.push(cellProblem('WRONG_TYPE', row, 'seats', line.seats));
  if (price === null) problems.push(cellProblem('WRONG_TYPE', row, 'monthly_price_vnd', line.monthly_price_vnd));
  if (!validMonths) {
    problems.push(cellProblem(months === null ? 'WRONG_TYPE' : 'MONTHS_OUT_OF_RANGE', row, 'months', line.months));
  }
  return validSeats && price !== null && validMonths ? { seats, price, months } : null;
}

function lineOf(line: FormRow, problems: FormProblem[]): FormLine | null {
  const { row } = line;
  const software = cellText(line.software).trim();
  if (!software) problems.push(cellProblem('REQUIRED_EMPTY', row, 'software', line.software));

  const factors = factorsOf(line, problems);
  const calculated = factors ? factors.seats * factors.price * factors.months : null;
  const actual = amountCell(line.amount_vnd, calculated);
  if (actual === null) {
    if (!formulaCell(line.amount_vnd) || line.amount_vnd.result !== undefined) {
      problems.push(cellProblem('WRONG_TYPE', row, 'amount_vnd', line.amount_vnd));
    }
  } else if (calculated !== null && actual !== calculated) {
    problems.push(mismatch('LINE_MISMATCH', calculated, actual, row));
  }
  if (!factors || calculated === null) return null;
  return {
    row,
    software,
    plan: cellText(line.plan).trim(),
    seats: Number(factors.seats),
    monthlyPriceMinor: factors.price.toString(),
    months: Number(factors.months),
    amountMinor: calculated.toString(),
    reason: cellText(line.reason).trim(),
  };
}

function checkedRows(rows: FormRow[], problems: FormProblem[]): FormLine[] {
  const start = rows.findIndex((line) => !isBlankRow(line));
  let end = rows.length;
  while (end > start && isBlankRow(rows[end - 1])) end--;
  const lines: FormLine[] = [];
  for (const row of rows.slice(start, end)) {
    if (isBlankRow(row)) {
      problems.push(problem('BLANK_ROW', { row: row.row }));
      continue;
    }
    const line = lineOf(row, problems);
    if (line) lines.push(line);
  }
  return lines;
}

export function checkProposalForm(read: ProposalFormRead, requestedMinor: bigint | null): ProposalFormCheck {
  if (read.kind === 'UNREADABLE') {
    return {
      problems: [problem(read.problem, { column: read.column })],
      truncated: false,
      lines: [],
      linesTotalMinor: '0',
      formTotalMinor: null,
    };
  }

  const problems: FormProblem[] = [];
  const lines = checkedRows(read.rows, problems);
  const sum = lines.reduce((total, line) => total + BigInt(line.amountMinor), 0n);
  const total = amountCell(read.total, sum);
  if (total === null) {
    problems.push(cellProblem('WRONG_TYPE', read.totalRow, 'amount_vnd', read.total));
  } else if (total !== sum) {
    problems.push(mismatch('TOTAL_ROW_MISMATCH', sum, total, read.totalRow));
  }
  if (total !== null && requestedMinor !== null && total !== requestedMinor) {
    problems.push(mismatch('TOTAL_MISMATCH', requestedMinor, total));
  }

  return {
    problems: problems.sort((left, right) => (left.row ?? 0) - (right.row ?? 0)).slice(0, PROPOSAL_FORM_PROBLEMS_MAX),
    truncated: problems.length > PROPOSAL_FORM_PROBLEMS_MAX,
    lines,
    linesTotalMinor: sum.toString(),
    formTotalMinor: total?.toString() ?? null,
  };
}
