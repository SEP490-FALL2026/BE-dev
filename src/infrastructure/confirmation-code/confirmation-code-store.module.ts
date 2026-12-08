import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env-schema';
import { redisSettingsFrom, type RedisSettings } from '../redis/redis.config';
import { CONFIRMATION_CODE_STORE, type ConfirmationCodeStore } from './confirmation-code-store.port';
import { MemoryConfirmationCodeStore } from './memory-confirmation-code-store';
import { RedisConfirmationCodeStore } from './redis-confirmation-code-store';

function hasValidatedRedisConfig(config: ConfigService<EnvironmentVariables, true>): boolean {
  return (
    typeof config.get<unknown>('REDIS_HOST') === 'string' &&
    typeof config.get<unknown>('REDIS_PORT') === 'number' &&
    typeof config.get<unknown>('REDIS_USERNAME') === 'string' &&
    typeof config.get<unknown>('REDIS_PASSWORD') === 'string' &&
    typeof config.get<unknown>('REDIS_TLS') === 'boolean' &&
    typeof config.get<unknown>('REDIS_KEY_PREFIX') === 'string'
  );
}

/**
 * Fallback used only by the seed CLI graph (`InstallationConfigurationModule`), which intentionally skips Redis
 * environment validation. API and worker graphs always pass validated config through `redisSettingsFrom`.
 */
function readUnvalidatedSeedRedisSettings(config: ConfigService<EnvironmentVariables, true>): RedisSettings {
  const rawPort = config.get<unknown>('REDIS_PORT');
  const rawTls = config.get<unknown>('REDIS_TLS');
  return {
    host: config.get<string>('REDIS_HOST') ?? 'localhost',
    port: typeof rawPort === 'number' ? rawPort : Number(rawPort ?? 6379),
    username: config.get<string>('REDIS_USERNAME') ?? '',
    password: config.get<string>('REDIS_PASSWORD') ?? '',
    tls: rawTls === true || rawTls === 'true',
    keyPrefix: config.get<string>('REDIS_KEY_PREFIX') ?? 'slm',
  };
}

function resolveRedisSettings(config: ConfigService<EnvironmentVariables, true>): RedisSettings {
  if (hasValidatedRedisConfig(config)) return redisSettingsFrom(config);
  return readUnvalidatedSeedRedisSettings(config);
}

@Module({
  providers: [
    {
      provide: CONFIRMATION_CODE_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>): ConfirmationCodeStore => {
        const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';
        const mode =
          config.get<'redis' | 'memory'>('CONFIRMATION_CODE_STORE') ?? (nodeEnv === 'test' ? 'memory' : 'redis');
        if (mode === 'redis') return new RedisConfirmationCodeStore(resolveRedisSettings(config));
        return new MemoryConfirmationCodeStore(config.get<string>('REDIS_KEY_PREFIX') ?? 'slm');
      },
    },
  ],
  exports: [CONFIRMATION_CODE_STORE],
})
export class ConfirmationCodeStoreModule {}
