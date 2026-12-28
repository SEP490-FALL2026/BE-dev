import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { toUnavailableApiException } from '../../../infrastructure/http/errors/service-unavailable';
import { PersonalDataRateLimitedError } from './personal-data.errors';

export const PERSONAL_DATA_RATE_LIMIT_EXAMPLE = {
  code: 'PERSONAL_DATA.RATE_LIMITED',
  message: 'Personal data export limit reached (5 times per 24 hours). Retry after {retryAfterSeconds} seconds.',
  details: { retryAfterSeconds: 86400 },
};

/** Maps personal-data export domain errors to HTTP exceptions. */
export function toPersonalDataApiException(error: unknown): unknown {
  if (error instanceof PersonalDataRateLimitedError) {
    return new ApiException(HttpStatus.TOO_MANY_REQUESTS, {
      code: 'PERSONAL_DATA.RATE_LIMITED',
      message: `Personal data export limit reached (5 times per 24 hours). Retry after ${error.retryAfterSeconds} seconds.`,
      details: { retryAfterSeconds: error.retryAfterSeconds },
    });
  }

  return toUnavailableApiException(error) ?? error;
}
