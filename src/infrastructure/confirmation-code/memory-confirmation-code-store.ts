import { randomUUID, timingSafeEqual } from 'node:crypto';
import {
  CONFIRMATION_CODE_COOLDOWN_MS,
  CONFIRMATION_CODE_HOURLY_LIMIT,
  CONFIRMATION_CODE_HOURLY_WINDOW_MS,
  CONFIRMATION_CODE_MAX_WRONG_ATTEMPTS,
  CONFIRMATION_CODE_VERIFYING_TTL_MS,
  type CodeKey,
  type ConfirmationCodeStore,
  type IssueResult,
  type LimitResult,
  type StoredCode,
  type VerifyCodeInput,
  type VerifyResult,
} from './confirmation-code-store.port';

type CodeState = 'PENDING' | 'VERIFYING' | 'LOCKED';

interface MemoryCodeRecord extends StoredCode {
  attempts: number;
  state: CodeState;
  verifyToken: string;
  verifyingUntil: number;
}

interface HourlyEntry {
  challengeId: string;
  issuedAtMs: number;
}

// Process-wide shared maps (C-14): test seed runs API and SeedGraphModule as two app contexts in one process.
const challenges = new Map<string, MemoryCodeRecord>();
const currentPointers = new Map<string, string>();
const hourlyWindows = new Map<string, HourlyEntry[]>();

function challengeKey(prefix: string, challengeId: string): string {
  return `${prefix}:otp:ch:${challengeId}`;
}

function currentKey(prefix: string, key: CodeKey): string {
  const base = `${prefix}:otp:cur:${key.organizationId}:${key.actorEmployeeId}:${key.purpose}`;
  return key.scope === 'SUBJECT' ? `${base}:${key.subjectKey}` : base;
}

function hourlyKey(prefix: string, key: CodeKey): string {
  return `${prefix}:otp:hr:${key.organizationId}:${key.actorEmployeeId}:${key.purpose}:${key.subjectKey}`;
}

