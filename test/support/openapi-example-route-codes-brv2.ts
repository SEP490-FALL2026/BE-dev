import type { RouteErrorStatus } from './openapi-example-manifest';

type RouteCodes = Readonly<Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>>;

/**
 * Part of ROUTE_ERROR_CODES (budget-review-v2): the new routes of the package. One block for each lane: a lane writes into its own block only.
 * An operation is listed once across all parts, so the codes of a route another part lists already are changed there.
 */

// L2 review
const L2_REVIEW: RouteCodes = {};

// L3 transfer
const L3_TRANSFER: RouteCodes = {};

// L4 issue
const L4_ISSUE: RouteCodes = {
  budgetVersionIssueChallengeCreate: {
    '404': ['BUDGET.VERSION_NOT_FOUND'],
    '409': ['BUDGET_VERSION.NOT_AWAITING_ISSUE', 'CONFIRMATION.NO_LOGIN_EMAIL'],
    '422': ['BUDGET.YEAR_ENDED'],
    '429': ['CONFIRMATION.RATE_LIMITED'],
  },
  budgetVersionIssue: {
    '404': ['BUDGET.VERSION_NOT_FOUND'],
    '409': ['BUDGET_VERSION.NOT_AWAITING_ISSUE'],
    '422': [
      'BUDGET.YEAR_ENDED',
      'CONFIRMATION.CODE_EXPIRED',
      'CONFIRMATION.CODE_INVALID',
      'CONFIRMATION.CODE_LOCKED',
      'CONFIRMATION.STATEMENT_NOT_ACCEPTED',
      'CONFIRMATION.STATEMENT_OUTDATED',
      'CONFIRMATION.SUBJECT_MISMATCH',
    ],
  },
};

export const ROUTE_ERROR_CODES_BRV2_PARTS: readonly RouteCodes[] = [L2_REVIEW, L3_TRANSFER, L4_ISSUE];
