export type AnalysisRole = 'NEED' | 'SPEND' | 'SPEND_ONE_STEP';

export type AnalysisFactCode =
  | 'SAME_GROUP_HELD'
  | 'SAME_GROUP_OPEN'
  | 'DEPT_HAS_EQUIVALENT'
  | 'EQUIVALENT_ASSESSED'
  | 'BUDGET_AFTER'
  | 'RESERVE_USED'
  | 'TERM_CROSS_YEAR'
  | 'STOCK_FREE'
  | 'EXISTING_UNUSED'
  | 'TERM'
  | 'DATA_MISSING';

export interface AnalysisFact {
  code: AnalysisFactCode;
  source: string;
  label: string;
  observedAt: string;
  value?: string | number | null;
  planId?: string;
  toolName?: string;
  groupName?: string;
  requestId?: string;
  assignmentId?: string;
  estimated?: boolean;
}

export interface AnalysisFacts {
  requestId: string;
  organizationId?: string;
  stepId: string;
  ticketId: string | null;
  subjectKind: 'REQUEST' | 'GROUP';
  role: AnalysisRole;
  employeeId: string | null;
  planId: string | null;
  softwareName: string | null;
  planName: string | null;
  businessReason: string;
  replyNote: string | null;
  quantity: number;
  facts: AnalysisFact[];
  policyChecks: { questionCode: string; systemResult: 'PASS' | 'FAIL' | 'SYSTEM_CHECKED'; factCode: string | null }[];
}
