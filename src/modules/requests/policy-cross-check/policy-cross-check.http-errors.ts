import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { PolicyCrossCheckUnconfirmedError } from './policy-cross-check.errors';

export function toPolicyCrossCheckApiException(error: unknown): unknown {
  if (!(error instanceof PolicyCrossCheckUnconfirmedError)) return error;
  return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
    code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
    message: error.message,
    details: {
      mismatches: error.mismatches.map((item) => ({
        requestId: item.requestId,
        questionCode: item.questionCode,
        factCode: item.factCode,
        ...(item.heldPlanName === undefined ? {} : { heldPlanName: item.heldPlanName }),
        ...(item.heldPlans === undefined ? {} : { heldPlans: [...item.heldPlans] }),
        ...(item.groupName === undefined ? {} : { groupName: item.groupName }),
        ...(item.lineEmployeeId === null ? {} : { employeeId: item.lineEmployeeId }),
      })),
    },
  });
}

export const CROSS_CHECK_UNCONFIRMED_EXAMPLE = errorExampleOf(
  toPolicyCrossCheckApiException(
    new PolicyCrossCheckUnconfirmedError([
      {
        requestId: 'request_example',
        lineEmployeeId: null,
        questionCode: '1.2-08',
        systemResult: 'FAIL',
        factCode: 'SAME_GROUP_HELD',
        answer: 'YES',
        heldPlanName: 'Design Pro',
        groupName: 'Design',
      },
    ]),
  ),
);
