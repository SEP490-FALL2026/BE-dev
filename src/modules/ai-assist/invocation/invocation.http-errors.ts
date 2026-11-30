import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { AiDisabledError, AiProviderUnavailableError } from './invocation.errors';

/** The legacy caller supplies its original wording; the shared codes and statuses stay identical. */
export function toAiInvocationApiException(error: unknown, disabledMessage: string): ApiException | null {
  if (error instanceof AiDisabledError) {
    return new ApiException(HttpStatus.FORBIDDEN, { code: 'AI.DISABLED', message: disabledMessage });
  }
  if (error instanceof AiProviderUnavailableError) {
    return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, {
      code: 'AI.PROVIDER_UNAVAILABLE',
      message: 'No AI service is available.',
    });
  }
  return null;
}
