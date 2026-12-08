import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import {
  CONFIRMATION_CODE_STORE,
  type CodeKey,
  type ConfirmationCodeStore,
  type VerifyResult,
} from '../../../infrastructure/confirmation-code/confirmation-code-store.port';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { isUniqueViolation } from '../../../infrastructure/database/unique-violation';
import { describeForOperator } from '../../../infrastructure/observability/operator-error';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import { AuditApi } from '../../audit/public/audit.api';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccountRecordService } from '../accounts/account-record.service';
import { ConfirmationRefusedError } from '../public/confirmation.errors';
import type {
  ConfirmationAuditResource,
  ConfirmationOutcome,
  IssueConfirmationInput,
  IssuedConfirmation,
  VerifyConfirmationInput,
} from '../public/confirmation.types';
import {
  CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT,
  CONFIRMATION_CODE_HOURLY_WINDOW_MS,
  CONFIRMATION_CODE_RESEND_COOLDOWN_MS,
  CONFIRMATION_CODE_TTL_MS,
  generateConfirmationCode,
  hashConfirmationCode,
  maskEmail,
} from './confirmation-code.policy';
import { ConfirmationChallengeRepo } from './confirmation-challenge.repo';

const RESOURCE_TYPE = 'CONFIRMATION_CHALLENGE';
const DEFAULT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

type ConfirmationAuditAction =
  'CONFIRMATION.CODE_SENT' | 'CONFIRMATION.CODE_REJECTED' | 'CONFIRMATION.CODE_SUPERSEDED' | 'CONFIRMATION.CODE_USED';

function refusalErrorOf(
  result: Exclude<VerifyResult, { kind: 'OK' | 'WRONG' }>,
  currentStatementVersion: string,
): ConfirmationRefusedError {
  switch (result.kind) {
    case 'EXPIRED':
      return new ConfirmationRefusedError('CODE_EXPIRED');
    case 'LOCKED':
      return new ConfirmationRefusedError('CODE_LOCKED');
    case 'SUBJECT_MISMATCH':
      return new ConfirmationRefusedError('SUBJECT_MISMATCH');
    case 'STATEMENT_OUTDATED':
      return new ConfirmationRefusedError('STATEMENT_OUTDATED', { currentVersion: currentStatementVersion });
    case 'IN_PROGRESS':
      return new ConfirmationRefusedError('CODE_IN_PROGRESS');
  }
}

/**
 * Shared email OTP confirmation service for all four signing/confirmation flows. Live codes and rate-limit state live
 * in `ConfirmationCodeStore` (Redis in production, shared memory in tests); `confirmation_uses` in PostgreSQL is the
 * append-only single-use backstop written inside the caller's transaction.
 */
@Injectable()
export class ConfirmationChallengeService {
  private readonly logger = new Logger(ConfirmationChallengeService.name);

