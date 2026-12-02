import { Injectable } from '@nestjs/common';
import { createDecipheriv } from 'node:crypto';
import { LocalDemoOutboxRepo } from '../email/local-demo-outbox.repo';

function loadOutboxKeys(): Map<string, Buffer> {
  const keys = new Map<string, Buffer>();
  const isTest = process.env.NODE_ENV === 'test';
  const primaryId = process.env.OUTBOX_PAYLOAD_KEY_ID?.trim() || (isTest ? 'test' : '');
  const primaryEncoded =
    process.env.OUTBOX_PAYLOAD_KEY?.trim() || (isTest ? Buffer.alloc(32, 0x5a).toString('base64') : '');
  if (primaryId && primaryEncoded) keys.set(primaryId, Buffer.from(primaryEncoded, 'base64'));
  for (const entry of (process.env.OUTBOX_PAYLOAD_PREVIOUS_KEYS ?? '').split(',')) {
    const sep = entry.indexOf(':');
    if (sep > 0) keys.set(entry.slice(0, sep).trim(), Buffer.from(entry.slice(sep + 1).trim(), 'base64'));
  }
  return keys;
}

/** Seed-only facade to read and decrypt a 6-digit OTP signing code from `email_outbox` (SPEC §12, D-44). */
@Injectable()
export class LocalDemoOutboxReaderApi {
  constructor(private readonly outbox: LocalDemoOutboxRepo) {}

  async readSigningCode(outboxId: string): Promise<string> {
    const row = await this.outbox.findSealedPayload(outboxId);
    if (!row || !row.payloadKeyId || !row.payloadCiphertext) {
      throw new Error(`Outbox row ${outboxId} has no sealed payload.`);
    }
    const key = loadOutboxKeys().get(row.payloadKeyId);
    const ciphertext = Buffer.from(row.payloadCiphertext);
    if (!key || key.length !== 32 || ciphertext.length < 28) {
      throw new Error(`Cannot decrypt outbox row ${row.id}: missing or invalid OUTBOX_PAYLOAD_KEY.`);
    }
    const decipher = createDecipheriv('aes-256-gcm', key, ciphertext.subarray(0, 12));
    decipher.setAAD(Buffer.from(`${row.id}|${row.payloadKeyId}`, 'utf8'));
    decipher.setAuthTag(ciphertext.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(ciphertext.subarray(28)), decipher.final()]);
    const payload = JSON.parse(plain.toString('utf8')) as Record<string, unknown>;
    const code = typeof payload.code === 'string' ? payload.code : null;
    if (!code || !/^\d{6}$/.test(code)) throw new Error('Outbox signing payload did not contain a 6-digit code.');
    return code;
  }
}
