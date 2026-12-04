import type { ChecklistDecision, ChecklistVerdict } from '../../policies/public/policy-checklist.types';

export type CrossCheckMode = 'ENFORCE' | 'COLLECT' | 'SKIP';
export interface CrossCheckConfirmation {
  requestId: string;
  lineEmployeeId?: string | null;
  questionCode: string;
  note?: string;
}

export interface CrossCheckOptions {
  mode: CrossCheckMode;
  confirmations: readonly CrossCheckConfirmation[];
}

export interface CrossCheckResult {
  requestId: string;
  lineEmployeeId: string | null;
  questionCode: string;
  systemResult: 'PASS' | 'FAIL' | 'NOT_CHECKED';
  factCode: 'SAME_GROUP_HELD' | 'DATA_MISSING';
  heldPlanName?: string;
  heldPlans?: readonly { planId: string; planName: string }[];
  employeeId?: string;
  groupName?: string;
  /** Internal checklist answer; never included in the HTTP mismatch. */
  answer: 'YES' | 'NO' | 'NOT_CHECKED';
}

export interface CrossCheckSource {
  requestId: string;
  lineEmployeeId: string | null;
  employeeId?: string;
  questionCode: string;
  planId: string | null;
  answer: CrossCheckResult['answer'];
  similarPlanIds: readonly string[];
  truncated: boolean;
  groupName: string | null;
  heldPlanIds: readonly string[];
  heldPlanNames: ReadonlyMap<string, string>;
}

export interface HoldingPair {
  key: string;
  employeeId: string;
  planIds: readonly string[];
}

export interface CrossCheckTarget {
  requestId: string;
  lineEmployeeId: string | null;
  planId: string | null;
  employeeId: string;
  key: string;
  switchFromAssignmentId?: string | null;
}

export interface SimilarPlanCandidates {
  planIds: string[];
  truncated: boolean;
  groupName: string | null;
}

export interface CrossCheckInput extends CrossCheckOptions {
  stepCode: '1.2' | '1.7';
  decision: ChecklistDecision;
  items: readonly { requestId: string; lineEmployeeId?: string | null }[];
  answers: readonly ChecklistVerdict['answers'][number][];
}
