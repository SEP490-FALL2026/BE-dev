import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { ConfirmationRefusedError } from './confirmation.errors';
import type { ConfirmationRefusal } from './confirmation.types';

const ANSWERS: Record<ConfirmationRefusal, { status: HttpStatus; message: string }> = {
  STATEMENT_NOT_ACCEPTED: { status: HttpStatus.UNPROCESSABLE_ENTITY, message: 'The statement has to be accepted.' },
  STATEMENT_OUTDATED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'The statement has changed since the code was sent. Ask for a new code.',
  },
  CODE_INVALID: { status: HttpStatus.UNPROCESSABLE_ENTITY, message: 'The code is wrong.' },
  CODE_EXPIRED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      'The code can no longer be used: it expired, was used or was replaced, or it is not for this act. Ask for a new code.',
  },
  CODE_LOCKED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'The code is locked after 5 wrong attempts. Ask for a new code.',
  },
  CODE_IN_PROGRESS: {
    status: HttpStatus.CONFLICT,
    message: 'This confirmation code is already being processed. Wait a moment and retry.',
  },
  SUBJECT_MISMATCH: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'What is confirmed has changed since the code was sent. Ask for a new code.',
  },
  RATE_LIMITED: { status: HttpStatus.TOO_MANY_REQUESTS, message: 'Too many codes were asked. Try again later.' },
  NO_LOGIN_EMAIL: { status: HttpStatus.CONFLICT, message: 'Your account has no login email to send a code to.' },
};

/**
 * The refusals of a confirmation code, turned into what the route says (`CONFIRMATION.<reason>`). Null for any other error, so a route that
 * confirms asks this first and its own mapper next.
 */
export function toConfirmationApiException(error: unknown): ApiException | null {
  if (!(error instanceof ConfirmationRefusedError)) return null;
  const { status, message } = ANSWERS[error.reason];

  return new ApiException(status, {
    code: `CONFIRMATION.${error.reason}`,
    message,
    ...(error.details ? { details: { ...error.details } } : {}),
  });
}

const example = (reason: ConfirmationRefusal, details?: ConfirmationRefusedError['details']) =>
  errorExampleOf(toConfirmationApiException(new ConfirmationRefusedError(reason, details)));

/** The examples of the answers above, for the routes that document them. */
export const CONFIRMATION_ERROR_EXAMPLES = {
  STATEMENT_NOT_ACCEPTED: example('STATEMENT_NOT_ACCEPTED'),
  STATEMENT_OUTDATED: example('STATEMENT_OUTDATED', { currentVersion: 'BT-EXEC-1' }),
  CODE_INVALID: example('CODE_INVALID', { attemptsLeft: 4 }),
  CODE_EXPIRED: example('CODE_EXPIRED'),
  CODE_LOCKED: example('CODE_LOCKED'),
  CODE_IN_PROGRESS: example('CODE_IN_PROGRESS'),
  SUBJECT_MISMATCH: example('SUBJECT_MISMATCH'),
  RATE_LIMITED: example('RATE_LIMITED', { retryAfterSeconds: 60 }),
  NO_LOGIN_EMAIL: example('NO_LOGIN_EMAIL'),
} as const;
