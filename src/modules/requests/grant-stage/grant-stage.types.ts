/** Grant lifecycle stage displayed on transfer impact preview (SPEC 1.7 §4.5.1, FB-19). */
export type GrantStage = 'NOT_APPROVED' | 'WAITING_GRANT' | 'GRANTING' | 'DONE';

export interface GrantStageInput {
  type: string;
  requestState: string;
  lineState?: string | null;
}
