import { HttpStatus } from '@nestjs/common';
import {
  CurrencyNotSupportedError,
  MoneyOutOfRangeError,
  MoneyScaleExceededError,
} from '../../../core/money/money.errors';
import { FORBIDDEN_ERROR } from '../../../infrastructure/http/errors/access-errors';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toMoneyApiException } from '../../../infrastructure/http/errors/money-errors';
import { toUnavailableApiException } from '../../../infrastructure/http/errors/service-unavailable';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { isCheckViolation, isUniqueViolation } from '../../../infrastructure/database/unique-violation';
import { FinanceSetupIncompleteError } from '../../organization/public/organization.errors';
import { BudgetCommitmentExistsError, BudgetCommitmentNotHoldableError } from '../public/budgets.errors';
import {
  BudgetCycleDeadlinesInvalidError,
  BudgetCycleExistsError,
  BudgetCycleNotFoundError,
  BudgetCycleHasAttachmentsError,
  BudgetCycleCeilingDocumentMissingError,
  BudgetCycleFormTooLargeError,
  BudgetCycleAlreadyOpenError,
  BudgetCycleDeadlinePassedError,
  BudgetCycleLockedError,
  BudgetCycleReserveLockedByReviewError,
  BudgetCycleNotDraftError,
  BudgetCycleNotLockedError,
  BudgetCycleNotOpenError,
  BudgetCycleReasonRequiredError,
  BudgetCycleReserveOverCeilingError,
  BudgetCycleReserveOverShareCapError,
  BudgetCycleReserveOverAllocationError,
  BudgetCycleYearPastError,
  BudgetCommitmentNotFoundError,
  BudgetCommitmentRefusedError,
  BudgetCostCenterNotFoundError,
  BudgetCurrencyError,
  BudgetDecisionRefusedError,
  BudgetNotAHistoryReaderError,
  BudgetNotAReaderError,
  BudgetNotFinanceError,
  BudgetVersionNumberTakenError,
  BudgetVersionAttachmentRequiredError,
  BudgetCurrentExistsError,
  BudgetBaselineVersionNotAllowedError,
  BudgetBaseReasonRequiredError,
  BudgetBelowCarriedOverError,
  BudgetBelowCarriedOverWithPendingError,
  BudgetCostCenterRequiredError,
  BudgetCycleCurrencyMismatchError,
  BudgetOverAnnualCeilingError,
  BudgetNotYourCostCenterError,
  BudgetProposalFormInvalidError,
  BudgetProposalNotFoundError,
  BudgetProposalOpenError,
  BudgetProposalStateError,
  BudgetReasonRequiredError,
  BudgetVersionInFlightError,
  BudgetVersionNotAwaitingIssueError,
  BudgetVersionNotEditableError,
  BudgetVersionNotFoundError,
  BudgetYearEndedError,
} from './budget.errors';

const refuse = (
  status: HttpStatus,
  code: string,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): ApiException => new ApiException(status, { code, message, ...(details ? { details } : {}) });

const PROPOSAL_ACTIONS = {
  WITHDRAW: 'BUDGET.PROPOSAL_CANNOT_WITHDRAW',
  RETURN: 'BUDGET.PROPOSAL_CANNOT_RETURN',
  RESUBMIT: 'BUDGET.PROPOSAL_CANNOT_RESUBMIT',
  REVIEW: 'BUDGET.PROPOSAL_NOT_SUBMITTED',
} as const;

