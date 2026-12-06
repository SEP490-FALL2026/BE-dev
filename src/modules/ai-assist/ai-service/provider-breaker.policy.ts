import {
  AiServiceAnswerInvalidError,
  AiServiceDocumentUnreadableError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
} from './ai-service.errors';

export const BREAKER_FAILURES = 5;
export const BREAKER_WINDOW_MS = 600_000;
export const BREAKER_PAUSE_MS = 300_000;

export class ProviderBreaker {
  private failures: number[] = [];
  private pausedUntil: number | null = null;
  private trial = false;

  constructor(private readonly transition: (state: 'open' | 'closed') => void = () => undefined) {}

  allows(nowMs: number): boolean {
    if (this.pausedUntil === null) return true;
    if (nowMs < this.pausedUntil || this.trial) return false;
    this.trial = true;
    return true;
  }

  recordFailure(nowMs: number): void {
    this.failures = this.failures.filter((at) => nowMs - at <= BREAKER_WINDOW_MS);
    this.failures.push(nowMs);
    if (this.pausedUntil === null && this.failures.length < BREAKER_FAILURES) return;
    if (this.pausedUntil === null || this.trial) this.transition('open');
    this.pausedUntil = nowMs + BREAKER_PAUSE_MS;
    this.trial = false;
  }

  recordSuccess(): void {
    if (this.pausedUntil !== null) this.transition('closed');
    this.failures = [];
    this.pausedUntil = null;
    this.trial = false;
  }

  recordCallError(error: unknown, nowMs: number): void {
    if (
      error instanceof AiServiceTimeoutError ||
      error instanceof AiServiceUnavailableError ||
      error instanceof AiServiceNotConfiguredError
    ) {
      this.recordFailure(nowMs);
    } else if (error instanceof AiServiceAnswerInvalidError || error instanceof AiServiceDocumentUnreadableError) {
      this.recordSuccess();
    }
  }

  cancelTrial(): void {
    this.trial = false;
  }
}
