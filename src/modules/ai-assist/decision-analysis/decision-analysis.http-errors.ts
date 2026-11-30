import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { DecisionAnalysisError } from './decision-analysis.errors';

const statuses: Record<DecisionAnalysisError['reason'], HttpStatus> = {
  NOT_FOUND: HttpStatus.NOT_FOUND,
  NOT_STEP_HOLDER: HttpStatus.FORBIDDEN,
  EMPLOYEE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  UNEXPECTED_EMPLOYEE: HttpStatus.UNPROCESSABLE_ENTITY,
};

export function toDecisionAnalysisApiException(error: unknown): unknown {
  return error instanceof DecisionAnalysisError
    ? new ApiException(statuses[error.reason], {
        code: error.reason === 'UNEXPECTED_EMPLOYEE' ? 'VALIDATION_ERROR' : `DECISION_ANALYSIS.${error.reason}`,
        message: error.message,
      })
    : error;
}

export function decisionAnalysisErrorExample(reason: DecisionAnalysisError['reason']) {
  return errorExampleOf(toDecisionAnalysisApiException(new DecisionAnalysisError(reason)));
}