/** Maps the errors of the budget routes to their HTTP answers; a database that cannot answer is a 503. */
export function toBudgetApiException(error: unknown): unknown {
  if (error instanceof ApiException) return error;

  if (error instanceof BudgetProposalFormInvalidError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.PROPOSAL_FORM_INVALID', error.message, error.details);
  }
  if (error instanceof BudgetProposalNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'BUDGET.PROPOSAL_NOT_FOUND', error.message);
  }
  if (error instanceof BudgetVersionNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'BUDGET.VERSION_NOT_FOUND', error.message);
  }
  if (error instanceof BudgetCostCenterNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'BUDGET.COST_CENTER_NOT_FOUND', error.message);
  }
  if (error instanceof BudgetCommitmentNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'BUDGET.COMMITMENT_NOT_FOUND', error.message);
  }
  if (error instanceof BudgetCommitmentRefusedError) {
    const invalid = error.reason === 'REASON_REQUIRED' || error.reason === 'AMOUNT_NOT_POSITIVE';

    return refuse(
      invalid ? HttpStatus.UNPROCESSABLE_ENTITY : HttpStatus.CONFLICT,
      `BUDGET.COMMITMENT_${error.reason}`,
      error.message,
      error.year === null ? undefined : { year: error.year },
    );
  }
  if (error instanceof BudgetCommitmentExistsError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET.COMMITMENT_EXISTS', error.message, { year: error.year });
  }
  if (error instanceof BudgetCommitmentNotHoldableError) {
    return refuse(
      HttpStatus.CONFLICT,
      'BUDGET.COMMITMENT_NOT_HOLDABLE',
      error.message,
      error.year === null ? { reason: error.reason } : { reason: error.reason, year: error.year },
    );
  }
  if (error instanceof BudgetDecisionRefusedError) {
    return error.reason === 'NOT_SENT'
      ? refuse(HttpStatus.CONFLICT, 'BUDGET.VERSION_NOT_SENT', error.message)
      : refuse(HttpStatus.FORBIDDEN, `BUDGET.${error.reason}`, error.message);
  }
  if (error instanceof BudgetNotAReaderError || error instanceof BudgetNotAHistoryReaderError) {
    return refuse(HttpStatus.FORBIDDEN, 'AUTHORIZATION.FORBIDDEN', error.message);
  }
  // What the role guard of the route answers, for the change reached without it (F13): the same code and message.
  if (error instanceof BudgetNotFinanceError) {
    return refuse(HttpStatus.FORBIDDEN, FORBIDDEN_ERROR.code, FORBIDDEN_ERROR.message);
  }
  // The department has no Cost Center in use yet (`QĐ-87d(1)`): Finance makes one first. Nothing was written (F27).
  if (error instanceof FinanceSetupIncompleteError) {
    return refuse(HttpStatus.CONFLICT, 'FINANCE.SETUP_INCOMPLETE', error.message, { departmentId: error.departmentId });
  }
  if (error instanceof BudgetVersionAttachmentRequiredError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET_VERSION.ATTACHMENT_REQUIRED', error.message);
  }
  if (error instanceof BudgetVersionNumberTakenError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET.VERSION_NUMBER_TAKEN', error.message);
  }
  if (error instanceof BudgetBaselineVersionNotAllowedError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET.BASELINE_VERSION_NOT_ALLOWED', error.message, { reason: error.reason });
  }
  if (error instanceof BudgetOverAnnualCeilingError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_VERSION.OVER_CEILING', error.message, {
      overBy: error.gapMinor.toString(),
      availableMinor: error.availableMinor.toString(),
    });
  }
  if (error instanceof BudgetCycleCurrencyMismatchError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET.CYCLE_CURRENCY_MISMATCH', error.message, {
      cycleCurrency: error.cycleCurrency,
      versionCurrency: error.versionCurrency,
    });
  }
  if (error instanceof BudgetBaseReasonRequiredError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.BASE_REASON_REQUIRED', error.message);
  }
  if (error instanceof BudgetBelowCarriedOverError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.BELOW_CARRIED_OVER', error.message, {
      carriedOverMinor: error.carriedOverMinor.toString(),
      totalMinor: error.totalMinor.toString(),
      shortfallMinor: error.shortfallMinor.toString(),
    });
  }
  if (error instanceof BudgetBelowCarriedOverWithPendingError) {
    const { carriedOverMinor, pendingCarriedOverMinor, totalMinor, shortfallMinor } = error.details;
    return refuse(HttpStatus.CONFLICT, 'BUDGET.BELOW_CARRIED_OVER_WITH_PENDING', error.message, {
      carriedOverMinor: carriedOverMinor.toString(),
      pendingCarriedOverMinor: pendingCarriedOverMinor.toString(),
      totalMinor: totalMinor.toString(),
      shortfallMinor: shortfallMinor.toString(),
    });
  }
  if (error instanceof BudgetCostCenterRequiredError) {
    return refuse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'BUDGET.COST_CENTER_REQUIRED',
      error.message,
      error.costCenterIds.length > 0 ? { costCenterIds: [...error.costCenterIds] } : undefined,
    );
  }
  if (error instanceof BudgetNotYourCostCenterError) {
    return refuse(HttpStatus.FORBIDDEN, 'BUDGET.NOT_YOUR_COST_CENTER', error.message);
  }
  if (error instanceof BudgetCycleNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'BUDGET.CYCLE_NOT_FOUND', error.message);
  }
  if (error instanceof BudgetCycleHasAttachmentsError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.HAS_ATTACHMENTS', error.message);
  }
  if (error instanceof BudgetCycleCeilingDocumentMissingError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.CEILING_DOCUMENT_MISSING', error.message);
  }
  if (error instanceof BudgetCycleFormTooLargeError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.FORM_TOO_LARGE', error.message);
  }
  if (error instanceof BudgetCycleExistsError || isUniqueViolation(error, 'budget_cycles_organization_id_year_key')) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET.CYCLE_EXISTS', 'The budget cycle of that year already exists.');
  }
  if (error instanceof BudgetCycleYearPastError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.CYCLE_YEAR_PAST', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleDeadlinesInvalidError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.CYCLE_DEADLINES_INVALID', error.message);
  }
  if (error instanceof BudgetCycleReasonRequiredError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.CYCLE_REASON_REQUIRED', error.message);
  }
  if (error instanceof BudgetCycleLockedError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.LOCKED', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleReserveLockedByReviewError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleNotDraftError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.NOT_DRAFT', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleAlreadyOpenError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.ALREADY_OPEN', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleDeadlinePassedError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET_CYCLE.DEADLINE_PASSED', error.message);
  }
  if (error instanceof BudgetCycleNotOpenError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.NOT_OPEN', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleNotLockedError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.NOT_LOCKED', error.message, { year: error.year });
  }
  if (error instanceof BudgetCycleReserveOverCeilingError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET_CYCLE.RESERVE_OVER_CEILING', error.message);
  }
  if (error instanceof BudgetCycleReserveOverShareCapError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP', error.message, {
      percent: error.percent,
      capPercent: error.capPercent,
    });
  }
  if (error instanceof BudgetCycleReserveOverAllocationError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_CYCLE.RESERVE_OVER_ALLOCATION', error.message, {
      allocated: error.allocatedMinor.toString(),
      available: error.availableMinor.toString(),
    });
  }
  if (error instanceof BudgetYearEndedError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.YEAR_ENDED', error.message, { year: error.year });
  }
  if (error instanceof BudgetCurrencyError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'BUDGET.CURRENCY_NOT_REPORTING', error.message, {
      currency: error.currency,
      reporting: error.reporting,
    });
  }
  if (error instanceof BudgetReasonRequiredError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, `BUDGET.${error.what}_REASON_REQUIRED`, error.message);
  }
  if (error instanceof BudgetProposalOpenError) {
    return refuse(
      HttpStatus.CONFLICT,
      'BUDGET.PROPOSAL_ALREADY_OPEN',
      error.message,
      error.proposalId === null ? undefined : { proposalId: error.proposalId },
    );
  }
  if (error instanceof BudgetProposalStateError) {
    return refuse(HttpStatus.CONFLICT, PROPOSAL_ACTIONS[error.action], error.message, { state: error.state });
  }
  if (error instanceof BudgetVersionNotEditableError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET.VERSION_NOT_EDITABLE', error.message, { state: error.state });
  }
  if (error instanceof BudgetVersionNotAwaitingIssueError) {
    return refuse(HttpStatus.CONFLICT, 'BUDGET_VERSION.NOT_AWAITING_ISSUE', error.message, {
      versionId: error.versionId,
      state: error.state,
    });
  }
  if (error instanceof BudgetVersionInFlightError) {
    return refuse(
      HttpStatus.CONFLICT,
      'BUDGET.VERSION_IN_FLIGHT',
      error.message,
      error.versionId === null ? undefined : { versionId: error.versionId },
    );
  }
  if (error instanceof BudgetCurrentExistsError) {
    return refuse(
      HttpStatus.CONFLICT,
      'BUDGET.CURRENT_EXISTS',
      error.message,
      error.versionId === null ? undefined : { versionId: error.versionId },
    );
  }
  // A race between two writers of the same Cost Center and year is stopped by the partial unique indexes. The loser
  // answers exactly what the check before the write answers: one code, one message (Owner, Prompt 02, 26/10/2026).
  // A unique violation names the index (in the message of the driver) and, with the pg adapter, its columns. An index is recognised by
  // its name, and by its columns only when no other index has them: `budget_proposals_open_key`, `budget_versions_current_key` and
  // `budget_versions_in_flight_key` all have (cost_center_id, year), so those three are told apart by their names alone and the columns
  // are never guessed from.
  if (isUniqueViolation(error, 'budget_proposals_open_key')) {
    return toBudgetApiException(new BudgetProposalOpenError());
  }
  if (isUniqueViolation(error, 'budget_versions_current_key')) {
    return refuse(
      HttpStatus.CONFLICT,
      'BUDGET.CURRENT_EXISTS',
      'The Cost Center already has a current budget for this year.',
    );
  }
  // Another writer took the number of the next version first (F39): its own code, not the one of a version in progress.
  // The key is named in the error when Prisma has no columns to name, and its columns (the number is the one only it has) when it has.
  if (isUniqueViolation(error, 'budget_versions_cost_center_id_year_number_key', '"number"')) {
    return toBudgetApiException(new BudgetVersionNumberTakenError());
  }
  if (
    isUniqueViolation(
      error,
      'budget_versions_in_flight_key',
      'budget_versions_rejected_predecessor_id_key',
      '"rejected_predecessor_id"',
    )
  ) {
    return toBudgetApiException(new BudgetVersionInFlightError());
  }
  // The rules of the successor of a proposal (spec J.1) that the database keeps when two writers meet: the loser answers what the
  // check before the write answers.
  if (
    isUniqueViolation(error, 'budget_proposals_successor_of_proposal_id_key', '"successor_of_proposal_id"') ||
    isCheckViolation(
      error,
      'budget_proposals_succession_guard',
      'budget_proposals_succession_check',
      'budget_proposals_succession_consistent',
    )
  ) {
    return toBudgetApiException(new BudgetProposalOpenError());
  }
  if (isCheckViolation(error, 'budget_versions_rejected_predecessor_guard')) {
    return toBudgetApiException(new BudgetProposalStateError('REVIEW', 'REVIEWED'));
  }

  const money = toMoneyApiException(error);
  if (money !== error) return money;

  return toUnavailableApiException(error) ?? error;
}

