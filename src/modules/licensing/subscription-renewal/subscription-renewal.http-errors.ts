import { HttpStatus } from '@nestjs/common';
import { EvidenceFileInvalidError, EvidenceFileRequiredError } from '../../../core/evidence/evidence.errors';
import { MoneyOutOfRangeError, MoneyScaleExceededError } from '../../../core/money/money.errors';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toMoneyApiException } from '../../../infrastructure/http/errors/money-errors';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { toProvisioningApiException } from '../provisioning/provisioning.http-errors';
import { RenewalError, type RenewalProblem } from './subscription-renewal.errors';

const ANSWERS: Readonly<Record<RenewalProblem, { status: HttpStatus; message: string }>> = {
  NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'There is no renewal or subscription with this id.' },
  READ_FORBIDDEN: {
    status: HttpStatus.FORBIDDEN,
    message: 'Only the IT Admin and Finance read the renewals.',
  },
  NOT_RESPONSIBLE: {
    status: HttpStatus.FORBIDDEN,
    message: 'Only the IT Admin responsible for the subscription records its renewal.',
  },
  NOT_RENEWABLE: {
    status: HttpStatus.CONFLICT,
    message:
      'Only a fixed-seat live shared-pool term has an adjustment point (PERPETUAL, INTERNAL, NOT_POOL_TERM, NOT_ACTIVE, ALREADY_CONTINUED, CANCELLED, MEMBER_COUNTED).',
  },
  CONTRACT_DATA_INCOMPLETE: {
    status: HttpStatus.CONFLICT,
    message:
      'The subscription has no cancellation deadline, renewal day or end date to count from: complete its contract data first.',
  },
  ALREADY_PROPOSED: {
    status: HttpStatus.CONFLICT,
    message:
      'The result of this period is already recorded, or a renewal of before still waits for its outcome (details.renewalId, when it is known).',
  },
  BEFORE_ADJUSTMENT_POINT: {
    status: HttpStatus.CONFLICT,
    message: 'The point of adjustment of this period has not come: the result is recorded from that day.',
  },
  QUANTITY_NOT_SEATS_NEEDED: {
    status: HttpStatus.CONFLICT,
    message: 'The quantity is not the seats the next period needs: read the count again and record that number.',
  },
  CANCEL_NOT_ALLOWED: {
    status: HttpStatus.CONFLICT,
    message:
      'The subscription cannot be cancelled while seats are needed, seats are still in effect or a request for the plan is open.',
  },
  VENDOR_MINIMUM_EVIDENCE_REQUIRED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Choose a valid subscription line to carry the vendor minimum above the required seats.',
  },
  QUANTITY_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      'The quantity does not fit the choice: a renewal names the seats bought, a reduction fewer, an increase more, and a cancellation none.',
  },
  NOT_AWAITING_OUTCOME: { status: HttpStatus.CONFLICT, message: 'The renewal is not waiting for its outcome.' },
  OUTCOME_MISMATCH: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'This outcome is not the decision: record what the vendor did as a different outcome.',
  },
  EXCESS_NOT_REVOKED: {
    status: HttpStatus.CONFLICT,
    message: 'More seats are still in use than the new period buys: take the excess back first.',
  },
  SEATS_HAVE_OPEN_TASKS: {
    status: HttpStatus.CONFLICT,
    message: 'A seat to carry to the new period still has an open task of the provisioning queue.',
  },
  PLAN_ALREADY_SERVED: {
    status: HttpStatus.CONFLICT,
    message: 'Another subscription already serves this plan in the workspace.',
  },
  PERIOD_REFUSED: {
    status: HttpStatus.CONFLICT,
    message: 'The new period cannot be recorded as the continuation of this one.',
  },
  NEXT_PERIOD_REQUIRED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      'Record the new period the vendor made, unless the cancellation was carried out or a monthly plan was refused.',
  },
  LINE_QUANTITY_NOT_TARGET: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'One or more line quantities do not match the computed renewal target for that line.',
  },
  REDUCTION_AFTER_DEADLINE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Seat counts cannot be reduced below the deadline seat count after the annual deadline has passed.',
  },
  LINES_REQUIRED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'This subscription period has multiple lines: submit per-line quantities in `lines[]`.',
  },
};

/**
 * Maps the refusals of the renewal routes to their codes (`SUBSCRIPTION_RENEWAL.*`); the money of a new period and the refusals
 * of the revocation gate keep their own codes.
 */
