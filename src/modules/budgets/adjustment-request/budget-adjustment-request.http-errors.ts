import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { toBudgetAdjustmentApiException } from '../adjustment/budget-adjustment.http-errors';
import { BudgetAttachmentNotAttachableError } from '../attachment/budget-attachment.errors';
import { toBudgetAttachmentApiException } from '../attachment/budget-attachment.http-errors';
import {
  BudgetAdjustmentRequestFormInvalidError,
  BudgetAdjustmentRequestNotHeadError,
  BudgetAdjustmentRequestOpenExistsError,
} from './budget-adjustment-request.errors';

/** Maps the errors of the requests of the heads; what the adjustments, attachments and budgets answer is theirs. */
export function toBudgetAdjustmentRequestApiException(error: unknown): unknown {
  if (error instanceof BudgetAdjustmentRequestNotHeadError) {
    return new ApiException(HttpStatus.FORBIDDEN, {
      code: 'BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD',
      message: error.message,
      details: { costCenterId: error.costCenterId },
    });
  }
  if (error instanceof BudgetAdjustmentRequestOpenExistsError) {
    return new ApiException(HttpStatus.CONFLICT, {
      code: 'BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS',
      message: error.message,
      details: { requestId: error.requestId },
    });
  }
  if (error instanceof BudgetAdjustmentRequestFormInvalidError) {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
      code: 'BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID',
      message: error.message,
      details: error.details,
    });
  }
  if (error instanceof BudgetAttachmentNotAttachableError) {
    return toBudgetAttachmentApiException(error);
  }

  return toBudgetAdjustmentApiException(error);
}

const example = (error: Error) => errorExampleOf(toBudgetAdjustmentRequestApiException(error));

export const BUDGET_ADJUSTMENT_REQUEST_ERROR_EXAMPLES = {
  NOT_HEAD: example(new BudgetAdjustmentRequestNotHeadError('cost-center-1')),
  OPEN_EXISTS: example(new BudgetAdjustmentRequestOpenExistsError('request-1')),
  FORM_INVALID: example(
    new BudgetAdjustmentRequestFormInvalidError({
      problems: [{ kind: 'TOTAL_MISMATCH', row: 8, column: null, expected: '20000000', actual: '18000000' }],
      truncated: false,
    }),
  ),
} as const;
