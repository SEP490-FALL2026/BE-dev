import { HttpStatus } from '@nestjs/common';
import { FORBIDDEN_ERROR } from '../../../../infrastructure/http/errors/access-errors';
import { ApiException } from '../../../../infrastructure/http/errors/api.exception';
import { toUnavailableApiException } from '../../../../infrastructure/http/errors/service-unavailable';
import { errorExampleOf } from '../../../../infrastructure/http/openapi-error-examples';
import { DeviceNotFoundError } from '../../../devices/public/devices.errors';
import { UsageCorrectionForbiddenError, UsageCorrectionSelfChangeError } from './usage-correction.errors';

/** Maps usage correction domain refusals to HTTP status and API error codes. */
export function toUsageCorrectionApiException(error: unknown): unknown {
  if (error instanceof ApiException) return error;
  if (error instanceof DeviceNotFoundError) {
    return new ApiException(HttpStatus.NOT_FOUND, { code: 'DEVICE.NOT_FOUND', message: error.message });
  }
  if (error instanceof UsageCorrectionSelfChangeError) {
    return new ApiException(HttpStatus.FORBIDDEN, {
      code: 'USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN',
      message: error.message,
    });
  }
  if (error instanceof UsageCorrectionForbiddenError) {
    return new ApiException(HttpStatus.FORBIDDEN, FORBIDDEN_ERROR);
  }

  return toUnavailableApiException(error) ?? error;
}

export const USAGE_CORRECTION_ERROR_EXAMPLES = {
  DEVICE_NOT_FOUND: errorExampleOf(toUsageCorrectionApiException(new DeviceNotFoundError())),
  SELF_CHANGE_FORBIDDEN: errorExampleOf(toUsageCorrectionApiException(new UsageCorrectionSelfChangeError())),
} as const;
