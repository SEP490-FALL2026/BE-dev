import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { BudgetCommitmentExistsError, BudgetCommitmentNotHoldableError } from '../../budgets/public/budgets.errors';
import { FinanceSetupIncompleteError } from '../../organization/public/organization.errors';
import { AccessRequestGroupUsesLinesError, AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { toAccessRequestApiException } from '../access-request/access-request.http-errors';
import type { ReturnReason } from './spend-decision.policy';
import {
  SpendBatchNotFoundError,
  SpendConfirmationNotInBatchError,
  SpendDecisionRefusedError,
  SpendNotHeadError,
  SpendNotInQueueError,
  SpendReplyNoteNotInBatchError,
  SpendReserveRefusedError,
  SpendReviewNotFoundError,
  SpendSupplementRefusedError,
} from './spend.errors';
import { toChecklistApiException } from '../../policies/public/policy-checklist.http-errors';

const refuse = (status: HttpStatus, code: string, message: string): ApiException =>
  new ApiException(status, { code, message });

/** Maps the errors of the check of the budget and of the spend steps to their HTTP answers; the rest are the request's own. */
export function toSpendApiException(error: unknown): unknown {
  const checklist = toChecklistApiException(error);
  if (checklist) return checklist;
  if (error instanceof SpendReviewNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'SPEND.REVIEW_NOT_FOUND', error.message);
  }
  if (error instanceof SpendNotHeadError) return refuse(HttpStatus.FORBIDDEN, 'SPEND.NOT_HEAD', error.message);
  if (error instanceof SpendNotInQueueError) {
    return new ApiException(HttpStatus.CONFLICT, {
      code: 'SPEND.NOT_IN_QUEUE',
      message: error.message,
      details: { requestId: error.requestId },
    });
  }
  if (error instanceof SpendBatchNotFoundError) {
    return refuse(HttpStatus.NOT_FOUND, 'SPEND.BATCH_NOT_FOUND', error.message);
  }
  if (error instanceof SpendConfirmationNotInBatchError) {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
      code: 'SPEND_BATCH.CONFIRMATION_NOT_IN_BATCH',
      message: error.message,
      details: { requestId: error.requestId },
    });
  }
  if (error instanceof SpendReplyNoteNotInBatchError) {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
      code: 'SPEND.REPLY_NOTE_NOT_IN_BATCH',
      message: error.message,
      details: { requestIds: [...error.requestIds] },
    });
  }
  if (error instanceof SpendReserveRefusedError) {
    return refuse(
      error.reason === 'RESERVE_CONFIRMER_IS_BENEFICIARY' ? HttpStatus.FORBIDDEN : HttpStatus.CONFLICT,
      `SPEND.${error.reason}`,
      error.message,
    );
  }
  if (error instanceof SpendDecisionRefusedError) {
    const forbidden = error.reason === 'NOT_THE_ASSIGNEE' || error.reason === 'OWN_REQUEST';

    return refuse(forbidden ? HttpStatus.FORBIDDEN : HttpStatus.CONFLICT, `SPEND.${error.reason}`, error.message);
  }
  if (error instanceof SpendSupplementRefusedError) {
    return refuse(HttpStatus.CONFLICT, `SPEND.SUPPLEMENT_${error.reason}`, error.message);
  }
  // The commitment the approval holds is refused (a safety net after the check of the budget): the same answers as the budget's own routes.
  if (error instanceof BudgetCommitmentNotHoldableError) {
    return new ApiException(HttpStatus.CONFLICT, {
      code: 'BUDGET.COMMITMENT_NOT_HOLDABLE',
      message: error.message,
      details: error.year === null ? { reason: error.reason } : { reason: error.reason, year: error.year },
    });
  }
  if (error instanceof BudgetCommitmentExistsError) {
    return new ApiException(HttpStatus.CONFLICT, {
      code: 'BUDGET.COMMITMENT_EXISTS',
      message: error.message,
      details: { year: error.year },
    });
  }

  return toAccessRequestApiException(error);
}

