import type { RouteErrorStatus } from './openapi-example-manifest';

/**
 * Part of ROUTE_ERROR_CODES (budgets (G5)), traced on BE `0da8f56` (Prompt 02, 26/10/2026) and, for the budget lifecycle
 * (`g0-g6-final-business-baseline-remediation`, Tasks 4.4 to 4.10, 27/10/2026), through each handler to the mapper of
 * budget.http-errors.ts: see openapi-example-manifest.ts. `BUDGET.VERSION_NUMBER_TAKEN` is mapped but not listed: the year lock
 * lets two writers of a Cost Center and year take the number one after the other, so no route can answer it.
 * Budget-pool SPEC 1.0: CycleReserveService throws share-cap (create/update) and allocation (update) errors;
 * BudgetAdjustmentJudgeService maps FROM_SHARED_POOL remaining through the adjustment HTTP mapper.
 */
export const ROUTE_ERROR_CODES_BUDGETS: Readonly<Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>> =
  {
    budgetAttachmentComplete: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['BUDGET_ATTACHMENT.NOT_FOUND'],
      '409': [
        'BUDGET.VERSION_NOT_EDITABLE',
        'BUDGET_CYCLE.LOCKED',
        'FINANCE.SETUP_INCOMPLETE',
        'BUDGET_ATTACHMENT.LIMIT_REACHED',
        'BUDGET_ATTACHMENT.NOT_AWAITING_UPLOAD',
        'BUDGET_ATTACHMENT.UPLOAD_EXPIRED',
        'BUDGET_ATTACHMENT.UPLOAD_PENDING',
      ],
      '422': ['BUDGET.CYCLE_YEAR_PAST', 'BUDGET.YEAR_ENDED', 'BUDGET_ATTACHMENT.UPLOAD_MISMATCH'],
    },
    budgetAttachmentDiscard: {
      '404': ['BUDGET_ATTACHMENT.NOT_FOUND'],
      '409': ['BUDGET_ATTACHMENT.NOT_DISCARDABLE'],
    },
    budgetAttachmentLink: {
      '404': ['BUDGET_ATTACHMENT.NOT_FOUND'],
    },
    budgetCommitmentInvoiceList: {
      '404': ['BUDGET.COMMITMENT_NOT_FOUND'],
    },
    budgetCommitmentRelease: {
      '404': ['BUDGET.COMMITMENT_NOT_FOUND'],
      '409': ['BUDGET.COMMITMENT_NOT_HELD', 'BUDGET.COMMITMENT_REQUEST_OPEN'],
    },
    budgetCommitmentReleases: {
      '404': ['BUDGET.COMMITMENT_NOT_FOUND'],
    },
    budgetCycleBaseline: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
    },
    budgetCycleCarriedOverList: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
    },
    budgetCycleAttachmentDeclare: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
      '409': ['BUDGET_ATTACHMENT.LIMIT_REACHED', 'BUDGET_CYCLE.LOCKED'],
      '422': [
        'BUDGET.CYCLE_YEAR_PAST',
        'BUDGET_ATTACHMENT.FILE_INVALID',
        'BUDGET_ATTACHMENT.TOO_LARGE',
        'BUDGET_ATTACHMENT.TYPE_NOT_ALLOWED',
      ],
    },
    budgetCycleAttachmentList: {
      '403': ['AUTHORIZATION.FORBIDDEN'],
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
    },
    budgetCycleAttachmentRemove: {
      '404': ['BUDGET.CYCLE_NOT_FOUND', 'BUDGET_ATTACHMENT.NOT_FOUND'],
      '409': ['BUDGET_ATTACHMENT.ALREADY_REMOVED', 'BUDGET_ATTACHMENT.IN_USE', 'BUDGET_CYCLE.LOCKED'],
      '422': ['BUDGET.CYCLE_YEAR_PAST'],
    },
    budgetCycleCeilingTemplate: { '404': ['BUDGET.CYCLE_NOT_FOUND'] },
    budgetCycleCeilingDocumentCheck: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.CEILING_DOCUMENT_MISSING'],
      '422': ['BUDGET.CYCLE_YEAR_PAST'],
    },
    budgetCycleFormTemplate: {
      '404': ['BUDGET.CYCLE_NOT_FOUND', 'BUDGET.COST_CENTER_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.FORM_TOO_LARGE', 'BUDGET_VERSION.FORM_TOO_MANY_LINES'],
    },
    budgetCycleGet: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
    },
    budgetCyclePackage: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
    },
    budgetCycleCreate: {
      '409': ['BUDGET.CYCLE_EXISTS'],
      '422': [
        'BUDGET.CYCLE_DEADLINES_INVALID',
        'BUDGET.CYCLE_YEAR_PAST',
        'BUDGET_CYCLE.RESERVE_OVER_CEILING',
        'BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
    budgetReviewPeriodClose: {
      '409': ['BUDGET_REVIEW.PERIOD_EXISTS', 'BUDGET_REVIEW.SEAT_MONTHS_NOT_READY'],
      '422': ['BUDGET_REVIEW.NOT_A_QUARTER_MONTH', 'BUDGET_REVIEW.MONTH_NOT_ENDED', 'BUDGET_REVIEW.NO_BUDGET_FOR_YEAR'],
    },
    budgetAdjustmentCreate: {
      '404': ['BUDGET.COST_CENTER_NOT_FOUND', 'BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND'],
      '409': [
        'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
        'BUDGET_CYCLE.NOT_OPEN',
        'BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED',
        'FINANCE.SETUP_INCOMPLETE',
        'BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT',
        'BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION',
        'CONFIRMATION.CODE_IN_PROGRESS',
      ],
      '422': [
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
        'BUDGET.YEAR_ENDED',
        'BUDGET_ADJUSTMENT.KIND_RETIRED',
        'BUDGET_ADJUSTMENT.INVALID_SHAPE',
        'BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR',
        'BUDGET.BELOW_CARRIED_OVER',
        'BUDGET_ADJUSTMENT.OVER_BASE',
        'BUDGET_ADJUSTMENT.OVER_REMAINING',
        'BUDGET_ADJUSTMENT.OVER_POOL_REMAINING',
        'BUDGET_ADJUSTMENT.NO_BUDGET',
        'BUDGET_ADJUSTMENT_REQUEST.MISMATCH',
        'CONFIRMATION.STATEMENT_NOT_ACCEPTED',
        'CONFIRMATION.STATEMENT_OUTDATED',
        'CONFIRMATION.CODE_INVALID',
        'CONFIRMATION.CODE_LOCKED',
        'CONFIRMATION.CODE_EXPIRED',
        'CONFIRMATION.SUBJECT_MISMATCH',
      ],
    },
    budgetReviewPeriodGet: {
      '404': ['BUDGET_REVIEW.NOT_FOUND'],
    },
    departmentBudgetCycleList: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['DEPARTMENT.NOT_FOUND'],
    },
    budgetReviewLineExplain: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['BUDGET_REVIEW.LINE_NOT_FOUND', 'BUDGET_REVIEW.NOT_FOUND'],
      '409': ['BUDGET_REVIEW.NOT_AWAITING_EXPLANATIONS'],
      '422': [
        'BUDGET_ATTACHMENT.NOT_ATTACHABLE',
        'BUDGET_REVIEW.EXPLANATION_NOT_REQUIRED',
        'BUDGET_REVIEW.NEEDS_FORM_INVALID',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
    budgetReviewPeriodSign: {
      '404': ['BUDGET_REVIEW.NOT_FOUND'],
      '409': ['BUDGET_REVIEW.ALREADY_SIGNED', 'CONFIRMATION.CODE_IN_PROGRESS'],
      '422': [
        'CONFIRMATION.STATEMENT_NOT_ACCEPTED',
        'CONFIRMATION.STATEMENT_OUTDATED',
        'CONFIRMATION.CODE_INVALID',
        'CONFIRMATION.CODE_EXPIRED',
        'CONFIRMATION.CODE_LOCKED',
        'CONFIRMATION.SUBJECT_MISMATCH',
      ],
    },
    budgetCycleDelete: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.HAS_ATTACHMENTS', 'BUDGET_CYCLE.NOT_DRAFT'],
      '422': ['BUDGET.CYCLE_YEAR_PAST'],
    },
    budgetCycleOpen: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.ALREADY_OPEN', 'BUDGET_CYCLE.LOCKED'],
      '422': ['BUDGET.CYCLE_YEAR_PAST', 'BUDGET_CYCLE.DEADLINE_PASSED'],
    },
    budgetCycleUpdate: {
      '404': ['BUDGET.CYCLE_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.LOCKED', 'BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW', 'BUDGET_CYCLE.RESERVE_OVER_ALLOCATION'],
      '422': [
        'BUDGET.CYCLE_DEADLINES_INVALID',
        'BUDGET.CYCLE_REASON_REQUIRED',
        'BUDGET.CYCLE_YEAR_PAST',
        'BUDGET_CYCLE.DEADLINE_PASSED',
        'BUDGET_CYCLE.RESERVE_OVER_CEILING',
        'BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
    budgetMine: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '422': ['BUDGET.COST_CENTER_REQUIRED'],
    },
    budgetMineVersionList: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '422': ['BUDGET.COST_CENTER_REQUIRED'],
    },
    budgetProposalAttachmentDeclare: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '409': ['BUDGET_ATTACHMENT.LIMIT_REACHED', 'FINANCE.SETUP_INCOMPLETE'],
      '422': ['BUDGET_ATTACHMENT.FILE_INVALID', 'BUDGET_ATTACHMENT.TOO_LARGE', 'BUDGET_ATTACHMENT.TYPE_NOT_ALLOWED'],
    },
    budgetProposalAttachmentList: {
      '404': ['BUDGET.PROPOSAL_NOT_FOUND'],
    },
    budgetProposalFormCheck: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['BUDGET_ATTACHMENT.NOT_FOUND'],
      '409': ['FINANCE.SETUP_INCOMPLETE'],
      '422': ['BUDGET.CURRENCY_NOT_REPORTING', 'CURRENCY_NOT_SUPPORTED', 'MONEY_OUT_OF_RANGE', 'MONEY_SCALE_EXCEEDED'],
    },
    budgetProposalGet: {
      '404': ['BUDGET.PROPOSAL_NOT_FOUND'],
    },
    budgetProposalResubmit: {
      '404': ['BUDGET.PROPOSAL_NOT_FOUND'],
      '409': [
        'BUDGET_CYCLE.LOCKED',
        'BUDGET_CYCLE.NOT_OPEN',
        'BUDGET.PROPOSAL_ALREADY_OPEN',
        'BUDGET.PROPOSAL_CANNOT_RESUBMIT',
        'FINANCE.SETUP_INCOMPLETE',
      ],
      '422': [
        'BUDGET.CURRENCY_NOT_REPORTING',
        'BUDGET.PROPOSAL_FORM_INVALID',
        'BUDGET.YEAR_ENDED',
        'BUDGET_ATTACHMENT.NOT_ATTACHABLE',
        'CURRENCY_NOT_SUPPORTED',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
    budgetProposalReturn: {
      '404': ['BUDGET.PROPOSAL_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.LOCKED', 'BUDGET_CYCLE.NOT_OPEN', 'BUDGET.PROPOSAL_CANNOT_RETURN'],
      '422': ['BUDGET.YEAR_ENDED'],
    },
    budgetProposalSubmit: {
      '403': ['BUDGET.NOT_YOUR_COST_CENTER'],
      '404': ['BUDGET.COST_CENTER_NOT_FOUND'],
      '409': [
        'BUDGET_CYCLE.LOCKED',
        'BUDGET_CYCLE.NOT_OPEN',
        'BUDGET.PROPOSAL_ALREADY_OPEN',
        'FINANCE.SETUP_INCOMPLETE',
      ],
      '422': [
        'BUDGET.COST_CENTER_REQUIRED',
        'BUDGET.CURRENCY_NOT_REPORTING',
        'BUDGET.PROPOSAL_FORM_INVALID',
        'BUDGET.YEAR_ENDED',
        'BUDGET_ATTACHMENT.NOT_ATTACHABLE',
        'CURRENCY_NOT_SUPPORTED',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
    budgetProposalWithdraw: {
      '404': ['BUDGET.PROPOSAL_NOT_FOUND'],
      '409': ['BUDGET_CYCLE.LOCKED', 'BUDGET_CYCLE.NOT_OPEN', 'BUDGET.PROPOSAL_CANNOT_WITHDRAW'],
      '422': ['BUDGET.YEAR_ENDED'],
    },
    budgetVersionAttachmentDeclare: {
      '404': ['BUDGET.VERSION_NOT_FOUND'],
      '409': ['BUDGET.VERSION_NOT_EDITABLE', 'BUDGET_ATTACHMENT.LIMIT_REACHED'],
      '422': [
        'BUDGET.YEAR_ENDED',
        'BUDGET_ATTACHMENT.FILE_INVALID',
        'BUDGET_ATTACHMENT.TOO_LARGE',
        'BUDGET_ATTACHMENT.TYPE_NOT_ALLOWED',
      ],
    },
    budgetVersionAttachmentList: {
      '403': ['AUTHORIZATION.FORBIDDEN'],
      '404': ['BUDGET.VERSION_NOT_FOUND'],
    },
    budgetVersionAttachmentRemove: {
      '404': ['BUDGET.VERSION_NOT_FOUND', 'BUDGET_ATTACHMENT.NOT_FOUND'],
      '409': ['BUDGET.VERSION_NOT_EDITABLE', 'BUDGET_ATTACHMENT.ALREADY_REMOVED'],
      '422': ['BUDGET.YEAR_ENDED'],
    },
    budgetVersionCreate: {
      '404': ['BUDGET.COST_CENTER_NOT_FOUND', 'BUDGET.PROPOSAL_NOT_FOUND'],
      '409': [
        'BUDGET.BASELINE_VERSION_NOT_ALLOWED',
        'BUDGET.CURRENT_EXISTS',
        'BUDGET.PROPOSAL_NOT_SUBMITTED',
        'BUDGET.VERSION_IN_FLIGHT',
        'FINANCE.SETUP_INCOMPLETE',
      ],
      '422': [
        'BUDGET.BELOW_CARRIED_OVER',
        'BUDGET.CURRENCY_NOT_REPORTING',
        'BUDGET.YEAR_ENDED',
        'CURRENCY_NOT_SUPPORTED',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
    budgetVersionDecide: {
      '403': ['BUDGET.CONFLICT_OF_INTEREST', 'BUDGET.NOT_SPENDING_APPROVER', 'BUDGET.OWN_VERSION'],
      '404': ['BUDGET.VERSION_NOT_FOUND'],
      '409': [
        'BUDGET.CYCLE_CURRENCY_MISMATCH',
        'BUDGET.VERSION_NOT_SENT',
        'BUDGET_VERSION.OVER_CEILING',
        'POLICY.NOT_IN_FORCE',
        'POLICY.VERSION_CHANGED',
      ],
      '422': ['BUDGET.YEAR_ENDED', 'POLICY.CHECKLIST_HAS_NO', 'POLICY.CHECKLIST_INCOMPLETE'],
    },
    budgetVersionFormCheck: {
      '404': ['BUDGET.COST_CENTER_NOT_FOUND', 'BUDGET.VERSION_NOT_FOUND'],
      '409': ['BUDGET.VERSION_NOT_EDITABLE'],
    },
    budgetVersionFormTemplate: {
      '404': ['BUDGET.COST_CENTER_NOT_FOUND', 'BUDGET.VERSION_NOT_FOUND'],
      '409': ['BUDGET.VERSION_NOT_EDITABLE', 'BUDGET_VERSION.FORM_TOO_MANY_LINES'],
    },
    budgetVersionGet: {
      '403': ['AUTHORIZATION.FORBIDDEN'],
      '404': ['BUDGET.VERSION_NOT_FOUND'],
    },
    budgetVersionHistoryList: {
      '403': ['AUTHORIZATION.FORBIDDEN'],
      '404': ['BUDGET.VERSION_NOT_FOUND'],
    },
    budgetVersionList: {
      '403': ['AUTHORIZATION.FORBIDDEN'],
    },
    budgetVersionSend: {
      '404': ['BUDGET.VERSION_NOT_FOUND'],
      '409': [
        'BUDGET.BELOW_CARRIED_OVER_WITH_PENDING',
        'BUDGET.CYCLE_CURRENCY_MISMATCH',
        'BUDGET_CYCLE.NOT_LOCKED',
        'BUDGET_CYCLE.NOT_OPEN',
        'BUDGET_VERSION.OVER_CEILING',
        'BUDGET.PROPOSAL_NOT_SUBMITTED',
        'BUDGET.VERSION_NOT_EDITABLE',
      ],
      '422': ['BUDGET_VERSION.FORM_INVALID', 'BUDGET.YEAR_ENDED'],
    },
    budgetVersionUpdate: {
      '404': ['BUDGET.VERSION_NOT_FOUND'],
      '409': ['BUDGET.VERSION_NOT_EDITABLE'],
      '422': [
        'BUDGET.BASE_REASON_REQUIRED',
        'BUDGET.BELOW_CARRIED_OVER',
        'BUDGET.CURRENCY_NOT_REPORTING',
        'BUDGET.YEAR_ENDED',
        'CURRENCY_NOT_SUPPORTED',
        'MONEY_OUT_OF_RANGE',
        'MONEY_SCALE_EXCEEDED',
      ],
    },
  };

export const API_COVERAGE_BUDGET_VERSIONS = [
  'POST /api/v1/budget-versions',
  'GET /api/v1/budget-versions',
  'GET /api/v1/budget-versions/{id}',
  'GET /api/v1/budget-versions/{id}/form-template',
  'POST /api/v1/budget-versions/{id}/form-check',
  'GET /api/v1/budget-versions/{id}/attachments',
  'POST /api/v1/budget-versions/{id}/attachments',
  'POST /api/v1/budget-versions/{id}/attachments/{attachmentId}/removal',
  'PUT /api/v1/budget-versions/{id}',
  'GET /api/v1/budget-versions/{id}/history',
  'POST /api/v1/budget-versions/{id}/submission',
  'POST /api/v1/budget-versions/{id}/decision',
] as const;

export const SUCCESS_MESSAGES_BUDGET_VERSIONS = {
  budgetVersionAttachmentDeclare: 'BUDGET_ATTACHMENT.DECLARED',
  budgetVersionAttachmentList: 'BUDGET_ATTACHMENT.LISTED',
  budgetVersionAttachmentRemove: 'BUDGET_ATTACHMENT.REMOVED',
  budgetVersionCreate: 'BUDGET_VERSION.CREATED',
  budgetVersionDecide: 'BUDGET_VERSION.DECIDED',
  budgetVersionFormCheck: 'BUDGET_VERSION.FORM_CHECKED',
  budgetVersionGet: 'BUDGET_VERSION.FETCHED',
  budgetVersionHistoryList: 'BUDGET_VERSION.HISTORY_LISTED',
  budgetVersionList: 'BUDGET_VERSION.LISTED',
  budgetVersionSend: 'BUDGET_VERSION.SENT',
  budgetVersionUpdate: 'BUDGET_VERSION.UPDATED',
} as const;
