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

export type BreakerPermit = 'CLOSED' | 'TRIAL' | 'DENIED';
export type BreakerGrantedPermit = Exclude<BreakerPermit, 'DENIED'>;

export class ProviderBreaker {
  private failures: number[] = [];
  private pausedUntil: number | null = null;
  private trial = false;

  constructor(private readonly transition: (state: 'open' | 'closed') => void = () => undefined) {}

  allows(nowMs: number): BreakerPermit {
    if (this.pausedUntil === null) return 'CLOSED';
    if (nowMs < this.pausedUntil || this.trial) return 'DENIED';
    this.trial = true;
    return 'TRIAL';
  }

  recordFailure(nowMs: number, permit: BreakerGrantedPermit = 'CLOSED'): void {
    if (permit === 'CLOSED') {
      if (this.pausedUntil !== null || this.trial) return;
      this.failures = this.failures.filter((at) => nowMs - at <= BREAKER_WINDOW_MS);
      this.failures.push(nowMs);
      if (this.failures.length < BREAKER_FAILURES) return;
      this.transition('open');
      this.pausedUntil = nowMs + BREAKER_PAUSE_MS;
      return;
    }
    if (!this.trial) return;
    this.transition('open');
    this.pausedUntil = nowMs + BREAKER_PAUSE_MS;
    this.trial = false;
  }

  recordSuccess(permit: BreakerGrantedPermit = 'CLOSED'): void {
    if (permit === 'CLOSED') {
      if (this.pausedUntil !== null || this.trial) return;
      this.failures = [];
      return;
    }
    if (!this.trial) return;
    this.transition('closed');
    this.failures = [];
    this.pausedUntil = null;
    this.trial = false;
  }

  recordCallError(error: unknown, nowMs: number, permit: BreakerGrantedPermit = 'CLOSED'): void {
    if (
      error instanceof AiServiceTimeoutError ||
      error instanceof AiServiceUnavailableError ||
      error instanceof AiServiceNotConfiguredError
    ) {
      this.recordFailure(nowMs, permit);
    } else if (error instanceof AiServiceAnswerInvalidError || error instanceof AiServiceDocumentUnreadableError) {
      this.recordSuccess(permit);
    }
  }

  cancelTrial(): void {
    this.trial = false;
  }
}
