import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const SIGNING_CODE_TTL_MS = 10 * 60 * 1000;
export const SIGNING_CODE_RESEND_COOLDOWN_MS = 60 * 1000;
export const SIGNING_CODE_HOURLY_PER_INVOICE_LIMIT = 5;
export const SIGNING_CODE_HOURLY_PER_ACCOUNT_LIMIT = 20;
export const SIGNING_CODE_HOURLY_WINDOW_MS = 60 * 60 * 1000;
export const SIGNING_CODE_MAX_ATTEMPTS = 5;

const HASH_PREFIX = 'purchase-invoice-signing:v1:';

export function generateSigningCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function hashSigningCode(pepper: string, challengeId: string, code: string): string {
  return createHmac('sha256', pepper).update(`${HASH_PREFIX}${challengeId}:${code}`).digest('hex');
}

export function verifySigningCode(pepper: string, challengeId: string, code: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashSigningCode(pepper, challengeId, code), 'utf8');
  const expected = Buffer.from(expectedHash, 'utf8');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at <= 0) return '***';
  const local = email.slice(0, at);
  const domain = email.slice(at);
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***${domain}`;
}
