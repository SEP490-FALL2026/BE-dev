import type ExcelJS from 'exceljs';
import type { ProposalFormLine } from '../budget/budget.dto';

export const VERSION_FORM_LINES_MAX = 200;
export const VERSION_FORM_PROBLEMS_MAX = 50;
export const VERSION_FORM_WARNINGS_MAX = 401;
export const VERSION_FORM_MAX_BYTES = 1_048_576;
export const VERSION_FORM_MAX_UNCOMPRESSED_BYTES = 5_242_880;

export interface CarriedFormRow {
  lineCode: string;
  group: 'APPROVED' | 'PENDING_SPEND';
  software: string;
  plan: string | null;
  amountMinor: bigint;
}

export interface VersionFormTemplateInput {
  year: number;
  versionId: string;
  costCenterCode: string;
  departmentName: string;
  reserveMinor: bigint;
  carriedRows: readonly CarriedFormRow[];
  proposalLines: readonly ProposalFormLine[];
}

export const VERSION_FORM_PROBLEM_KINDS = [
  'FILE_UNREADABLE',
  'NOT_A_FORM',
  'MISSING_COLUMN',
  'NO_TOTAL_ROW',
  'TOO_MANY_LINES',
  'HEADER_MISMATCH',
  'REQUIRED_EMPTY',
  'WRONG_TYPE',
  'UNKNOWN_LINE_CODE',
  'REASON_REQUIRED',
  'BASE_MISMATCH',
  'RESERVE_MISMATCH',
] as const;
export type BudgetVersionFormProblemKind = (typeof VERSION_FORM_PROBLEM_KINDS)[number];
export interface VersionFormProblem {
  kind: BudgetVersionFormProblemKind;
  row: number | null;
  column: string | null;
  expected: string | null;
  actual: string | null;
}

export const VERSION_FORM_WARNING_CODES = [
  'CARRIED_OVER_CHANGED',
  'CARRIED_OVER_MISSING',
  'PROPOSAL_LINE_CUT',
  'PROPOSAL_LINE_CHANGED',
  'FINANCE_ADDED_LINE',
  'POOL_RESERVE_CHANGED',
  'LINE_NAME_CHANGED',
] as const;
export interface VersionFormWarning {
  code: (typeof VERSION_FORM_WARNING_CODES)[number];
  lineCode: string | null;
  expected: string | null;
  actual: string | null;
  reason: string | null;
}

export const VERSION_FORM_SOURCES = ['CARRIED_OVER', 'PENDING_SPEND', 'PROPOSAL', 'FINANCE_ADDED'] as const;
export interface VersionFormLine {
  lineCode: string | null;
  source: (typeof VERSION_FORM_SOURCES)[number];
  software: string;
  plan: string;
  requestedMinor: string | null;
  finalMinor: string;
  reason: string | null;
}

export interface VersionFormRow {
  row: number;
  lineCode: string;
  software: string;
  plan: string;
  final: ExcelJS.CellValue;
  reason: string;
}

export interface VersionFormField {
  row: number;
  label: string;
  value: string | null;
  present: boolean;
}

export type VersionFormRead =
  | { kind: 'UNREADABLE'; problem: VersionFormProblem }
  | {
      kind: 'READ';
      fields: readonly VersionFormField[];
      rows: readonly VersionFormRow[];
      reserve: ExcelJS.CellValue;
      reserveRow: number;
      poolReserve: bigint | null;
    };

export interface VersionFormFacts {
  year: number;
  costCenterCode: string;
  versionId: string;
  baseMinor: bigint;
  reserveMinor: bigint;
  carriedOver: readonly { lineCode: string; software: string; plan: string | null; amountMinor: bigint }[];
  proposalLines: readonly ProposalFormLine[];
  poolReserveMinor: bigint | null;
}

export interface VersionFormCheck {
  problems: VersionFormProblem[];
  truncated: boolean;
  warnings: VersionFormWarning[];
  lines: VersionFormLine[];
  suggestedBaseMinor: string;
  baseMinor: string;
  reserveMinor: string;
}
