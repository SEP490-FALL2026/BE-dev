/** The feature is switched off before its source is read or a call is admitted. */
export class AiDisabledError extends Error {
  constructor() {
    super('The AI summary of the queue is switched off.');
    this.name = 'AiDisabledError';
  }
}

export class AiProviderUnavailableError extends Error {
  constructor() {
    super('No AI service is available.');
    this.name = 'AiProviderUnavailableError';
  }
}
