import type ExcelJS from 'exceljs';
import { PROPOSAL_FORM_LINES_MAX as formLinesMax, type ProposalFormLine } from '../../budget/budget.dto';

export const PROPOSAL_FORM_LINES_MAX = formLinesMax;
export const PROPOSAL_FORM_PROBLEMS_MAX = 50;

/** The Nest composition root supplies this codec to the budget repository. */
export async function loadProposalFormLinesCodec(table = 'budget_proposals', column = 'form_lines') {
  const { createProposalFormLinesCodec } = await import('./proposal-form-lines.json');
  return createProposalFormLinesCodec(table, column);
}

export type FormFileProblem = 'FILE_UNREADABLE' | 'NOT_A_FORM' | 'MISSING_COLUMN' | 'NO_TOTAL_ROW' | 'NO_LINES';

export type FormProblemKind =
  | FormFileProblem
  | 'BLANK_ROW'
  | 'REQUIRED_EMPTY'
  | 'WRONG_TYPE'
  | 'MONTHS_OUT_OF_RANGE'
  | 'LINE_MISMATCH'
  | 'TOTAL_ROW_MISMATCH'
  | 'TOTAL_MISMATCH';

export interface FormProblem {
  kind: FormProblemKind;
  row: number | null;
  column: string | null;
  expected: string | null;
  actual: string | null;
}

export type FormLine = ProposalFormLine;

export interface FormRow {
  row: number;
  software: ExcelJS.CellValue;
  plan: ExcelJS.CellValue;
  seats: ExcelJS.CellValue;
  monthly_price_vnd: ExcelJS.CellValue;
  months: ExcelJS.CellValue;
  amount_vnd: ExcelJS.CellValue;
  reason: ExcelJS.CellValue;
}

export type FormColumn = Exclude<keyof FormRow, 'row'>;

export type ProposalFormRead =
  | { kind: 'UNREADABLE'; problem: FormFileProblem; column: string | null }
  | { kind: 'READ'; rows: FormRow[]; totalRow: number; total: ExcelJS.CellValue };

export interface ProposalFormCheck {
  problems: FormProblem[];
  truncated: boolean;
  lines: FormLine[];
  linesTotalMinor: string;
  formTotalMinor: string | null;
}
