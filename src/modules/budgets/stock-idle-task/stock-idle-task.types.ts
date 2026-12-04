export type StockSubjectKind = 'SUBSCRIPTION' | 'LICENSE_LOT';
export type StockIdleTaskState = 'OPEN' | 'DONE';
export type StockIdleTaskOutcome = 'REASSIGN' | 'REDUCE_AT_NEXT_ADJUSTMENT';

/** A subject over the idle threshold in a month and the person who is to act on it. */
export interface StockIdleCandidate {
  subjectKind: StockSubjectKind;
  subjectId: string;
  assigneeEmployeeId: string;
  ratioPercent: string;
}
