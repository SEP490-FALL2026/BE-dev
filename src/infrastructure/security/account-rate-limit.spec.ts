import { Logger } from '@nestjs/common';
import { ThrottlerModule, ThrottlerStorageService, type ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { AccountRateLimiter } from './account-rate-limit';
import { FallbackThrottlerStorage } from './fallback-throttler.storage';

const input = { bucket: 'ai-invoice-reading' as const, appUserId: 'user-a', limit: 2, windowMs: 60_000 };

describe('AccountRateLimiter', () => {
  let memory: ThrottlerStorageService;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') });
    memory = new ThrottlerStorageService();
  });

  afterEach(() => {
    memory.onApplicationShutdown();
    jest.useRealTimers();
  });

  it('allows exactly the limit then reports the block in milliseconds', async () => {
    const limiter = new AccountRateLimiter(memory);
    expect(await limiter.consume(input)).toEqual({ allowed: true, retryAfterMs: 0 });
    expect(await limiter.consume(input)).toEqual({ allowed: true, retryAfterMs: 0 });
    expect(await limiter.consume(input)).toEqual({ allowed: false, retryAfterMs: 60_000 });
    jest.advanceTimersByTime(60_001);
    expect(await limiter.consume(input)).toEqual({ allowed: true, retryAfterMs: 0 });
  });

  it('shares the account key across consumers but isolates another account', async () => {
    const first = new AccountRateLimiter(memory);
    const second = new AccountRateLimiter(memory);
    await first.consume(input);
    await second.consume(input);
    expect((await first.consume(input)).allowed).toBe(false);
    expect(await second.consume({ ...input, appUserId: 'user-b' })).toEqual({ allowed: true, retryAfterMs: 0 });
  });

  it('uses the required account namespace and honors a blocked counter even when hits were cleared', async () => {
    const increment = jest.fn<ReturnType<ThrottlerStorage['increment']>, Parameters<ThrottlerStorage['increment']>>(
      () => Promise.resolve({ totalHits: 0, timeToExpire: 60, isBlocked: true, timeToBlockExpire: 7 }),
    );
    const limiter = new AccountRateLimiter({ increment });
    expect(await limiter.consume(input)).toEqual({ allowed: false, retryAfterMs: 7000 });
    expect(increment).toHaveBeenCalledWith('ai:ai-invoice-reading:user-a', 60_000, 2, 60_000, 'account');
  });

  it('continues enforcing the limit through the existing memory fallback when Redis is unavailable', async () => {
    const primary: ThrottlerStorage = { increment: () => Promise.reject(new Error('unreachable Redis')) };
    const storage = new FallbackThrottlerStorage(primary, memory, null, {
      warn: jest.fn(),
      log: jest.fn(),
      error: jest.fn(),
    });
    try {
      const limiter = new AccountRateLimiter(storage);
      const results = [];
      for (let n = 0; n < 3; n += 1) results.push((await limiter.consume(input)).allowed);
      expect(results).toEqual([true, true, false]);
    } finally {
      await storage.onApplicationShutdown();
    }
  });
});

describe('AccountRateLimiter (M-4)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs a startup warning once when ThrottlerStorage is absent and fails open', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const limiter = new AccountRateLimiter(undefined);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('ThrottlerStorage');

    await expect(
      limiter.consume({ bucket: 'purchase-invoice-signing-code', appUserId: 'u-1', limit: 20, windowMs: 3_600_000 }),
    ).resolves.toEqual({ allowed: true, retryAfterMs: 0 });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('resolves ThrottlerStorage when ThrottlerModule is mounted (HTTP graph) and enforces limits without warning', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const mod = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
      providers: [AccountRateLimiter],
    }).compile();

    const limiter = mod.get(AccountRateLimiter);
    expect(warn).not.toHaveBeenCalled();

    const first = await limiter.consume({
      bucket: 'purchase-invoice-signing-code',
      appUserId: 'u-2',
      limit: 1,
      windowMs: 60_000,
    });
    const second = await limiter.consume({
      bucket: 'purchase-invoice-signing-code',
      appUserId: 'u-2',
      limit: 1,
      windowMs: 60_000,
    });
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
    expect(second.retryAfterMs).toBeGreaterThan(0);

    await mod.close();
  });

  it('enforces limits with an explicit ThrottlerStorage mock', async () => {
    const storage = {
      increment: jest.fn().mockResolvedValue({
        totalHits: 21,
        timeToExpire: 42,
        isBlocked: true,
        timeToBlockExpire: 42,
      }),
    } as unknown as ThrottlerStorage;

    const limiter = new AccountRateLimiter(storage);
    await expect(
      limiter.consume({ bucket: 'purchase-invoice-signing-code', appUserId: 'u-3', limit: 20, windowMs: 3_600_000 }),
    ).resolves.toEqual({ allowed: false, retryAfterMs: 42_000 });
  });
});
