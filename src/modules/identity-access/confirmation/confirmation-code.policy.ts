import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const CONFIRMATION_CODE_TTL_MS = 10 * 60 * 1000;
export const CONFIRMATION_CODE_RESEND_COOLDOWN_MS = 60 * 1000;
export const CONFIRMATION_CODE_HOURLY_PER_SUBJECT_LIMIT = 5;
export const CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT = 20;
export const CONFIRMATION_CODE_HOURLY_WINDOW_MS = 60 * 60 * 1000;

const HASH_PREFIX = 'confirmation:v1:';

/** What a code is bound to: it confirms this one challenge, for this purpose, about this subject, and nothing else. */
export interface ConfirmationCodeBinding {
  purpose: string;
  subjectKey: string;
  challengeId: string;
  code: string;
}

export function generateConfirmationCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function hashConfirmationCode(pepper: string, binding: ConfirmationCodeBinding): string {
  const { purpose, subjectKey, challengeId, code } = binding;

  return createHmac('sha256', pepper)
    .update(`${HASH_PREFIX}${purpose}:${subjectKey}:${challengeId}:${code}`)
    .digest('hex');
}

export function verifyConfirmationCode(
  pepper: string,
  binding: ConfirmationCodeBinding,
  expectedHash: string,
): boolean {
  const actual = Buffer.from(hashConfirmationCode(pepper, binding), 'utf8');
  const expected = Buffer.from(expectedHash, 'utf8');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** What the checks read of a stored challenge. */
export interface StoredConfirmation {
  organizationId: string;
  purpose: string;
  subjectKey: string;
  actorEmployeeId: string;
  statementVersion: string;
  expiresAt: Date;
  consumedAt: Date | null;
  supersededAt: Date | null;
  lockedAt: Date | null;
}

export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at <= 0) return '***';
  const local = email.slice(0, at);

  return `${local.slice(0, local.length <= 2 ? 1 : 2)}***${email.slice(at)}`;
}
