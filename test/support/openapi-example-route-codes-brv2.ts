import type { RouteErrorStatus } from './openapi-example-manifest';

type RouteCodes = Readonly<Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>>;

/**
 * Part of ROUTE_ERROR_CODES (budget-review-v2): the new routes of the package. One block for each lane: a lane writes into its own block only.
 * An operation is listed once across all parts, so the codes of a route another part lists already are changed there.
 */

// L2 review
const L2_REVIEW: RouteCodes = {
  budgetReviewPeriodSignChallengeCreate: {
    '404': ['BUDGET_REVIEW.NOT_FOUND'],
    '409': ['BUDGET_REVIEW.ALREADY_SIGNED', 'CONFIRMATION.NO_LOGIN_EMAIL'],
    '429': ['CONFIRMATION.RATE_LIMITED'],
  },
};

// L3 transfer
const L3_TRANSFER: RouteCodes = {
  budgetAdjustmentRequestCreate: {
    '403': ['BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD'],
    '404': ['BUDGET.COST_CENTER_NOT_FOUND'],
    '409': [
      'BUDGET_CYCLE.NOT_OPEN',
      'BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED',
      'FINANCE.SETUP_INCOMPLETE',
      'BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT',
      'BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION',
      'BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS',
    ],
    '422': [
      'MONEY_OUT_OF_RANGE',
      'MONEY_SCALE_EXCEEDED',
      'BUDGET.YEAR_ENDED',
      'BUDGET_ADJUSTMENT.INVALID_SHAPE',
      'BUDGET_ADJUSTMENT.NO_BUDGET',
    ],
  },
  budgetAdjustmentRequestDecline: {
    '404': ['BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND'],
    '409': ['BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN'],
  },
  budgetAdjustmentTransferChallengeCreate: {
    '404': ['BUDGET.COST_CENTER_NOT_FOUND', 'BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND'],
    '409': [
      'BUDGET_CYCLE.NOT_OPEN',
      'BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED',
      'FINANCE.SETUP_INCOMPLETE',
      'BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT',
      'BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION',
      'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
      'CONFIRMATION.NO_LOGIN_EMAIL',
    ],
    '422': [
      'MONEY_OUT_OF_RANGE',
      'MONEY_SCALE_EXCEEDED',
      'BUDGET.YEAR_ENDED',
      'BUDGET_ADJUSTMENT.KIND_RETIRED',
      'BUDGET_ADJUSTMENT.INVALID_SHAPE',
      'BUDGET_ADJUSTMENT_REQUEST.MISMATCH',
      'BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR',
      'BUDGET_ADJUSTMENT.OVER_BASE',
      'BUDGET_ADJUSTMENT.OVER_REMAINING',
      'BUDGET_ADJUSTMENT.OVER_POOL_REMAINING',
      'BUDGET_ADJUSTMENT.NO_BUDGET',
    ],
    '429': ['CONFIRMATION.RATE_LIMITED'],
  },
};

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
    '409': ['BUDGET_VERSION.NOT_AWAITING_ISSUE', 'CONFIRMATION.CODE_IN_PROGRESS'],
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
