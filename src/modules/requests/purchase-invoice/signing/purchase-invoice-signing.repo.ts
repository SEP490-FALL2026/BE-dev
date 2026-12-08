import { Injectable } from '@nestjs/common';
import type {
  Prisma,
  PurchaseInvoiceDecision,
  PurchaseInvoiceDecisionRecord,
  PurchaseInvoiceExchangeRecord,
  PurchaseInvoiceExchangeSource,
} from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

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

  createDecisionRecord(tx: DbTx, data: NewDecisionRecord): Promise<PurchaseInvoiceDecisionRecord> {
    return tx.purchaseInvoiceDecisionRecord.create({ data });
  }

  findDecisionRecord(purchaseInvoiceId: string, tx?: DbTx): Promise<PurchaseInvoiceDecisionRecord | null> {
    return (tx ?? this.prisma).purchaseInvoiceDecisionRecord.findUnique({ where: { purchaseInvoiceId } });
  }

  createExchangeRecord(tx: DbTx, data: NewExchangeRecord): Promise<PurchaseInvoiceExchangeRecord> {
    return tx.purchaseInvoiceExchangeRecord.create({ data });
  }

  findExchangeRecord(purchaseInvoiceId: string, tx?: DbTx): Promise<PurchaseInvoiceExchangeRecord | null> {
    return (tx ?? this.prisma).purchaseInvoiceExchangeRecord.findUnique({ where: { purchaseInvoiceId } });
  }
}
