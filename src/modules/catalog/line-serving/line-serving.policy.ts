import type { BusinessDate } from '../../../core/business-date';

/** The bounds of a line that decide whether it serves a day. */
export interface ServingLineInput {
  ledgerOpenedOn: BusinessDate | null;
  closedOn: BusinessDate | null;
}

/** The bounds of the period a line belongs to. */
export interface ServingPeriodInput {
  status?: 'DRAFT' | 'ACTIVE';
  startDate: BusinessDate | null;
  endDate: BusinessDate | null;
}

/**
 * Whether a subscription line serves `day`: the period is active and covers `day`, the ledger has opened by `day` (or the line
 * has no ledger yet), and the line has not closed before `day` (a line closed as `RENEWED` still serves through `closedOn`).
 */
export function isLineServingOn(line: ServingLineInput, day: BusinessDate, subscription: ServingPeriodInput): boolean {
  if (subscription.status !== undefined && subscription.status !== 'ACTIVE') return false;
  if (subscription.startDate !== null && day < subscription.startDate) return false;
  if (subscription.endDate !== null && day > subscription.endDate) return false;
  if (line.ledgerOpenedOn !== null && day < line.ledgerOpenedOn) return false;
  if (line.closedOn !== null && day > line.closedOn) return false;

  return true;
}
