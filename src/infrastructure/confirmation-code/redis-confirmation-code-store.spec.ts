import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ConfirmationCodeStoreModule } from './confirmation-code-store.module';
import { CONFIRMATION_CODE_STORE, type ConfirmationCodeStore } from './confirmation-code-store.port';
import { MemoryConfirmationCodeStore } from './memory-confirmation-code-store';
import { RedisConfirmationCodeStore } from './redis-confirmation-code-store';

describe('ConfirmationCodeStoreModule store selection', () => {
  it('selects MemoryConfirmationCodeStore when CONFIRMATION_CODE_STORE=memory', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), ConfirmationCodeStoreModule],
    })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ CONFIRMATION_CODE_STORE: 'memory', REDIS_KEY_PREFIX: 'slm-test' }))
      .compile();

    const store = moduleRef.get<ConfirmationCodeStore>(CONFIRMATION_CODE_STORE);
    expect(store).toBeInstanceOf(MemoryConfirmationCodeStore);
    await moduleRef.close();
  });

  it('selects RedisConfirmationCodeStore when CONFIRMATION_CODE_STORE=redis', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), ConfirmationCodeStoreModule],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          CONFIRMATION_CODE_STORE: 'redis',
          REDIS_HOST: '127.0.0.1',
          REDIS_PORT: 1,
          REDIS_USERNAME: '',
          REDIS_PASSWORD: '',
          REDIS_TLS: false,
          REDIS_KEY_PREFIX: 'slm-test',
        }),
      )
      .compile();

    const store = moduleRef.get<ConfirmationCodeStore>(CONFIRMATION_CODE_STORE);
    expect(store).toBeInstanceOf(RedisConfirmationCodeStore);
    await moduleRef.close();
  });

  it('falls back cleanly when mounted under InstallationConfigurationModule (unvalidated Redis keys)', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), ConfirmationCodeStoreModule],
    })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ NODE_ENV: 'test' }))
      .compile();

    const store = moduleRef.get<ConfirmationCodeStore>(CONFIRMATION_CODE_STORE);
    expect(store).toBeInstanceOf(MemoryConfirmationCodeStore);
    await moduleRef.close();
  });
});
