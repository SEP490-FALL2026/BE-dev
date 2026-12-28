export class PersonalDataRateLimitedError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('Personal data export rate limit exceeded.');
  }
}

export class PersonalDataUnavailableError extends Error {
  constructor(message: string) {
    super(message);
  }
}
