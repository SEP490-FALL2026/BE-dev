import { HttpStatus } from '@nestjs/common';
import { ConfirmationRefusedError } from './confirmation.errors';
import { CONFIRMATION_ERROR_EXAMPLES, toConfirmationApiException } from './confirmation.http-errors';
import type { ConfirmationRefusal } from './confirmation.types';

describe('confirmation.http-errors (SPEC 6.1)', () => {
  it.each<[ConfirmationRefusal, HttpStatus, Record<string, string | number> | undefined]>([
    ['STATEMENT_NOT_ACCEPTED', HttpStatus.UNPROCESSABLE_ENTITY, undefined],
    ['STATEMENT_OUTDATED', HttpStatus.UNPROCESSABLE_ENTITY, { currentVersion: 'BT-EXEC-1' }],
    ['CODE_INVALID', HttpStatus.UNPROCESSABLE_ENTITY, { attemptsLeft: 4 }],
    ['CODE_EXPIRED', HttpStatus.UNPROCESSABLE_ENTITY, undefined],
    ['CODE_LOCKED', HttpStatus.UNPROCESSABLE_ENTITY, undefined],
    ['SUBJECT_MISMATCH', HttpStatus.UNPROCESSABLE_ENTITY, undefined],
    ['RATE_LIMITED', HttpStatus.TOO_MANY_REQUESTS, { retryAfterSeconds: 60 }],
    ['NO_LOGIN_EMAIL', HttpStatus.CONFLICT, undefined],
  ])('answers %s with %i and the code CONFIRMATION.<reason>', (reason, status, details) => {
    const answer = toConfirmationApiException(new ConfirmationRefusedError(reason, details));

    expect(answer?.getStatus()).toBe(status);
    expect(answer?.getResponse()).toEqual({
      code: `CONFIRMATION.${reason}`,
      message: expect.any(String) as string,
      ...(details ? { details } : {}),
    });
    expect(CONFIRMATION_ERROR_EXAMPLES[reason].code).toBe(`CONFIRMATION.${reason}`);
  });

  it('answers null for any other error, so the mapper of the route is asked next', () => {
    expect(toConfirmationApiException(new Error('other'))).toBeNull();
  });
});
