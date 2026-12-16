import type { ProposalFormLine } from '../budget/budget.dto';

export const VERSION_FORM_LINES_MAX = 200;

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
