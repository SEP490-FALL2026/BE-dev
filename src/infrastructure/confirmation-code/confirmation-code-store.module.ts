import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env-schema';
import { redisSettingsFrom } from '../redis/redis.config';
import { CONFIRMATION_CODE_STORE, type ConfirmationCodeStore } from './confirmation-code-store.port';
import { MemoryConfirmationCodeStore } from './memory-confirmation-code-store';
import { RedisConfirmationCodeStore } from './redis-confirmation-code-store';

@Module({
  providers: [
    {
      provide: CONFIRMATION_CODE_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>): ConfirmationCodeStore => {
        const mode = config.get('CONFIRMATION_CODE_STORE', { infer: true });
        if (mode === 'redis') return new RedisConfirmationCodeStore(redisSettingsFrom(config));
        return new MemoryConfirmationCodeStore(config.get('REDIS_KEY_PREFIX', { infer: true }));
      },
    },
  ],
  exports: [CONFIRMATION_CODE_STORE],
})
export class ConfirmationCodeStoreModule {}
