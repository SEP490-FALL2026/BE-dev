/**
 * Success messages of the new routes of budget-review-v2, written out as the literal expectations of the OpenAPI examples. One block for each
 * lane of the package: a lane writes into its own block only.
 */

// L2 review
const L2_REVIEW: Readonly<Record<string, string>> = {
  budgetReviewExplanationAttachmentDeclare: 'BUDGET_ATTACHMENT.DECLARED',
  budgetReviewFiguresGet: 'BUDGET_REVIEW.FIGURES_RETRIEVED',
  budgetReviewPeriodSignChallengeCreate: 'BUDGET_REVIEW.SIGNING_CODE_SENT',
};

// L3 transfer
const L3_TRANSFER: Readonly<Record<string, string>> = {
  budgetAdjustmentRequestAttachmentDeclare: 'BUDGET_ATTACHMENT.DECLARED',
  budgetAdjustmentRequestCreate: 'BUDGET_ADJUSTMENT_REQUEST.SUBMITTED',
  budgetAdjustmentRequestDecline: 'BUDGET_ADJUSTMENT_REQUEST.DECLINED',
  budgetAdjustmentRequestList: 'BUDGET_ADJUSTMENT_REQUEST.LISTED',
  budgetAdjustmentTransferChallengeCreate: 'BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT',
};

// L4 issue
const L4_ISSUE: Readonly<Record<string, string>> = {
  budgetVersionIssueChallengeCreate: 'BUDGET_VERSION.ISSUE_CODE_SENT',
  budgetVersionIssue: 'BUDGET_VERSION.ISSUED',
};

export const SUCCESS_MESSAGES_BRV2: Readonly<Record<string, string>> = { ...L2_REVIEW, ...L3_TRANSFER, ...L4_ISSUE };
