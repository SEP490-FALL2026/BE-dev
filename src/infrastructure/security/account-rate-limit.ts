import { Inject, Injectable, Optional } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';

export interface AccountRateLimitInput {
  bucket: 'ai-invoice-reading' | 'purchase-invoice-signing-code';
  appUserId: string;
  limit: number;
  windowMs: number;
}

@Injectable()
export class AccountRateLimiter {
  constructor(@Optional() @Inject(ThrottlerStorage) private readonly storage?: ThrottlerStorage) {}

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
