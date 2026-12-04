import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { toBudgetAdjustmentApiException } from '../adjustment/budget-adjustment.http-errors';
import {
  BudgetAdjustmentRequestNotHeadError,
  BudgetAdjustmentRequestOpenExistsError,
} from './budget-adjustment-request.errors';

/** Maps the errors of the requests of the heads; what the adjustments and the budgets answer is theirs. */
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

  return toBudgetAdjustmentApiException(error);
}

const example = (error: Error) => errorExampleOf(toBudgetAdjustmentRequestApiException(error));

export const BUDGET_ADJUSTMENT_REQUEST_ERROR_EXAMPLES = {
  NOT_HEAD: example(new BudgetAdjustmentRequestNotHeadError('cost-center-1')),
  OPEN_EXISTS: example(new BudgetAdjustmentRequestOpenExistsError('request-1')),
} as const;
