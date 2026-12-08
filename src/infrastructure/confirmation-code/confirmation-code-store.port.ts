export const CONFIRMATION_CODE_COOLDOWN_MS = 60_000;
export const CONFIRMATION_CODE_HOURLY_LIMIT = 5;
export const CONFIRMATION_CODE_HOURLY_WINDOW_MS = 3_600_000;
export const CONFIRMATION_CODE_MAX_WRONG_ATTEMPTS = 5;
export const CONFIRMATION_CODE_VERIFYING_TTL_MS = 30_000;
export const CONFIRMATION_CODE_REDIS_TTL_PAD_MS = 60_000;

export type SupersedeScope = 'PURPOSE' | 'SUBJECT';

export interface CodeKey {
  organizationId: string;
  actorEmployeeId: string;
  purpose: string;
  subjectKey: string;
  scope: SupersedeScope;
}

export interface StoredCode extends CodeKey {
  challengeId: string;
  actorAppUserId: string;
  sentTo: string;
  codeHash: string;
  statementVersion: string;
  emailOutboxId: string;
  issuedAt: Date;
  expiresAt: Date;
}

export type LimitResult = { kind: 'ALLOWED' } | { kind: 'RATE_LIMITED'; retryAfterSeconds: number };

export type IssueResult =
  { kind: 'ISSUED'; supersededId: string | null } | { kind: 'RATE_LIMITED'; retryAfterSeconds: number };

export type VerifyResult =
  | { kind: 'EXPIRED' | 'LOCKED' | 'SUBJECT_MISMATCH' | 'STATEMENT_OUTDATED' | 'IN_PROGRESS' }
  | { kind: 'WRONG'; attemptsLeft: number; locked: boolean }
  | { kind: 'OK'; code: StoredCode; settleToken: string };

export interface VerifyCodeInput {
  challengeId: string;
  organizationId: string;
  actorEmployeeId: string;
  purpose: string;
  subjectKey: string;
  statementVersion: string;
  currentStatementVersion: string;
  candidateHash: string;
  now: Date;
}

export interface ConfirmationCodeStore {
  checkLimits(key: CodeKey, now: Date): Promise<LimitResult>;
  issue(code: StoredCode, now: Date): Promise<IssueResult>;
  verify(input: VerifyCodeInput): Promise<VerifyResult>;
  settle(challengeId: string, settleToken: string, committed: boolean, now: Date): Promise<void>;
  findOutboxId(challengeId: string): Promise<string | null>;
}

export class ConfirmationStoreUnavailableError extends Error {
  constructor(message = 'Confirmation code store is unavailable', options?: ErrorOptions) {
    super(message, options);
    this.name = 'ConfirmationStoreUnavailableError';
  }
}

export const CONFIRMATION_CODE_STORE = Symbol('CONFIRMATION_CODE_STORE');
