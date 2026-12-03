import { HttpStatus } from '@nestjs/common';
import { EvidenceFileInvalidError, EvidenceFileRequiredError } from '../../../core/evidence/evidence.errors';
import { errorExampleOf } from '../openapi-error-examples';
import { ApiException } from './api.exception';

export function toEvidenceApiException(error: unknown): unknown {
  if (error instanceof EvidenceFileRequiredError) {
    const { code, message, field, purpose, maxFiles } = error;
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, { code, message, details: { field, purpose, maxFiles } });
  }
  if (error instanceof EvidenceFileInvalidError) {
    const { code, message } = error;
    const problem = String(error.problem);
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, { code, message, details: { problem } });
  }
  return error;
}

export function evidenceWriteExamples(purpose: string) {
  return [
    errorExampleOf(toEvidenceApiException(new EvidenceFileRequiredError('evidenceDocumentIds', purpose, 3))),
    errorExampleOf(toEvidenceApiException(new EvidenceFileInvalidError('PURPOSE_MISMATCH'))),
  ];
}