export function toRenewalApiException(error: unknown): unknown {
  if (error instanceof RenewalError) {
    const answer = ANSWERS[error.problem];

    return new ApiException(answer.status, {
      code: `SUBSCRIPTION_RENEWAL.${error.problem}`,
      message: answer.message,
      ...(Object.keys(error.details).length > 0 ? { details: error.details } : {}),
    });
  }
  const money = toMoneyApiException(error);
  if (money !== error) return money;

  return toProvisioningApiException(error);
}

const example = (error: Error) => errorExampleOf(toRenewalApiException(error));
const renewal = (problem: RenewalProblem, details?: Record<string, unknown>) =>
  example(new RenewalError(problem, details));

/** The answers above as OpenAPI examples, each produced by the mapper that gives it at runtime (OPENAPI-EXAMPLE.1). */
export const RENEWAL_ERROR_EXAMPLES = {
  FILE_REQUIRED: example(new EvidenceFileRequiredError('evidenceDocumentIds', 'RENEWAL_EVIDENCE', 3)),
  FILE_INVALID: example(new EvidenceFileInvalidError('PURPOSE_MISMATCH')),
  NOT_FOUND: renewal('NOT_FOUND'),
  READ_FORBIDDEN: renewal('READ_FORBIDDEN'),
  NOT_RESPONSIBLE: renewal('NOT_RESPONSIBLE'),
  NOT_RENEWABLE: renewal('NOT_RENEWABLE', { reason: 'ALREADY_CONTINUED' }),
  CONTRACT_DATA_INCOMPLETE: renewal('CONTRACT_DATA_INCOMPLETE'),
  ALREADY_PROPOSED: renewal('ALREADY_PROPOSED', { renewalId: '<renewal-id>' }),
  BEFORE_ADJUSTMENT_POINT: renewal('BEFORE_ADJUSTMENT_POINT', {
    adjustmentPointOn: '2026-11-24',
    deadline: '2026-12-01',
  }),
  QUANTITY_NOT_SEATS_NEEDED: renewal('QUANTITY_NOT_SEATS_NEEDED', {
    seatsNeeded: 8,
    vendorMinimumSeats: 5,
    target: 8,
    quantity: 7,
  }),
  CANCEL_NOT_ALLOWED: renewal('CANCEL_NOT_ALLOWED', {
    seatsNeeded: 8,
    emergencySeats: 0,
    heldPastRenewal: 6,
    pendingContinuations: 1,
    approvedAwaitingGrant: 1,
    activeSeatsToday: 7,
    openRequests: 1,
  }),
  VENDOR_MINIMUM_EVIDENCE_REQUIRED: renewal('VENDOR_MINIMUM_EVIDENCE_REQUIRED', {
    seatsNeeded: 3,
    vendorMinimumSeats: 5,
  }),
  QUANTITY_INVALID: renewal('QUANTITY_INVALID'),
  NOT_AWAITING_OUTCOME: renewal('NOT_AWAITING_OUTCOME'),
  OUTCOME_MISMATCH: renewal('OUTCOME_MISMATCH'),
  EXCESS_NOT_REVOKED: renewal('EXCESS_NOT_REVOKED', { seatsInUse: 89, quantity: 88 }),
  SEATS_HAVE_OPEN_TASKS: renewal('SEATS_HAVE_OPEN_TASKS', { seats: 1 }),
  PERIOD_REFUSED: renewal('PERIOD_REFUSED', { reason: 'ALREADY_RENEWED' }),
  PLAN_ALREADY_SERVED: renewal('PLAN_ALREADY_SERVED', {
    planId: 'c8d4ea0f-802a-4b20-9954-3cf8e20085d0',
    subscriptionId: 'a1c8ee86-712f-4853-a9ce-f875bb1bbdc8',
  }),
  NEXT_PERIOD_REQUIRED: renewal('NEXT_PERIOD_REQUIRED'),
  LINE_QUANTITY_NOT_TARGET: renewal('LINE_QUANTITY_NOT_TARGET', {
    lines: [{ subscriptionLineId: '<line-id>', target: 11, quantity: 12 }],
  }),
  REDUCTION_AFTER_DEADLINE: renewal('REDUCTION_AFTER_DEADLINE', {
    lines: [{ subscriptionLineId: '<line-id>', minimum: 12 }],
  }),
  LINES_REQUIRED: renewal('LINES_REQUIRED', { lineCount: 2 }),
  // The price of a period is in dong, which has no decimals: a price in another currency is PERIOD_REFUSED (PRICE_NOT_VND) before the amount is read.
  MONEY_SCALE_EXCEEDED: example(new MoneyScaleExceededError(0, 'nextPeriod.unitPrice')),
  MONEY_OUT_OF_RANGE: example(new MoneyOutOfRangeError('nextPeriod.unitPrice')),
} as const;
