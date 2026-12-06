import { Injectable } from '@nestjs/common';
import type {
  Prisma,
  PurchaseInvoiceDecision,
  PurchaseInvoiceDecisionRecord,
  PurchaseInvoiceExchangeRecord,
  PurchaseInvoiceExchangeSource,
  PurchaseInvoiceSigningChallenge,
} from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

export interface NewSigningChallenge {
  id: string;
  organizationId: string;
  purchaseInvoiceId: string;
  actorEmployeeId: string;
  actorAppUserId: string;
  sentTo: string;
  codeHash: string;
  statementVersion: string;
  emailOutboxId: string;
  expiresAt: Date;
}

export interface NewDecisionRecord {
  organizationId: string;
  purchaseInvoiceId: string;
  decision: PurchaseInvoiceDecision;
  actorEmployeeId: string;
  actorAppUserId: string;
  actorRole: 'FINANCE';
  actorFullName: string;
  actorEmployeeCode: string;
  decidedAt: Date;
  statement?: string | null;
  statementVersion?: string | null;
  signingChallengeId?: string | null;
  verifiedVia?: 'EMAIL_OTP' | null;
  verifiedEmail?: string | null;
  returnReason?: string | null;
}

export interface NewExchangeRecord {
  organizationId: string;
  purchaseInvoiceId: string;
  currency: string;
  rate: Prisma.Decimal;
  rateDate: Date;
  source: PurchaseInvoiceExchangeSource;
  exchangeRateId: string | null;
  netOriginalMinor: bigint;
  cardFeeBp: number;
}

@Injectable()
export class PurchaseInvoiceSigningRepo {
  constructor(private readonly prisma: PrismaService) {}

  findRecentForInvoiceActor(
    tx: DbTx,
    purchaseInvoiceId: string,
    actorEmployeeId: string,
    since: Date,
  ): Promise<PurchaseInvoiceSigningChallenge[]> {
    return tx.purchaseInvoiceSigningChallenge.findMany({
      where: { purchaseInvoiceId, actorEmployeeId, createdAt: { gte: since } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async supersedeOpen(tx: DbTx, purchaseInvoiceId: string, actorEmployeeId: string, at: Date): Promise<void> {
    await tx.purchaseInvoiceSigningChallenge.updateMany({
      where: {
        purchaseInvoiceId,
        actorEmployeeId,
        consumedAt: null,
        supersededAt: null,
        lockedAt: null,
      },
      data: { supersededAt: at },
    });
  }

  createChallenge(tx: DbTx, data: NewSigningChallenge): Promise<PurchaseInvoiceSigningChallenge> {
    return tx.purchaseInvoiceSigningChallenge.create({ data });
  }

  async lockChallenge(tx: DbTx, challengeId: string): Promise<PurchaseInvoiceSigningChallenge | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM purchase_invoice_signing_challenges WHERE id = ${challengeId}::uuid FOR UPDATE
    `;
    if (locked.length === 0) return null;
    return tx.purchaseInvoiceSigningChallenge.findUnique({ where: { id: challengeId } });
  }

  async recordFailedAttempt(tx: DbTx, id: string, nextAttempts: number, lockedAt: Date | null): Promise<void> {
    await tx.purchaseInvoiceSigningChallenge.update({
      where: { id },
      data: lockedAt ? { attempts: nextAttempts, lockedAt } : { attempts: nextAttempts },
    });
  }

  async markConsumed(tx: DbTx, id: string, at: Date): Promise<void> {
    await tx.purchaseInvoiceSigningChallenge.update({
      where: { id },
      data: { consumedAt: at },
    });
  }

  createDecisionRecord(tx: DbTx, data: NewDecisionRecord): Promise<PurchaseInvoiceDecisionRecord> {
    return tx.purchaseInvoiceDecisionRecord.create({ data });
  }

  findDecisionRecord(purchaseInvoiceId: string, tx?: DbTx): Promise<PurchaseInvoiceDecisionRecord | null> {
    return (tx ?? this.prisma).purchaseInvoiceDecisionRecord.findUnique({ where: { purchaseInvoiceId } });
  }

  createExchangeRecord(tx: DbTx, data: NewExchangeRecord): Promise<PurchaseInvoiceExchangeRecord> {
    return tx.purchaseInvoiceExchangeRecord.create({ data });
  }

  findChallengeOutboxId(challengeId: string, tx?: DbTx): Promise<string | null> {
    return (tx ?? this.prisma).purchaseInvoiceSigningChallenge
      .findUnique({ where: { id: challengeId }, select: { emailOutboxId: true } })
      .then((row) => row?.emailOutboxId ?? null);
  }

  findExchangeRecord(purchaseInvoiceId: string, tx?: DbTx): Promise<PurchaseInvoiceExchangeRecord | null> {
    return (tx ?? this.prisma).purchaseInvoiceExchangeRecord.findUnique({ where: { purchaseInvoiceId } });
  }
}
