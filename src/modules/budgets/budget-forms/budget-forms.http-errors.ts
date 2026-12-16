import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { toBudgetApiException } from '../budget/budget.http-errors';
import {
  BudgetVersionFormAttachmentInvalidError,
  BudgetVersionFormInvalidError,
  BudgetVersionFormTooManyLinesError,
} from './budget-forms.errors';

export function toBudgetFormsApiException(error: unknown): unknown {
  if (error instanceof BudgetVersionFormAttachmentInvalidError) {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
      code: 'VALIDATION_ERROR',
      message: error.message,
      details: { issues: [{ code: 'custom', path: ['formAttachmentId'], message: error.message }] },
    });
  }
  if (error instanceof BudgetVersionFormInvalidError) {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
      code: 'BUDGET_VERSION.FORM_INVALID',
      message: error.message,
      details: error.details,
    });
  }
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

export const VERSION_FORM_INVALID_EXAMPLE = errorExampleOf(
  toBudgetFormsApiException(
    new BudgetVersionFormInvalidError({
      problems: [
        { kind: 'BASE_MISMATCH', row: null, column: 'Số chốt (VND)', expected: '50000000', actual: '57000000' },
      ],
      truncated: false,
    }),
  ),
);
