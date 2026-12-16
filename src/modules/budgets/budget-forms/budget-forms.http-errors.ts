import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { toBudgetApiException } from '../budget/budget.http-errors';
import { BudgetVersionFormTooManyLinesError } from './budget-forms.errors';

export function toBudgetFormsApiException(error: unknown): unknown {
  if (error instanceof BudgetVersionFormTooManyLinesError) {
    return new ApiException(HttpStatus.CONFLICT, {
      code: 'BUDGET_VERSION.FORM_TOO_MANY_LINES',
      message: error.message,
    });
  }
  return toBudgetApiException(error);
}

export const FORM_TOO_MANY_LINES_EXAMPLE = errorExampleOf(
  toBudgetFormsApiException(new BudgetVersionFormTooManyLinesError()),
);
