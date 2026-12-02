import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { optionalPayloadCipherProvider, PayloadCipher } from '../email/payload-cipher.service';
import { LocalDemoOutboxRepo } from '../email/local-demo-outbox.repo';
import { LocalDemoOutboxReaderApi } from './local-demo-outbox-reader.api';

describe('LocalDemoOutboxReaderApi (M-3)', () => {
  it('decrypts the 6-digit signing code via PayloadCipher without any hardcoded test key', async () => {
    const key = Buffer.alloc(32, 0x22).toString('base64');
    const cipher = new PayloadCipher({ currentKeyId: 'k1', keys: { k1: key } });
    const sealed = cipher.encrypt('outbox-1', { code: '123456' });

    const outbox = {
      findSealedPayload: jest.fn().mockResolvedValue({
        id: 'outbox-1',
        payloadKeyId: sealed.keyId,
        payloadCiphertext: sealed.ciphertext,
      }),
    } as unknown as LocalDemoOutboxRepo;

    const api = new LocalDemoOutboxReaderApi(outbox, cipher);
    await expect(api.readSigningCode('outbox-1')).resolves.toBe('123456');

    const unknownKeyOutbox = {
      findSealedPayload: jest.fn().mockResolvedValue({
        id: 'outbox-2',
        payloadKeyId: 'test',
        payloadCiphertext: sealed.ciphertext,
      }),
    } as unknown as LocalDemoOutboxRepo;
    const apiReject = new LocalDemoOutboxReaderApi(unknownKeyOutbox, cipher);
    await expect(apiReject.readSigningCode('outbox-2')).rejects.toThrow();
  });

  it('resolves PayloadCipher through NestJS DI with optionalPayloadCipherProvider', async () => {
    const key = Buffer.alloc(32, 0x33).toString('base64');
    const cipher = new PayloadCipher({ currentKeyId: 'k2', keys: { k2: key } });
    const sealed = cipher.encrypt('outbox-di', { code: '654321' });
    const mod = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ OUTBOX_PAYLOAD_KEY_ID: 'k2', OUTBOX_PAYLOAD_KEY: key })],
        }),
      ],
      providers: [
        {
          provide: LocalDemoOutboxRepo,
          useValue: {
            findSealedPayload: jest.fn().mockResolvedValue({
              id: 'outbox-di',
              payloadKeyId: sealed.keyId,
              payloadCiphertext: sealed.ciphertext,
            }),
          },
        },
        optionalPayloadCipherProvider,
        LocalDemoOutboxReaderApi,
      ],
    }).compile();

    const api = mod.get(LocalDemoOutboxReaderApi);
    await expect(api.readSigningCode('outbox-di')).resolves.toBe('654321');
    await mod.close();
  });
});
