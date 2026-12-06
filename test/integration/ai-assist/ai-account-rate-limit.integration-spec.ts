import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../src/infrastructure/config/env-schema';
import { AccountRateLimiter } from '../../../src/infrastructure/security/account-rate-limit';
import { createRateLimitStorage } from '../../../src/infrastructure/security/rate-limit.options';
import { keysUnder, redisTestSettings, unreachableRedisSettings, withRedisPrefix } from '../../support/redis-harness';

const scoped = (settings: ReturnType<typeof redisTestSettings>) => {
  const config = new ConfigService<EnvironmentVariables, true>({
    RATE_LIMIT_STORE: 'redis',
    REDIS_HOST: settings.host,
    REDIS_PORT: settings.port,
    REDIS_USERNAME: settings.username,
    REDIS_PASSWORD: settings.password,
    REDIS_TLS: settings.tls,
    REDIS_KEY_PREFIX: settings.keyPrefix,
  });
  const store = createRateLimitStorage(config, new Logger('InvoiceReadingRateLimit'));
  if (!('onApplicationBootstrap' in store)) throw new Error('Expected Redis storage with a memory fallback');
  return store;
};

describe('invoice reading account quota in Redis', () => {
  it('blocks submission 21 in the hour and falls back to the same limit when Redis cannot connect', async () => {
    const redis = await withRedisPrefix();
    const available = scoped(redisTestSettings(redis.prefix));
    const unavailable = scoped(unreachableRedisSettings(redis.prefix));
    try {
      await Promise.all([available.onApplicationBootstrap(), unavailable.onApplicationBootstrap()]);
      for (const store of [available, unavailable]) {
        const limiter = new AccountRateLimiter(store);
        const input = {
          bucket: 'ai-invoice-reading' as const,
          appUserId: 'invoice-reader',
          limit: 20,
          windowMs: 3_600_000,
        };
        const decisions: boolean[] = [];
        for (let index = 0; index < 21; index += 1) decisions.push((await limiter.consume(input)).allowed);
        expect(decisions.slice(0, 20)).toEqual(Array<boolean>(20).fill(true));
        expect(decisions[20]).toBe(false);
      }
      expect(await keysUnder(redis.admin, redis.prefix)).toContain(
        redis.prefix + ':rl:{ai:ai-invoice-reading:invoice-reader:account}:hits',
      );
    } finally {
      await Promise.allSettled([available.onApplicationShutdown(), unavailable.onApplicationShutdown()]);
      await redis.cleanup();
    }
  });
});
