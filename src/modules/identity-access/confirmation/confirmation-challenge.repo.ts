import { Injectable } from '@nestjs/common';
import type { ConfirmationChallenge } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export interface NewConfirmationChallenge {
  id: string;
  organizationId: string;
  purpose: string;
  subjectKey: string;
  actorEmployeeId: string;
  actorAppUserId: string;
  sentTo: string;
  codeHash: string;
  statementVersion: string;
  emailOutboxId: string;
  expiresAt: Date;
  createdAt: Date;
}

@Injectable()
export class ConfirmationChallengeRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Held to the end of `tx`: two codes asked at once by one actor for one purpose take turns, so the cooldown and the hourly limit count
   * the one before.
   */
  async lockActorPurpose(tx: DbTx, actorEmployeeId: string, purpose: string): Promise<void> {
    const key = `confirmation:${actorEmployeeId}:${purpose}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  /** The codes asked since `since` for this subject, the latest first, whatever became of them. */
  findRecent(
    tx: DbTx,
    actorEmployeeId: string,
    purpose: string,
    subjectKey: string,
    since: Date,
  ): Promise<ConfirmationChallenge[]> {
    return tx.confirmationChallenge.findMany({
      where: { actorEmployeeId, purpose, subjectKey, createdAt: { gte: since } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async supersedeOpen(tx: DbTx, actorEmployeeId: string, purpose: string, at: Date): Promise<void> {
    await tx.confirmationChallenge.updateMany({
      where: { actorEmployeeId, purpose, consumedAt: null, supersededAt: null, lockedAt: null },
      data: { supersededAt: at },
    });
  }

  async create(tx: DbTx, data: NewConfirmationChallenge): Promise<void> {
    await tx.confirmationChallenge.create({ data });
  }

  async lockById(tx: DbTx, id: string): Promise<ConfirmationChallenge | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM confirmation_challenges WHERE id = ${id}::uuid FOR UPDATE
    `;
    if (locked.length === 0) return null;

    return tx.confirmationChallenge.findUnique({ where: { id } });
  }

  async recordFailedAttempt(tx: DbTx, id: string, attempts: number, lockedAt: Date | null): Promise<void> {
    await tx.confirmationChallenge.update({ where: { id }, data: lockedAt ? { attempts, lockedAt } : { attempts } });
  }

  async markConsumed(tx: DbTx, id: string, at: Date): Promise<void> {
    await tx.confirmationChallenge.update({ where: { id }, data: { consumedAt: at } });
  }

  /** The outbox row that carried the code (the seed reads the code from it). */
  async findOutboxId(id: string): Promise<string | null> {
    const row = await this.prisma.confirmationChallenge.findUnique({ where: { id }, select: { emailOutboxId: true } });

    return row?.emailOutboxId ?? null;
  }
}
