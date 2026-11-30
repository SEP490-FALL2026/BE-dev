export const ANALYSIS_LEVELS = ['NO_ISSUE_FOUND', 'CONSIDER', 'ASK_MORE'] as const;
export type AnalysisLevel = (typeof ANALYSIS_LEVELS)[number];

export const FINDING_CODES = [
  'DUP_HELD_UNUSED',
  'DUP_HELD',
  'DUP_OPEN',
  'DEPT_HAS_EQUIVALENT',
  'BUDGET_WATCH',
  'REASON_NO_TASK',
  'REASON_CONTRADICTS_DATA',
  'STOCK_AVAILABLE',
] as const;
export type FindingCode = (typeof FINDING_CODES)[number];
