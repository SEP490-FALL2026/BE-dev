import { z } from 'zod';
import type { SupersedeScope } from '../../../infrastructure/confirmation-code/confirmation-code-store.port';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';

export type { SupersedeScope };

/** The sentence a person accepts when they confirm: the caller owns its words and gives it a new version when they change. */
export interface ConfirmationStatement {
  version: string;
  text: string;
}

export type ConfirmationMail =
  | { kind: 'GENERIC'; title: string; lines: readonly string[] }
  | {
      kind: 'CUSTOM';
      enqueue: (tx: DbTx, payload: { recipient: string; code: string; expiresAt: Date }) => Promise<{ id: string }>;
    };

export interface ConfirmationAuditResource {
  type: string;
  id: string;
}

export interface IssueConfirmationInput {
  organizationId: string;
  /** Who asks for the code and will be the only one who can use it: it goes to their login email. */
  actor: AuthenticatedPrincipal;
  /** The kind of act; the caller keeps the constant (at most 60 characters). */
  purpose: string;
  /** What exactly is confirmed (an id, or a digest of the content): a code confirms nothing else. At most 200 characters. */
  subjectKey: string;
  supersedeScope: SupersedeScope;
  accountBucket: 'confirmation-code' | 'purchase-invoice-signing-code';
  statement: ConfirmationStatement;
  /** What the mail says the code is for, or a custom template enqueue function. */
  mail: ConfirmationMail;
  auditResource?: ConfirmationAuditResource;
  now: Date;
}

export interface IssuedConfirmation {
  challengeId: string;
  expiresAt: string;
  resendAvailableAt: string;
  /** The address the code went to, masked. */
  sentTo: string;
  statement: ConfirmationStatement;
}

export interface ConfirmationFields {
  challengeId: string;
  code: string;
  statementVersion: string;
  statementAccepted: boolean;
}

export interface VerifyConfirmationInput {
  organizationId: string;
  actor: AuthenticatedPrincipal;
  purpose: string;
  subjectKey: string;
  currentStatementVersion: string;
  fields: ConfirmationFields;
  auditResource?: ConfirmationAuditResource;
  now: Date;
}

export type ConfirmationOutcome =
  /** `verifiedEmail` is masked; `sentTo` is the full address (for decision records); `settleToken` settles the store in `finally`. */
  | {
      kind: 'OK';
      challengeId: string;
      verifiedEmail: string;
      sentTo: string;
      statementVersion: string;
      settleToken: string;
    }
  | { kind: 'WRONG'; attemptsLeft: number };

export type ConfirmationRefusal =
  | 'STATEMENT_NOT_ACCEPTED'
  | 'STATEMENT_OUTDATED'
  | 'CODE_INVALID'
  | 'CODE_EXPIRED'
  | 'CODE_LOCKED'
  | 'CODE_IN_PROGRESS'
  | 'SUBJECT_MISMATCH'
  | 'RATE_LIMITED'
  | 'NO_LOGIN_EMAIL';

/** Spread into the body of a route with `...confirmationFieldsShape`. */
export const confirmationFieldsShape = {
  challengeId: z.uuid().meta({ description: 'The challenge the code was asked with.' }),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .meta({ description: 'The 6-digit code of the mail.' }),
  statementVersion: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .meta({ description: 'The version of the statement that was shown (from the challenge).' }),
  statementAccepted: z.boolean().meta({ description: 'True when the person accepts the statement.' }),
};

/** The answer of every route that sends a code. */
export const confirmationChallengeSchema = z.strictObject({
  challengeId: z.uuid(),
  expiresAt: z.iso.datetime().meta({ description: 'The code is refused from this instant.' }),
  resendAvailableAt: z.iso
    .datetime()
    .meta({ description: 'Another code for the same act can be asked from this instant.' }),
  sentTo: z.string().meta({ description: 'The address the code was sent to, masked.' }),
  statement: z
    .strictObject({ version: z.string(), text: z.string() })
    .meta({ description: 'The sentence to show and to accept; send its version back with the code.' }),
});
