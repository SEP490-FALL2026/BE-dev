import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import { AuditApi } from '../../audit/public/audit.api';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccountRecordService } from '../accounts/account-record.service';
import { ConfirmationRefusedError } from '../public/confirmation.errors';
import type {
  ConfirmationOutcome,
  IssueConfirmationInput,
  IssuedConfirmation,
  VerifyConfirmationInput,
} from '../public/confirmation.types';
import {
  CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT,
  CONFIRMATION_CODE_HOURLY_WINDOW_MS,
  CONFIRMATION_CODE_MAX_ATTEMPTS,
  CONFIRMATION_CODE_RESEND_COOLDOWN_MS,
  CONFIRMATION_CODE_TTL_MS,
  confirmationRefusalOf,
  generateConfirmationCode,
  hashConfirmationCode,
  maskEmail,
  resendWaitSeconds,
  verifyConfirmationCode,
} from './confirmation-code.policy';
import { ConfirmationChallengeRepo } from './confirmation-challenge.repo';

const RESOURCE_TYPE = 'CONFIRMATION_CHALLENGE';

/** The time zone a mail is written in when the organization names none: the one of the installation. */
const DEFAULT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/**
 * Codes by email that confirm an act (budget-review-v2). Both operations run in the transaction of the caller: a code exists exactly when
 * its mail is queued, and it is used exactly when the act it confirmed commits.
 */