function hashMatches(candidate: string, expected: string): boolean {
  const actualBuf = Buffer.from(candidate, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
}

function toStoredCode(record: MemoryCodeRecord): StoredCode {
  return {
    challengeId: record.challengeId,
    organizationId: record.organizationId,
    actorEmployeeId: record.actorEmployeeId,
    actorAppUserId: record.actorAppUserId,
    purpose: record.purpose,
    subjectKey: record.subjectKey,
    scope: record.scope,
    sentTo: record.sentTo,
    codeHash: record.codeHash,
    statementVersion: record.statementVersion,
    emailOutboxId: record.emailOutboxId,
    issuedAt: record.issuedAt,
    expiresAt: record.expiresAt,
  };
}

function computeWaitSeconds(entries: readonly HourlyEntry[], nowMs: number): number {
  const active = entries
    .filter((entry) => entry.issuedAtMs > nowMs - CONFIRMATION_CODE_HOURLY_WINDOW_MS)
    .sort((a, b) => b.issuedAtMs - a.issuedAtMs);
  const newest = active[0];
  const cooldownEnds = newest ? newest.issuedAtMs + CONFIRMATION_CODE_COOLDOWN_MS : 0;
  const fifth = active[CONFIRMATION_CODE_HOURLY_LIMIT - 1];
  const windowEnds = fifth ? fifth.issuedAtMs + CONFIRMATION_CODE_HOURLY_WINDOW_MS : 0;
  return Math.max(0, Math.ceil((Math.max(cooldownEnds, windowEnds) - nowMs) / 1000));
}

function isChallengeAccessible(
  record: MemoryCodeRecord | undefined,
  input: VerifyCodeInput,
  nowMs: number,
): record is MemoryCodeRecord {
  return (
    record !== undefined &&
    record.organizationId === input.organizationId &&
    record.actorEmployeeId === input.actorEmployeeId &&
    record.purpose === input.purpose &&
    record.expiresAt.getTime() > nowMs
  );
}

function refusalBeforeHash(record: MemoryCodeRecord, input: VerifyCodeInput, nowMs: number): VerifyResult | null {
  if (record.state === 'LOCKED') return { kind: 'LOCKED' };
  if (record.subjectKey !== input.subjectKey) return { kind: 'SUBJECT_MISMATCH' };
  if (record.statementVersion !== input.statementVersion || record.statementVersion !== input.currentStatementVersion) {
    return { kind: 'STATEMENT_OUTDATED' };
  }
  if (record.state === 'VERIFYING' && record.verifyingUntil > nowMs) return { kind: 'IN_PROGRESS' };
  return null;
}

export class MemoryConfirmationCodeStore implements ConfirmationCodeStore {
  constructor(private readonly keyPrefix: string) {}

  static resetForTests(): void {
    challenges.clear();
    currentPointers.clear();
    hourlyWindows.clear();
  }

  checkLimits(key: CodeKey, now: Date): Promise<LimitResult> {
    const entries = hourlyWindows.get(hourlyKey(this.keyPrefix, key)) ?? [];
    const waitSeconds = computeWaitSeconds(entries, now.getTime());
    return Promise.resolve(
      waitSeconds > 0 ? { kind: 'RATE_LIMITED', retryAfterSeconds: waitSeconds } : { kind: 'ALLOWED' },
    );
  }

  issue(code: StoredCode, now: Date): Promise<IssueResult> {
    const nowMs = now.getTime();
    const hrKey = hourlyKey(this.keyPrefix, code);
    const active = (hourlyWindows.get(hrKey) ?? []).filter(
      (entry) => entry.issuedAtMs > nowMs - CONFIRMATION_CODE_HOURLY_WINDOW_MS,
    );
    const waitSeconds = computeWaitSeconds(active, nowMs);
    if (waitSeconds > 0) {
      hourlyWindows.set(hrKey, active);
      return Promise.resolve({ kind: 'RATE_LIMITED', retryAfterSeconds: waitSeconds });
    }

    const curKey = currentKey(this.keyPrefix, code);
    const previousId = currentPointers.get(curKey);
    let supersededId: string | null = null;
    if (previousId) {
      const previousKey = challengeKey(this.keyPrefix, previousId);
      const previous = challenges.get(previousKey);
      if (previous && previous.state === 'PENDING') {
        challenges.delete(previousKey);
        if (previous.expiresAt.getTime() > nowMs) {
          supersededId = previousId;
        }
      }
    }

    challenges.set(challengeKey(this.keyPrefix, code.challengeId), {
      ...code,
      attempts: 0,
      state: 'PENDING',
      verifyToken: '',
      verifyingUntil: 0,
    });
    currentPointers.set(curKey, code.challengeId);
    active.push({ challengeId: code.challengeId, issuedAtMs: code.issuedAt.getTime() });
    hourlyWindows.set(hrKey, active);

    return Promise.resolve({ kind: 'ISSUED', supersededId });
  }

  verify(input: VerifyCodeInput): Promise<VerifyResult> {
    const nowMs = input.now.getTime();
    const record = challenges.get(challengeKey(this.keyPrefix, input.challengeId));
    if (!isChallengeAccessible(record, input, nowMs)) return Promise.resolve({ kind: 'EXPIRED' });

    const refusal = refusalBeforeHash(record, input, nowMs);
    if (refusal) return Promise.resolve(refusal);

    if (!hashMatches(input.candidateHash, record.codeHash)) {
      record.attempts += 1;
      const locked = record.attempts >= CONFIRMATION_CODE_MAX_WRONG_ATTEMPTS;
      if (locked) record.state = 'LOCKED';
      const attemptsLeft = Math.max(0, CONFIRMATION_CODE_MAX_WRONG_ATTEMPTS - record.attempts);
      return Promise.resolve({ kind: 'WRONG', attemptsLeft, locked });
    }

    const settleToken = randomUUID();
    record.state = 'VERIFYING';
    record.verifyToken = settleToken;
    record.verifyingUntil = nowMs + CONFIRMATION_CODE_VERIFYING_TTL_MS;
    return Promise.resolve({ kind: 'OK', code: toStoredCode(record), settleToken });
  }

  settle(challengeId: string, settleToken: string, committed: boolean): Promise<void> {
    const chKey = challengeKey(this.keyPrefix, challengeId);
    const record = challenges.get(chKey);
    if (!record) return Promise.resolve();

    if (committed) {
      challenges.delete(chKey);
      const curKey = currentKey(this.keyPrefix, record);
      if (currentPointers.get(curKey) === challengeId) {
        currentPointers.delete(curKey);
      }
      return Promise.resolve();
    }

    if (record.state === 'VERIFYING' && record.verifyToken === settleToken) {
      record.state = 'PENDING';
      record.verifyToken = '';
      record.verifyingUntil = 0;
    }
    return Promise.resolve();
  }

  findOutboxId(challengeId: string): Promise<string | null> {
    return Promise.resolve(challenges.get(challengeKey(this.keyPrefix, challengeId))?.emailOutboxId ?? null);
  }
}
