import { HttpStatus } from '@nestjs/common';
import { FORBIDDEN_ERROR } from '../../../infrastructure/http/errors/access-errors';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toUnavailableApiException } from '../../../infrastructure/http/errors/service-unavailable';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { VALIDATION_ERROR_BODY } from '../../../infrastructure/http/pipes/zod-validation.pipe';
import { RoleRightError, RoleRightEvidenceInvalidError } from './role-right.errors';

const refuse = (status: HttpStatus, code: string, message: string, details?: Record<string, unknown>) =>
  new ApiException(status, { code: `ROLE_RIGHT.${code}`, message, ...(details ? { details } : {}) });

function roleRightException(error: RoleRightError | RoleRightEvidenceInvalidError): ApiException {
  if (error instanceof RoleRightEvidenceInvalidError) {
    return refuse(HttpStatus.UNPROCESSABLE_ENTITY, 'EVIDENCE_INVALID', error.message, { reason: error.reason });
  }
  const failure = error.failure;
  switch (failure.code) {
    case 'SOURCE_NOT_FOUND':
      return refuse(HttpStatus.NOT_FOUND, failure.code, 'The source of the role right was not found.');
    case 'BENEFICIARY_NOT_FOUND':
      return refuse(HttpStatus.NOT_FOUND, failure.code, 'The beneficiary was not found.');
    case 'FORBIDDEN':
      return new ApiException(HttpStatus.FORBIDDEN, FORBIDDEN_ERROR);
    case 'NOT_SPENDING_APPROVER':
      return refuse(HttpStatus.UNPROCESSABLE_ENTITY, failure.code, 'The beneficiary must be a spending approver.');
    case 'BENEFICIARY_NOT_ELIGIBLE':
      return refuse(HttpStatus.UNPROCESSABLE_ENTITY, failure.code, 'The beneficiary cannot receive a role right.', {
        reason: failure.reason,
      });
    case 'PAST_EXPECTED_END':
      return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
        ...VALIDATION_ERROR_BODY,
        details: { issues: [{ code: 'custom', path: 'expectedEndDate' }] },
      });
    case 'PERSONAL_ACCOUNT':
      return refuse(
        HttpStatus.UNPROCESSABLE_ENTITY,
        failure.code,
        'The account must belong to a company email domain.',
      );
    case 'EXPECTED_END_REQUIRED':
      return refuse(HttpStatus.UNPROCESSABLE_ENTITY, failure.code, 'An expected end date is required.', {
        path: 'expectedEndDate',
      });
    case 'SOURCE_NOT_POOL':
      return refuse(HttpStatus.CONFLICT, failure.code, 'The source cannot supply a role right.', {
        reason: failure.reason,
      });
    case 'NO_FREE_SEAT':
      return refuse(HttpStatus.CONFLICT, failure.code, 'There is no free seat or key in this source.', {
        reason: failure.reason,
      });
    case 'NEXT_PERIOD_RECORDED':
      return refuse(HttpStatus.CONFLICT, failure.code, 'The next period of the subscription has been recorded.', {
        nextPeriodStart: failure.nextPeriodStart,
      });
    case 'ALREADY_HELD':
      return refuse(HttpStatus.CONFLICT, failure.code, 'The beneficiary already holds this plan.');
    case 'IDENTIFIER_IN_USE':
      return refuse(HttpStatus.CONFLICT, failure.code, 'This account identifier is already in use.');
  }
}

export function toRoleRightApiException(error: unknown): unknown {
  if (error instanceof RoleRightError || error instanceof RoleRightEvidenceInvalidError)
    return roleRightException(error);

  return toUnavailableApiException(error) ?? error;
}

const example = (failure: ConstructorParameters<typeof RoleRightError>[0]) =>
  errorExampleOf(roleRightException(new RoleRightError(failure)));

export const ROLE_RIGHT_ERROR_EXAMPLES = {
  PAST_EXPECTED_END: example({ code: 'PAST_EXPECTED_END' }),
  SOURCE_NOT_FOUND: example({ code: 'SOURCE_NOT_FOUND' }),
  BENEFICIARY_NOT_FOUND: example({ code: 'BENEFICIARY_NOT_FOUND' }),
  NOT_SPENDING_APPROVER: example({ code: 'NOT_SPENDING_APPROVER' }),
  BENEFICIARY_NOT_ELIGIBLE: example({ code: 'BENEFICIARY_NOT_ELIGIBLE', reason: 'ACCESS_BLOCKED' }),
  PERSONAL_ACCOUNT: example({ code: 'PERSONAL_ACCOUNT' }),
  EXPECTED_END_REQUIRED: example({ code: 'EXPECTED_END_REQUIRED' }),
  EVIDENCE_INVALID: errorExampleOf(roleRightException(new RoleRightEvidenceInvalidError('NOT_FOUND'))),
  SOURCE_NOT_POOL: example({ code: 'SOURCE_NOT_POOL', reason: 'APPLICATION_RETIRED' }),
  NO_FREE_SEAT: example({ code: 'NO_FREE_SEAT', reason: 'NO_FREE_SEAT' }),
  NEXT_PERIOD_RECORDED: example({ code: 'NEXT_PERIOD_RECORDED', nextPeriodStart: '2027-01-01' }),
  ALREADY_HELD: example({ code: 'ALREADY_HELD' }),
  IDENTIFIER_IN_USE: example({ code: 'IDENTIFIER_IN_USE' }),
} as const;