@Injectable()
export class ConfirmationChallengeService {
  constructor(
    private readonly challenges: ConfirmationChallengeRepo,
    private readonly accounts: AccountRecordService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly notifications: NotificationsApi,
    private readonly audit: AuditApi,
    private readonly rateLimiter: AccountRateLimiter,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** Sends a new code and closes every open one of the same actor and purpose. Throws RATE_LIMITED or NO_LOGIN_EMAIL. */
  async issue(tx: DbTx, input: IssueConfirmationInput): Promise<IssuedConfirmation> {
    const { actor, purpose, subjectKey, statement, now } = input;
    await this.enforceLimits(tx, input);
    const email = await this.accounts.findLoginEmail(actor.appUserId);
    if (!email) throw new ConfirmationRefusedError('NO_LOGIN_EMAIL');

    await this.challenges.supersedeOpen(tx, actor.employeeId, purpose, now);
    const challengeId = randomUUID();
    const code = generateConfirmationCode();
    const expiresAt = new Date(now.getTime() + CONFIRMATION_CODE_TTL_MS);
    const { id: emailOutboxId } = await this.mail(tx, input, email, code, expiresAt);
    await this.challenges.create(tx, {
      id: challengeId,
      organizationId: input.organizationId,
      purpose,
      subjectKey,
      actorEmployeeId: actor.employeeId,
      actorAppUserId: actor.appUserId,
      sentTo: email,
      codeHash: hashConfirmationCode(this.pepper(), { purpose, subjectKey, challengeId, code }),
      statementVersion: statement.version,
      emailOutboxId,
      expiresAt,
      createdAt: now,
    });
    const sentTo = maskEmail(email);
    await this.record(tx, input, 'CONFIRMATION.CODE_SENT', challengeId, {
      purpose,
      subjectKey,
      statementVersion: statement.version,
      expiresAt: expiresAt.toISOString(),
      sentToMasked: sentTo,
    });

    return {
      challengeId,
      expiresAt: expiresAt.toISOString(),
      resendAvailableAt: new Date(now.getTime() + CONFIRMATION_CODE_RESEND_COOLDOWN_MS).toISOString(),
      sentTo,
      statement,
    };
  }

  /**
   * Judges the code under the lock of its row. A wrong code is returned, not thrown: the caller returns it out of its transaction so that the
   * attempt commits, then throws `refusalOf`. Every other refusal throws.
   */
  async verify(tx: DbTx, input: VerifyConfirmationInput): Promise<ConfirmationOutcome> {
    const challenge = await this.challenges.lockById(tx, input.fields.challengeId);
    const refusal = confirmationRefusalOf(challenge, input);
    if (refusal || !challenge) {
      throw new ConfirmationRefusedError(
        refusal ?? 'CODE_EXPIRED',
        refusal === 'STATEMENT_OUTDATED' ? { currentVersion: input.currentStatementVersion } : undefined,
      );
    }
    const binding = {
      purpose: challenge.purpose,
      subjectKey: challenge.subjectKey,
      challengeId: challenge.id,
      code: input.fields.code,
    };
    if (!verifyConfirmationCode(this.pepper(), binding, challenge.codeHash)) {
      return this.countWrongAttempt(tx, input, challenge);
    }
    await this.challenges.markConsumed(tx, challenge.id, input.now);

    return {
      kind: 'OK',
      challengeId: challenge.id,
      verifiedEmail: maskEmail(challenge.sentTo),
      statementVersion: challenge.statementVersion,
    };
  }

  /** The refusal a wrong code answers with, to throw once its attempt is committed. */
  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError {
    return outcome.attemptsLeft > 0
      ? new ConfirmationRefusedError('CODE_INVALID', { attemptsLeft: outcome.attemptsLeft })
      : new ConfirmationRefusedError('CODE_LOCKED');
  }

  /**
   * The cooldown and the hourly limit of this one act, then the quota of the account for every act together: a code refused for the first
   * costs nothing of the second, so asking again too soon cannot lock the account out (review R-3).
   */
  private async enforceLimits(tx: DbTx, input: IssueConfirmationInput): Promise<void> {
    const { actor, purpose, subjectKey, now } = input;
    await this.challenges.lockActorPurpose(tx, actor.employeeId, purpose);
    const since = new Date(now.getTime() - CONFIRMATION_CODE_HOURLY_WINDOW_MS);
    const recent = await this.challenges.findRecent(tx, actor.employeeId, purpose, subjectKey, since);
    const retryAfterSeconds = resendWaitSeconds(
      recent.map((challenge) => challenge.createdAt),
      now,
    );
    if (retryAfterSeconds > 0) throw new ConfirmationRefusedError('RATE_LIMITED', { retryAfterSeconds });
    const quota = await this.rateLimiter.consume({
      bucket: 'confirmation-code',
      appUserId: actor.appUserId,
      limit: CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT,
      windowMs: CONFIRMATION_CODE_HOURLY_WINDOW_MS,
    });
    if (!quota.allowed) {
      throw new ConfirmationRefusedError('RATE_LIMITED', {
        retryAfterSeconds: Math.max(1, Math.ceil(quota.retryAfterMs / 1000)),
      });
    }
  }

  private async mail(
    tx: DbTx,
    input: IssueConfirmationInput,
    recipient: string,
    code: string,
    expiresAt: Date,
  ): Promise<{ id: string }> {
    const organization = await this.organizationReads.getOrganization(tx);

    return this.notifications.enqueueEmail(tx, {
      organizationId: input.organizationId,
      recipient,
      template: 'CONFIRMATION_CODE',
      locale: 'vi',
      actionTokenHash: null,
      payload: {
        code,
        expiresAt: expiresAt.toISOString(),
        title: input.mail.title,
        lines: [...input.mail.lines],
        statement: input.statement.text,
        timeZone: organization?.timeZone ?? DEFAULT_TIME_ZONE,
      },
    });
  }

  private async countWrongAttempt(
    tx: DbTx,
    input: VerifyConfirmationInput,
    challenge: { id: string; attempts: number },
  ): Promise<ConfirmationOutcome> {
    const attempts = challenge.attempts + 1;
    const lockedAt = attempts >= CONFIRMATION_CODE_MAX_ATTEMPTS ? input.now : null;
    const attemptsLeft = Math.max(0, CONFIRMATION_CODE_MAX_ATTEMPTS - attempts);
    await this.challenges.recordFailedAttempt(tx, challenge.id, attempts, lockedAt);
    await this.record(tx, input, 'CONFIRMATION.CODE_REJECTED', challenge.id, {
      purpose: input.purpose,
      subjectKey: input.subjectKey,
      outcome: lockedAt ? 'LOCKED' : 'INVALID',
      attemptsLeft,
    });

    return { kind: 'WRONG', attemptsLeft };
  }

  private record(
    tx: DbTx,
    input: IssueConfirmationInput | VerifyConfirmationInput,
    action: 'CONFIRMATION.CODE_SENT' | 'CONFIRMATION.CODE_REJECTED',
    challengeId: string,
    after: Record<string, string | number>,
  ): Promise<void> {
    return this.audit.record(tx, {
      organizationId: input.organizationId,
      actorKind: 'USER',
      actorAppUserId: input.actor.appUserId,
      actorRoles: input.actor.roles,
      action,
      resourceType: RESOURCE_TYPE,
      resourceId: challengeId,
      before: null,
      after,
      correlationId: input.actor.sessionId,
    });
  }

  private pepper(): string {
    return this.config.get('AUTH_THROTTLE_PEPPER', { infer: true });
  }
}
