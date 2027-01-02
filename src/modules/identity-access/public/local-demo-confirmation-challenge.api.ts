import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import {
  CONFIRMATION_CODE_STORE,
  type ConfirmationCodeStore,
} from '../../../infrastructure/confirmation-code/confirmation-code-store.port';
import {
  CONFIRMATION_CODE_TTL_MS,
  generateConfirmationCode,
  hashConfirmationCode,
} from '../confirmation/confirmation-code.policy';

export interface QuietConfirmationChallengeInput {
  organizationId: string;
  actorEmployeeId: string;
  actorAppUserId: string;
  sentTo: string;
  purpose: string;
  subjectKey: string;
  statementVersion: string;
}

/** Seed-only facade for confirmation challenges: resolves outbox ids and issues quiet subject-scoped codes without emailing or consuming the per-account hourly API quota. */
@Injectable()
export class LocalDemoConfirmationChallengeApi {
  constructor(
    @Inject(CONFIRMATION_CODE_STORE) private readonly store: ConfirmationCodeStore,
    private readonly config: ConfigService,
  ) {}

  findOutboxId(challengeId: string): Promise<string | null> {
    return this.store.findOutboxId(challengeId);
  }

  async issueQuietly(input: QuietConfirmationChallengeInput): Promise<{ challengeId: string; code: string }> {
    const pepper = this.config.get<string>('AUTH_THROTTLE_PEPPER')?.trim();
    if (!pepper) {
      throw new Error('AUTH_THROTTLE_PEPPER must be configured to issue quiet demo confirmation codes.');
    }
    const challengeId = randomUUID();
    const code = generateConfirmationCode();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CONFIRMATION_CODE_TTL_MS);
    const codeHash = hashConfirmationCode(pepper, {
      purpose: input.purpose,
      subjectKey: input.subjectKey,
      challengeId,
      code,
    });
    const issued = await this.store.issue(
      {
        organizationId: input.organizationId,
        actorEmployeeId: input.actorEmployeeId,
        actorAppUserId: input.actorAppUserId,
        sentTo: input.sentTo,
        purpose: input.purpose,
        subjectKey: input.subjectKey,
        scope: 'SUBJECT',
        challengeId,
        codeHash,
        statementVersion: input.statementVersion,
        emailOutboxId: randomUUID(),
        issuedAt: now,
        expiresAt,
      },
      now,
    );
    if (issued.kind !== 'ISSUED') {
      throw new Error(
        `Quiet confirmation code store rejected issue with ${issued.kind} (retryAfterSeconds=${issued.retryAfterSeconds}).`,
      );
    }
    return { challengeId, code };
  }
}