const example = (error: Error) => errorExampleOf(toBudgetApiException(error));

/**
 * What the 403 of the reads of the versions says: the service lets Finance and the spending approver read them
 * (`requireVersionReader`); the routes themselves have no role guard.
 */
export const VERSION_READERS_DESCRIPTION = 'Only Finance and the spending approver read the versions of a budget.';

/** The answers above as OpenAPI examples, each produced by the mapper that gives it at runtime (OPENAPI-EXAMPLE.1). */
export const BUDGET_ERROR_EXAMPLES = {
  PROPOSAL_FORM_INVALID: example(
    new BudgetProposalFormInvalidError({
      problems: [{ kind: 'FILE_UNREADABLE', row: null, column: null, expected: null, actual: null }],
      truncated: false,
    }),
  ),
  PROPOSAL_NOT_FOUND: example(new BudgetProposalNotFoundError()),
  VERSION_NOT_FOUND: example(new BudgetVersionNotFoundError()),
  COST_CENTER_NOT_FOUND: example(new BudgetCostCenterNotFoundError()),
  COMMITMENT_NOT_FOUND: example(new BudgetCommitmentNotFoundError()),
  COMMITMENT_NOT_HELD: example(new BudgetCommitmentRefusedError('NOT_HELD', 2026)),
  COMMITMENT_REQUEST_OPEN: example(new BudgetCommitmentRefusedError('REQUEST_OPEN')),
  NOT_SPENDING_APPROVER: example(new BudgetDecisionRefusedError('NOT_SPENDING_APPROVER')),
  CONFLICT_OF_INTEREST: example(new BudgetDecisionRefusedError('CONFLICT_OF_INTEREST')),
  OWN_VERSION: example(new BudgetDecisionRefusedError('OWN_VERSION')),
  VERSION_NOT_SENT: example(new BudgetDecisionRefusedError('NOT_SENT')),
  NOT_A_READER: example(new BudgetNotAReaderError()),
  NOT_A_HISTORY_READER: example(new BudgetNotAHistoryReaderError()),
  FINANCE_SETUP_INCOMPLETE: example(new FinanceSetupIncompleteError('<department-id>')),
  // Not shown in the routes: the year lock lets two writers of a Cost Center and year take the number one after the other.
  VERSION_NUMBER_TAKEN: example(new BudgetVersionNumberTakenError()),
  NOT_YOUR_COST_CENTER: example(new BudgetNotYourCostCenterError()),
  COST_CENTER_REQUIRED: example(new BudgetCostCenterRequiredError(['<cost-center-id>', '<cost-center-id>'])),
  OVER_ANNUAL_CEILING: example(new BudgetOverAnnualCeilingError(1n, 100n)),
  BASELINE_VERSION_NOT_ALLOWED: example(new BudgetBaselineVersionNotAllowedError('HAS_PROPOSAL')),
  CYCLE_CURRENCY_MISMATCH: example(new BudgetCycleCurrencyMismatchError('VND', 'USD')),
  BASE_REASON_REQUIRED: example(new BudgetBaseReasonRequiredError()),
  BELOW_CARRIED_OVER: example(new BudgetBelowCarriedOverError(2_000_000n, 1_500_000n)),
  BELOW_CARRIED_OVER_WITH_PENDING: example(
    new BudgetBelowCarriedOverWithPendingError({
      carriedOverMinor: 2_000_000n,
      pendingCarriedOverMinor: 500_000n,
      totalMinor: 2_500_000n,
      shortfallMinor: 300_000n,
    }),
  ),
  YEAR_ENDED: example(new BudgetYearEndedError(2025)),
  CYCLE_NOT_FOUND: example(new BudgetCycleNotFoundError()),
  CYCLE_HAS_ATTACHMENTS: example(new BudgetCycleHasAttachmentsError()),
  CYCLE_CEILING_DOCUMENT_MISSING: example(new BudgetCycleCeilingDocumentMissingError()),
  CYCLE_FORM_TOO_LARGE: example(new BudgetCycleFormTooLargeError()),
  CYCLE_EXISTS: example(new BudgetCycleExistsError(2027)),
  CYCLE_YEAR_PAST: example(new BudgetCycleYearPastError(2025)),
  CYCLE_DEADLINES_INVALID: example(new BudgetCycleDeadlinesInvalidError()),
  CYCLE_REASON_REQUIRED: example(new BudgetCycleReasonRequiredError()),
  CYCLE_LOCKED: example(new BudgetCycleLockedError(2027)),
  CYCLE_RESERVE_LOCKED_BY_REVIEW: example(new BudgetCycleReserveLockedByReviewError(2027)),
  ATTACHMENT_REQUIRED: example(new BudgetVersionAttachmentRequiredError()),
  CYCLE_NOT_DRAFT: example(new BudgetCycleNotDraftError(2027)),
  CYCLE_ALREADY_OPEN: example(new BudgetCycleAlreadyOpenError(2027)),
  CYCLE_DEADLINE_PASSED: example(new BudgetCycleDeadlinePassedError()),
  CYCLE_RESERVE_OVER_CEILING: example(new BudgetCycleReserveOverCeilingError()),
  CYCLE_RESERVE_OVER_SHARE_CAP: example(new BudgetCycleReserveOverShareCapError(31, 30)),
  CYCLE_RESERVE_OVER_ALLOCATION: example(new BudgetCycleReserveOverAllocationError(1750000000n, 1740000000n)),
  CYCLE_NOT_OPEN: example(new BudgetCycleNotOpenError(2027)),
  CYCLE_NOT_LOCKED: example(new BudgetCycleNotLockedError(2027)),
  CURRENCY_NOT_REPORTING: example(new BudgetCurrencyError('USD', 'VND')),
  // Not shown yet: two writers at once answer the same code with the message given for the unique index above.
  PROPOSAL_ALREADY_OPEN: example(new BudgetProposalOpenError('<proposal-id>')),
  PROPOSAL_CANNOT_WITHDRAW: example(new BudgetProposalStateError('WITHDRAW', 'REVIEWED')),
  PROPOSAL_CANNOT_RETURN: example(new BudgetProposalStateError('RETURN', 'REVIEWED')),
  PROPOSAL_CANNOT_RESUBMIT: example(new BudgetProposalStateError('RESUBMIT', 'SUBMITTED')),
  PROPOSAL_NOT_SUBMITTED: example(new BudgetProposalStateError('REVIEW', 'WITHDRAWN')),
  VERSION_NOT_EDITABLE: example(new BudgetVersionNotEditableError('SENT')),
  VERSION_NOT_AWAITING_ISSUE: example(new BudgetVersionNotAwaitingIssueError('<version-id>', 'SENT')),
  VERSION_IN_FLIGHT: example(new BudgetVersionInFlightError('<version-id>')),
  CURRENT_EXISTS: example(new BudgetCurrentExistsError('<version-id>')),
  ADJUSTMENT_REASON_REQUIRED: example(new BudgetReasonRequiredError('ADJUSTMENT')),
  MONEY_SCALE_EXCEEDED: example(new MoneyScaleExceededError(2, 'requestedAmount')),
  MONEY_OUT_OF_RANGE: example(new MoneyOutOfRangeError('requestedAmount')),
  CURRENCY_NOT_SUPPORTED: example(new CurrencyNotSupportedError('XYZ', 'requestedAmount')),
} as const;
