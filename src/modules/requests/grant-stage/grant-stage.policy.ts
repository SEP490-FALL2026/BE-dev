import type { GrantStage, GrantStageInput } from './grant-stage.types';

/** Single-request kinds handled by the grant-stage rule table (includes RENEWAL per SPEC 1.7 §4.5.1). */
const SINGLE_REQUEST_TYPES = new Set(['GRANT', 'SERVICE_ACCOUNT', 'RENEWAL']);

/**
 * Single source of truth for mapping request and group-line states to `GrantStage` (SPEC 1.7 §4.5.1, D13-39).
 * Ended/refused states (`REJECTED`, `IT_REJECTED`, `WITHDRAWN`, `CANCELLED`, etc.) are intentionally absent and resolve to `null`.
 */
export const GRANT_STAGE_RULES: {
  readonly request: Readonly<Record<string, GrantStage>>;
  readonly groupLine: Readonly<Record<string, GrantStage>>;
} = {
  request: {
    DRAFT: 'NOT_APPROVED',
    PENDING: 'NOT_APPROVED',
    AWAITING_REQUESTER_REVISION: 'NOT_APPROVED',
    WAITING_CONTROLLED: 'NOT_APPROVED',
    AWAITING_IT_ASSESSMENT: 'NOT_APPROVED',
    AWAITING_SPEND_SUBMISSION: 'NOT_APPROVED',
    AWAITING_SPEND_DECISION: 'NOT_APPROVED',
    AWAITING_EXECUTION: 'WAITING_GRANT',
    EXECUTING: 'GRANTING',
    AWAITING_IT_CLOSE: 'GRANTING',
    COMPLETED: 'DONE',
    FAILED: 'DONE',
  },
  groupLine: {
    AWAITING_NEED: 'NOT_APPROVED',
    NEED_CONFIRMED: 'NOT_APPROVED',
    APPROVED: 'WAITING_GRANT',
    EXECUTING: 'GRANTING',
    AWAITING_IT_CLOSE: 'GRANTING',
    COMPLETED: 'DONE',
    FAILED: 'DONE',
  },
};

/** Maps a request (or group line) to its `GrantStage`, or `null` for refused/withdrawn/cancelled/unknown items. */
export function grantStageOf(input: GrantStageInput): GrantStage | null {
  if (input.type === 'GROUP_GRANT') {
    const key = input.lineState ?? input.requestState;
    return GRANT_STAGE_RULES.groupLine[key] ?? null;
  }
  if (SINGLE_REQUEST_TYPES.has(input.type)) {
    return GRANT_STAGE_RULES.request[input.requestState] ?? null;
  }

  return null;
}
