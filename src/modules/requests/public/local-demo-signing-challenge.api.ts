import { Injectable } from '@nestjs/common';
import { PurchaseInvoiceSigningRepo } from '../purchase-invoice/signing/purchase-invoice-signing.repo';

/** Seed-only facade to resolve a signing challenge's outbox row id without touching Prisma outside `requests`. */
@Injectable()
export class LocalDemoSigningChallengeApi {
  constructor(private readonly signing: PurchaseInvoiceSigningRepo) {}

  findOutboxId(challengeId: string): Promise<string | null> {
    return this.signing.findChallengeOutboxId(challengeId);
  }
}
