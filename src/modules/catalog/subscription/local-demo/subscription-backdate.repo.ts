import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

/** The narrow read/write of `LocalDemoSubscriptionApi`: backdates `subscriptions.created_at` for demo seed only. */
@Injectable()
export class SubscriptionBackdateRepo {
  async findCreatedAt(tx: DbTx, subscriptionId: string): Promise<Date | null> {
    const row = await tx.subscription.findUnique({
      where: { id: subscriptionId },
      select: { createdAt: true },
    });
    return row?.createdAt ?? null;
  }

  /** Moves `created_at` from `previous` to `current`, guarded by `previous` so concurrent changes are a no-op. */
  async backdate(tx: DbTx, subscriptionId: string, previous: Date, current: Date): Promise<boolean> {
    const updated = await tx.subscription.updateMany({
      where: { id: subscriptionId, createdAt: previous },
      data: { createdAt: current },
    });
    return updated.count === 1;
  }
}
