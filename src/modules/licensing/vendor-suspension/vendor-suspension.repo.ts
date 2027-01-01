import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

/**
 * Read-only lookup of subscriptions that already have a renewal outcome recorded (`subscription_renewals.state = 'OUTCOME_RECORDED'`).
 * Isolated in `vendor-suspension/` so `assignment/`, `my-software/`, and `department-tools/` can all depend on it without cycles.
 */
@Injectable()
export class VendorSuspensionRepo {
  constructor(private readonly prisma: PrismaService) {}

  async outcomeRecordedSubscriptionIds(subscriptionIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    if (subscriptionIds.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).subscriptionRenewal.findMany({
      where: { subscriptionId: { in: [...subscriptionIds] }, state: 'OUTCOME_RECORDED' },
      select: { subscriptionId: true },
      distinct: ['subscriptionId'],
    });

    return new Set(rows.map((row) => row.subscriptionId));
  }
}
