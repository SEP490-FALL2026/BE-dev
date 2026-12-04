import { EvidenceFileInvalidError, EvidenceFileRequiredError } from '../../../core/evidence/evidence.errors';
import { ApiException } from './api.exception';
import { toEvidenceApiException } from './evidence-errors';

describe('toEvidenceApiException', () => {
  it.each([
    {
      error: new EvidenceFileRequiredError('accountLock.evidenceDocumentIds', 'OFFBOARDING_EVIDENCE', 3),
      details: { field: 'accountLock.evidenceDocumentIds', purpose: 'OFFBOARDING_EVIDENCE', maxFiles: 3 },
    },
    { error: new EvidenceFileInvalidError('DUPLICATE'), details: { problem: 'DUPLICATE' } },
  ])('maps $error.code to an HTTP 422 response', ({ error, details }) => {
    const response = toEvidenceApiException(error);
    expect(response).toBeInstanceOf(ApiException);
    if (response instanceof ApiException) {
      expect(response.getStatus()).toBe(422);
      expect(response.getResponse()).toEqual({ code: error.code, message: error.message, details });
    }
  });

  it('passes through unrelated errors', () => {
    const error = new Error('unrelated');
    expect(toEvidenceApiException(error)).toBe(error);
  });
});
