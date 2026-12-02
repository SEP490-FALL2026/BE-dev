import { HttpStatus } from '@nestjs/common';
import { EvidenceFileInvalidError, EvidenceFileRequiredError } from '../../../core/evidence/evidence.errors';
import { ApiException } from './api.exception';

export function toEvidenceApiException(error: unknown): unknown {
  if (error instanceof EvidenceFileRequiredError) {
    const { code, message, field, purpose, maxFiles } = error;
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, { code, message, details: { field, purpose, maxFiles } });
  }
  if (error instanceof EvidenceFileInvalidError) {
    const { code, message, problem } = error;
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, { code, message, details: { problem } });
  }
  return error;
}