  constructor(
    @Inject(CONFIRMATION_CODE_STORE) private readonly store: ConfirmationCodeStore,
    private readonly uses: ConfirmationChallengeRepo,
    private readonly accounts: AccountRecordService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly notifications: NotificationsApi,
    private readonly audit: AuditApi,
    private readonly rateLimiter: AccountRateLimiter,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async issue(tx: DbTx, input: IssueConfirmationInput): Promise<IssuedConfirmation> {
    const { actor, purpose, subjectKey, statement, now } = input;
    const key: CodeKey = {
      organizationId: input.organizationId,
      actorEmployeeId: actor.employeeId,
      purpose,
      subjectKey,
      scope: input.supersedeScope,
    };
    await this.enforceLimits(key, input);

    const email = await this.accounts.findLoginEmail(actor.appUserId);
    if (!email) throw new ConfirmationRefusedError('NO_LOGIN_EMAIL');

    const challengeId = randomUUID();
    const code = generateConfirmationCode();
    const expiresAt = new Date(now.getTime() + CONFIRMATION_CODE_TTL_MS);
    const { id: emailOutboxId } = await this.enqueueMail(tx, input, email, code, expiresAt);

    const issued = await this.store.issue(
      {
        ...key,
        challengeId,
        actorAppUserId: actor.appUserId,
        sentTo: email,
        codeHash: hashConfirmationCode(this.pepper(), { purpose, subjectKey, challengeId, code }),
        statementVersion: statement.version,
        emailOutboxId,
        issuedAt: now,
        expiresAt,
      },
      now,
    );
    if (issued.kind === 'RATE_LIMITED') {
      throw new ConfirmationRefusedError('RATE_LIMITED', { retryAfterSeconds: issued.retryAfterSeconds });
    }

    const sentTo = maskEmail(email);
    await this.recordIssuedAudit(tx, input, challengeId, issued.supersededId, expiresAt, sentTo);

    return {
      challengeId,
      expiresAt: expiresAt.toISOString(),
      resendAvailableAt: new Date(now.getTime() + CONFIRMATION_CODE_RESEND_COOLDOWN_MS).toISOString(),
      sentTo,
      statement,
    };
  }

  async verify(tx: DbTx, input: VerifyConfirmationInput): Promise<ConfirmationOutcome> {
    if (input.fields.statementAccepted !== true) {
      throw new ConfirmationRefusedError('STATEMENT_NOT_ACCEPTED');
    }

    // Step 2 (SPEC 4.4): check confirmation_uses before Lua so a second request after commit gets CODE_EXPIRED.
    if (await this.uses.hasUsed(tx, input.fields.challengeId)) {
      await this.settle(input.fields.challengeId, '', true, input.now);
      throw new ConfirmationRefusedError('CODE_EXPIRED');
    }

    const candidateHash = hashConfirmationCode(this.pepper(), {
      purpose: input.purpose,
      subjectKey: input.subjectKey,
      challengeId: input.fields.challengeId,
      code: input.fields.code,
    });
    const result = await this.store.verify({
      challengeId: input.fields.challengeId,
      organizationId: input.organizationId,
      actorEmployeeId: input.actor.employeeId,
      purpose: input.purpose,
      subjectKey: input.subjectKey,
      statementVersion: input.fields.statementVersion,
      currentStatementVersion: input.currentStatementVersion,
      candidateHash,
      now: input.now,
    });

    if (result.kind === 'WRONG') {
      await this.record(
        tx,
        input,
        'CONFIRMATION.CODE_REJECTED',
        input.auditResource ?? { type: RESOURCE_TYPE, id: input.fields.challengeId },
        {
          purpose: input.purpose,
          subjectKey: input.subjectKey,
          outcome: result.locked ? 'LOCKED' : 'INVALID',
          attemptsLeft: result.attemptsLeft,
        },
      );
      return { kind: 'WRONG', attemptsLeft: result.attemptsLeft };
    }
    if (result.kind !== 'OK') {
      throw refusalErrorOf(result, input.currentStatementVersion);
    }

    return this.recordUseAndConfirm(tx, input, result);
  }

  private async enforceLimits(key: CodeKey, input: IssueConfirmationInput): Promise<void> {
    const limit = await this.store.checkLimits(key, input.now);
    if (limit.kind === 'RATE_LIMITED') {
      throw new ConfirmationRefusedError('RATE_LIMITED', { retryAfterSeconds: limit.retryAfterSeconds });
    }
    const quota = await this.rateLimiter.consume({
      bucket: input.accountBucket,
      appUserId: input.actor.appUserId,
      limit: CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT,
      windowMs: CONFIRMATION_CODE_HOURLY_WINDOW_MS,
    });
    if (!quota.allowed) {
      throw new ConfirmationRefusedError('RATE_LIMITED', {
        retryAfterSeconds: Math.max(1, Math.ceil(quota.retryAfterMs / 1000)),
      });
    }
  }

  private async recordIssuedAudit(
    tx: DbTx,
    input: IssueConfirmationInput,
    challengeId: string,
    supersededId: string | null,
    expiresAt: Date,
    sentTo: string,
  ): Promise<void> {
    if (supersededId) {
      await this.record(
        tx,
        input,
        'CONFIRMATION.CODE_SUPERSEDED',
        input.auditResource ?? { type: RESOURCE_TYPE, id: supersededId },
        {
          purpose: input.purpose,
          subjectKey: input.subjectKey,
          supersededChallengeId: supersededId,
          replacedByChallengeId: challengeId,
        },
      );
    }
    await this.record(
      tx,
      input,
      'CONFIRMATION.CODE_SENT',
      input.auditResource ?? { type: RESOURCE_TYPE, id: challengeId },
      {
        purpose: input.purpose,
        subjectKey: input.subjectKey,
        statementVersion: input.statement.version,
        expiresAt: expiresAt.toISOString(),
        sentToMasked: sentTo,
      },
    );
  }

  private async recordUseAndConfirm(
    tx: DbTx,
    input: VerifyConfirmationInput,
    result: Extract<VerifyResult, { kind: 'OK' }>,
  ): Promise<ConfirmationOutcome> {
    const verifiedEmail = maskEmail(result.code.sentTo);
    try {
      await this.uses.recordUse(tx, {
        challengeId: result.code.challengeId,
        organizationId: result.code.organizationId,
        purpose: result.code.purpose,
        subjectKey: result.code.subjectKey,
        actorEmployeeId: result.code.actorEmployeeId,
        actorAppUserId: result.code.actorAppUserId,
        sentToMasked: verifiedEmail,
        emailOutboxId: result.code.emailOutboxId,
        statementVersion: result.code.statementVersion,
        issuedAt: result.code.issuedAt,
        usedAt: input.now,
      });
    } catch (error) {
      if (isUniqueViolation(error, 'challenge_id', 'challengeId', 'confirmation_uses')) {
        await this.settle(result.code.challengeId, result.settleToken, true, input.now);
        throw new ConfirmationRefusedError('CODE_EXPIRED');
      }
      throw error;
    }

    await this.record(
      tx,
      input,
      'CONFIRMATION.CODE_USED',
      input.auditResource ?? { type: RESOURCE_TYPE, id: result.code.challengeId },
      {
        purpose: input.purpose,
        subjectKey: input.subjectKey,
        statementVersion: result.code.statementVersion,
        challengeId: result.code.challengeId,
        verifiedEmail,
      },
    );

    return {
      kind: 'OK',
      challengeId: result.code.challengeId,
      verifiedEmail,
      sentTo: result.code.sentTo,
      statementVersion: result.code.statementVersion,
      settleToken: result.settleToken,
    };
  }

  /** Settles the store outside the transaction (C-5); errors are logged only. */
  async settle(challengeId: string, settleToken: string, committed: boolean, now: Date = new Date()): Promise<void> {
    try {
      await this.store.settle(challengeId, settleToken, committed, now);
    } catch (error) {
      this.logger.warn(
        `Failed to settle confirmation code ${challengeId} (committed=${String(committed)}): ${describeForOperator(error)}`,
      );
    }
  }

  wasUsed(tx: DbTx, challengeId: string, purpose: string, subjectKey: string): Promise<boolean> {
    return this.uses.wasUsed(tx, challengeId, purpose, subjectKey);
  }

  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError {
    return outcome.attemptsLeft > 0
      ? new ConfirmationRefusedError('CODE_INVALID', { attemptsLeft: outcome.attemptsLeft })
      : new ConfirmationRefusedError('CODE_LOCKED');
  }

  private async enqueueMail(
    tx: DbTx,
    input: IssueConfirmationInput,
    recipient: string,
    code: string,
    expiresAt: Date,
  ): Promise<{ id: string }> {
    if (input.mail.kind === 'CUSTOM') {
      return input.mail.enqueue(tx, { recipient, code, expiresAt });
    }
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

  private record(
    tx: DbTx,
    input: IssueConfirmationInput | VerifyConfirmationInput,
    action: ConfirmationAuditAction,
    resource: ConfirmationAuditResource,
    after: Record<string, string | number>,
  ): Promise<void> {
    return this.audit.record(tx, {
      organizationId: input.organizationId,
      actorKind: 'USER',
      actorAppUserId: input.actor.appUserId,
      actorRoles: input.actor.roles,
      action,
      resourceType: resource.type,
      resourceId: resource.id,
      before: null,
      after,
      correlationId: input.actor.sessionId,
    });
  }

  private pepper(): string {
    return this.config.get('AUTH_THROTTLE_PEPPER', { infer: true });
  }
}
