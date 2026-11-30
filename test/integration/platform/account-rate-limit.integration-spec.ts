import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import type { RedisSettings } from '../../../src/infrastructure/redis/redis.config';
import { AccountRateLimiter } from '../../../src/infrastructure/security/account-rate-limit';
import { SecurityModule } from '../../../src/infrastructure/security/security.module';
import { ACCESS_TOKEN_VERIFIER } from '../../../src/infrastructure/security/tokens/access-token-verifier.port';
import { keysUnder, redisTestSettings, unreachableRedisSettings, withRedisPrefix } from '../../support/redis-harness';

const verifier = {
  provide: ACCESS_TOKEN_VERIFIER,
  useValue: { verify: () => Promise.reject(new Error('No HTTP token expected')) },
};
@Module({ providers: [verifier], exports: [verifier] })
class ProbeVerifierModule {}

async function contextFor(settings: RedisSettings): Promise<TestingModule> {
  const module = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        ignoreEnvFile: true,
        skipProcessEnv: true,
        isGlobal: true,
        load: [
          () => ({
            RATE_LIMIT_STORE: 'redis',
            RATE_LIMIT_LIMIT: 120,
            RATE_LIMIT_TTL_MS: 60_000,
            REDIS_HOST: settings.host,
            REDIS_PORT: settings.port,
            REDIS_USERNAME: settings.username,
            REDIS_PASSWORD: settings.password,
            REDIS_TLS: settings.tls,
            REDIS_KEY_PREFIX: settings.keyPrefix,
          }),
        ],
      }),
      SecurityModule.register({ verifierModule: ProbeVerifierModule }),
    ],
  }).compile();
  await module.init();
  return module;
}

describe('account rate limit with real Redis', () => {
  let redis: Awaited<ReturnType<typeof withRedisPrefix>>;
  const contexts: TestingModule[] = [];
  let first: AccountRateLimiter;
  let second: AccountRateLimiter;
  let unavailable: AccountRateLimiter;

  beforeAll(async () => {
    redis = await withRedisPrefix();
    for (const settings of [
      redisTestSettings(redis.prefix),
      redisTestSettings(redis.prefix),
      unreachableRedisSettings(redis.prefix),
    ]) {
      contexts.push(await contextFor(settings));
    }
    [first, second, unavailable] = contexts.map((context) => context.get(AccountRateLimiter));
  });

  afterAll(async () => {
    try {
      for (const context of contexts) await context.close();
    } finally {
      if (redis) await redis.cleanup();
    }
  });

  it('counts the same account across two Nest contexts and keeps the existing Redis hash-tag namespace', async () => {
    const input = { bucket: 'ai-invoice-reading' as const, appUserId: 'shared-user', limit: 2, windowMs: 60_000 };
    expect(await first.consume(input)).toEqual({ allowed: true, retryAfterMs: 0 });
    expect(await second.consume(input)).toEqual({ allowed: true, retryAfterMs: 0 });
    const blocked = await first.consume(input);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect(blocked.retryAfterMs).toBeLessThanOrEqual(60_000);
    expect(await second.consume({ ...input, appUserId: 'another-user' })).toEqual({ allowed: true, retryAfterMs: 0 });
    const keys = await keysUnder(redis.admin, redis.prefix);
    expect(keys).toContain(`${redis.prefix}:rl:{ai:ai-invoice-reading:shared-user:account}:hits`);
    expect(keys.every((key) => key.startsWith(`${redis.prefix}:rl:{ai:`))).toBe(true);
  });

  it('falls back to memory and refuses excess calls without throwing when Redis cannot connect', async () => {
    const input = { bucket: 'ai-invoice-reading' as const, appUserId: 'fallback-user', limit: 2, windowMs: 60_000 };
    const outcomes: boolean[] = [];
    for (let n = 0; n < 10; n += 1) outcomes.push((await unavailable.consume(input)).allowed);
    expect(outcomes).toEqual([true, true, false, false, false, false, false, false, false, false]);
  });
});
