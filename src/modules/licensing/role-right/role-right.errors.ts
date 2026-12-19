import type { BusinessDate } from '../../../core/business-date';

type RoleRightFailure =
  | { code: 'SOURCE_NOT_FOUND' }
  | { code: 'BENEFICIARY_NOT_FOUND' }
  | { code: 'FORBIDDEN' }
  | { code: 'NOT_SPENDING_APPROVER' }
  | { code: 'BENEFICIARY_NOT_ELIGIBLE'; reason: 'LEFT' | 'ACCESS_BLOCKED' | 'NOT_STARTED' | 'CONTRACT_ENDED' }
  | { code: 'PAST_EXPECTED_END' }
  | { code: 'PERSONAL_ACCOUNT' }
  | { code: 'EXPECTED_END_REQUIRED' }
  | {
      code: 'SOURCE_NOT_POOL';
      reason: 'LINE_NOT_SERVING' | 'MEMBER_COUNTED' | 'SUBSCRIPTION_ENDING' | 'NOT_ACCOUNT_KEY' | 'APPLICATION_RETIRED';
    }
  | { code: 'NO_FREE_SEAT'; reason: 'NO_FREE_SEAT' | 'NO_FREE_KEY' | 'LOT_RESERVED_FOR_REQUEST' }
  | { code: 'NEXT_PERIOD_RECORDED'; nextPeriodStart: BusinessDate }
  | { code: 'ALREADY_HELD' }
  | { code: 'IDENTIFIER_IN_USE' };

export class RoleRightError extends Error {
  constructor(readonly failure: RoleRightFailure) {
    super(failure.code);
  }
}

export class RoleRightEvidenceInvalidError extends Error {
  constructor(readonly reason: string) {
    super('The evidence could not be attached to this role right.');
  }
}
