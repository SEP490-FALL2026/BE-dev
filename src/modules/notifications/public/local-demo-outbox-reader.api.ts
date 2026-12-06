import { Inject, Injectable, Optional } from '@nestjs/common';
import { LocalDemoOutboxRepo } from '../email/local-demo-outbox.repo';
import { PayloadCipher } from '../email/payload-cipher.service';

/** Seed-only facade to read and decrypt a 6-digit OTP signing code from `email_outbox` (SPEC §12, D-44). */
@Injectable()
export class LocalDemoOutboxReaderApi {
  constructor(
    private readonly outbox: LocalDemoOutboxRepo,
    @Optional() @Inject(PayloadCipher) private readonly cipher: PayloadCipher | null = null,
  ) {}

  async readSigningCode(outboxId: string): Promise<string> {
    if (!this.cipher) {
      throw new Error('OUTBOX_PAYLOAD_KEY_ID and OUTBOX_PAYLOAD_KEY are required to decrypt signing codes.');
    }
    const row = await this.outbox.findSealedPayload(outboxId);
    if (!row || !row.payloadKeyId || !row.payloadCiphertext) {
      throw new Error(`Outbox row ${outboxId} has no sealed payload.`);
    }
    const payload = this.cipher.decrypt(row.id, row.payloadKeyId, Buffer.from(row.payloadCiphertext));
    const code = typeof payload.code === 'string' ? payload.code : null;
    if (!code || !/^\d{6}$/.test(code)) throw new Error('Outbox signing payload did not contain a 6-digit code.');
    return code;
  }
}
