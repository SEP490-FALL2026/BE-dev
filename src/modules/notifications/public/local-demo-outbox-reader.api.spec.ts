import { PayloadCipher } from '../email/payload-cipher.service';
import type { LocalDemoOutboxRepo } from '../email/local-demo-outbox.repo';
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
});
