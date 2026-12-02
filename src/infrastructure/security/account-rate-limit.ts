import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';

export interface AccountRateLimitInput {
  bucket: 'ai-invoice-reading' | 'purchase-invoice-signing-code';
  appUserId: string;
  limit: number;
  windowMs: number;
}

@Injectable()
export class AccountRateLimiter {
  private readonly logger = new Logger(AccountRateLimiter.name);

  constructor(@Optional() @Inject(ThrottlerStorage) private readonly storage?: ThrottlerStorage) {
    if (!this.storage) {
      this.logger.warn(
        'ThrottlerStorage is not registered in this module graph; AccountRateLimiter is running fail-open (non-HTTP CLI graph only).',
      );
    }
  }

  async consume(input: AccountRateLimitInput): Promise<{ allowed: boolean; retryAfterMs: number }> {
    if (!this.storage) return { allowed: true, retryAfterMs: 0 };
    const record = await this.storage.increment(
      `ai:${input.bucket}:${input.appUserId}`,
      input.windowMs,
      input.limit,
      input.windowMs,
      'account',
    );
    const allowed = !record.isBlocked && record.totalHits <= input.limit;
    const retrySeconds = record.isBlocked ? record.timeToBlockExpire : record.timeToExpire;
    return { allowed, retryAfterMs: allowed ? 0 : Math.max(0, retrySeconds) * 1000 };
  }
}
