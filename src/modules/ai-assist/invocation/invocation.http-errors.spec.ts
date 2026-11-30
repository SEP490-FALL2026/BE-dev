import { AiDisabledError, AiProviderUnavailableError } from './invocation.errors';
import { toAiInvocationApiException } from './invocation.http-errors';

describe('shared AI HTTP errors', () => {
  it.each([
    [new AiDisabledError(), 403, 'AI.DISABLED', 'The AI feature is switched off.'],
    [new AiProviderUnavailableError(), 503, 'AI.PROVIDER_UNAVAILABLE', 'No AI service is available.'],
  ] as const)('maps %s to a stable status and code', (error, status, code, message) => {
    const response = toAiInvocationApiException(error, 'The AI feature is switched off.');
    expect(response?.getStatus()).toBe(status);
    expect(response?.getResponse()).toEqual({ code, message });
  });

  it('does not classify an unrelated failure as an AI refusal', () => {
    expect(toAiInvocationApiException(new Error('unrelated'), 'disabled')).toBeNull();
  });
});
