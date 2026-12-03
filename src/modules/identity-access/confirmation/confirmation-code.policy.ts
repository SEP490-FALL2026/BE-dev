import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { ConfirmationRefusal, VerifyConfirmationInput } from '../public/confirmation.types';

export const CONFIRMATION_CODE_TTL_MS = 10 * 60 * 1000;
export const CONFIRMATION_CODE_RESEND_COOLDOWN_MS = 60 * 1000;
export const CONFIRMATION_CODE_HOURLY_PER_SUBJECT_LIMIT = 5;
export const CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT = 20;
export const CONFIRMATION_CODE_HOURLY_WINDOW_MS = 60 * 60 * 1000;
export const CONFIRMATION_CODE_MAX_ATTEMPTS = 5;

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

/** A challenge the person can still answer for this act: theirs, of this purpose and organization, in time and neither used nor replaced. */
function answers(challenge: StoredConfirmation, input: VerifyConfirmationInput): boolean {
  const theirs =
    challenge.actorEmployeeId === input.actor.employeeId &&
    challenge.purpose === input.purpose &&
    challenge.organizationId === input.organizationId;

  return theirs && challenge.expiresAt > input.now && !challenge.consumedAt && !challenge.supersededAt;
}

/**
 * Why a code is not even compared, in the order of the checks (the statement accepted, the challenge, its lock, its subject, the statement
 * version); null when it is compared.
 */
export function confirmationRefusalOf(
  challenge: StoredConfirmation | null,
  input: VerifyConfirmationInput,
): ConfirmationRefusal | null {
  const { fields } = input;
  if (fields.statementAccepted !== true) return 'STATEMENT_NOT_ACCEPTED';
  if (!challenge || !answers(challenge, input)) return 'CODE_EXPIRED';
  if (challenge.lockedAt) return 'CODE_LOCKED';
  if (challenge.subjectKey !== input.subjectKey) return 'SUBJECT_MISMATCH';
  const current = input.currentStatementVersion;

  return fields.statementVersion === challenge.statementVersion && challenge.statementVersion === current
    ? null
    : 'STATEMENT_OUTDATED';
}

/**
 * Seconds until another code may be asked for the same act, 0 when it may be asked now: 60 s after the last one, and at most 5 within an
 * hour. `recent` are the times of the codes of the last hour, the latest first.
 */
export function resendWaitSeconds(recent: readonly Date[], now: Date): number {
  const cooldownEnds = recent.length === 0 ? 0 : recent[0].getTime() + CONFIRMATION_CODE_RESEND_COOLDOWN_MS;
  const counted = recent[CONFIRMATION_CODE_HOURLY_PER_SUBJECT_LIMIT - 1];
  const windowEnds = counted ? counted.getTime() + CONFIRMATION_CODE_HOURLY_WINDOW_MS : 0;

  return Math.max(0, Math.ceil((Math.max(cooldownEnds, windowEnds) - now.getTime()) / 1000));
}

export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at <= 0) return '***';
  const local = email.slice(0, at);

  return `${local.slice(0, local.length <= 2 ? 1 : 2)}***${email.slice(at)}`;
}
