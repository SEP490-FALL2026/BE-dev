import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export interface NewConfirmationUse {
  challengeId: string;
  organizationId: string;
  purpose: string;
  subjectKey: string;
  actorEmployeeId: string;
  actorAppUserId: string;
  sentToMasked: string;
  emailOutboxId: string;
  statementVersion: string;
  issuedAt: Date;
  usedAt: Date;
}

/** Append-only backstop of confirmed email OTP uses (`confirmation_uses`). */
@Injectable()
export class ConfirmationChallengeRepo {
  async hasUsed(tx: DbTx, challengeId: string): Promise<boolean> {
    const row = await tx.confirmationUse.findUnique({ where: { challengeId }, select: { challengeId: true } });
    return row !== null;
  }

  async wasUsed(tx: DbTx, challengeId: string, purpose: string, subjectKey: string): Promise<boolean> {
    const row = await tx.confirmationUse.findFirst({
      where: { challengeId, purpose, subjectKey },
      select: { challengeId: true },
    });
    return row !== null;
  }

  async recordUse(tx: DbTx, data: NewConfirmationUse): Promise<void> {
    await tx.confirmationUse.create({ data });
  }
}