/**
 * The answer of a spend decision that was checked again and went back to the head instead of being decided: the check now blocks the request
 * (`OVER_RESERVE`, `NO_APPROVED_BUDGET` — also when the Cost Center changed — `PRICE_EXPIRED`), or it uses the reserve and the head has not
 * confirmed it (`RESERVE_UNCONFIRMED`). A decision never judges the cap of the
 * reserve (`RESERVE_DRAW_OVER_CAP` is a reason of a first check only). Nothing was decided; the requester and the head are told.
 */
export function toRecheckedApiException(
  reasons: readonly ReturnReason[],
  to: 'HEAD' | 'REQUESTER' = 'HEAD',
  overBy?: string | null,
): ApiException {
  return new ApiException(HttpStatus.CONFLICT, {
    code: to === 'REQUESTER' ? 'SPEND.RECHECKED_RETURNED_TO_REQUESTER' : 'SPEND.RECHECKED_RETURNED_TO_HEAD',
    message:
      to === 'REQUESTER'
        ? 'The request was checked again and went back to its requester for revision. Nothing was decided.'
        : 'The request was checked again, is blocked or uses the reserve the head has not confirmed, and went back to its head. Nothing was decided.',
    details: { reasons: [...reasons], ...(to === 'REQUESTER' ? { overBy: overBy ?? null } : {}) },
  });
}

const example = (error: Error) => errorExampleOf(toSpendApiException(error));

/** The answers above as OpenAPI examples, each produced by the mapper that gives it at runtime (OPENAPI-EXAMPLE.1). */
export const SPEND_ERROR_EXAMPLES = {
  REQUEST_NOT_FOUND: example(new AccessRequestNotFoundError()),
  GROUP_USES_LINES: example(new AccessRequestGroupUsesLinesError()),
  REVIEW_NOT_FOUND: example(new SpendReviewNotFoundError()),
  FINANCE_SETUP_INCOMPLETE: example(new FinanceSetupIncompleteError('<department-id>')),
  NOT_HEAD: example(new SpendNotHeadError()),
  NOT_IN_QUEUE: example(new SpendNotInQueueError('<request-id>')),
  BATCH_NOT_FOUND: example(new SpendBatchNotFoundError()),
  CONFIRMATION_NOT_IN_BATCH: example(new SpendConfirmationNotInBatchError('<request-id>')),
  REPLY_NOTE_NOT_IN_BATCH: example(new SpendReplyNoteNotInBatchError(['<request-id>'])),
  RESERVE_NOT_PENDING: example(new SpendReserveRefusedError('RESERVE_NOT_PENDING')),
  RESERVE_CONFIRMER_IS_BENEFICIARY: example(new SpendReserveRefusedError('RESERVE_CONFIRMER_IS_BENEFICIARY')),
  NOT_THE_ASSIGNEE: example(new SpendDecisionRefusedError('NOT_THE_ASSIGNEE')),
  OWN_REQUEST: example(new SpendDecisionRefusedError('OWN_REQUEST')),
  NO_SPEND_STEP: example(new SpendDecisionRefusedError('NO_SPEND_STEP')),
  STEP_NOT_PENDING: example(new SpendDecisionRefusedError('STEP_NOT_PENDING')),
  NOT_CHECKABLE: example(new SpendDecisionRefusedError('NOT_CHECKABLE')),
  COMMITMENT_NOT_HOLDABLE: example(new BudgetCommitmentNotHoldableError('NO_APPROVED_BUDGET', 2026)),
  COMMITMENT_EXISTS: example(new BudgetCommitmentExistsError(2026)),
  RECHECKED_RETURNED_TO_HEAD: example(toRecheckedApiException(['OVER_RESERVE'])),
  RECHECKED_RETURNED_TO_REQUESTER: example(toRecheckedApiException(['OVER_RESERVE'], 'REQUESTER', '1')),
} as const;
