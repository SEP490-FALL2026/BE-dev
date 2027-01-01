import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { isSuspendedByVendor } from './vendor-suspension.policy';
import { VendorSuspensionRepo } from './vendor-suspension.repo';

/**
 * Derives `suspendedByVendor` for a whole page of subscriptions in one batch read (SPEC N7).
 * Depends only on `SubscriptionPeriodApi` and its own read repo — imports no other capability of `licensing`.
 */
@Injectable()
export class VendorSuspensionService {
  constructor(
    private readonly periods: SubscriptionPeriodApi,
    private readonly repo: VendorSuspensionRepo,
  ) {}

  async suspendedAmong(subscriptionIds: readonly string[], today: BusinessDate, tx?: DbTx): Promise<Set<string>> {
    const uniqueIds = [...new Set(subscriptionIds)];
    if (uniqueIds.length === 0) return new Set();
    const [periods, recorded] = await Promise.all([
      this.periods.getPeriods(uniqueIds, tx),
      this.repo.outcomeRecordedSubscriptionIds(uniqueIds, tx),
    ]);
    const suspended = new Set<string>();
    for (const period of periods) {
      if (
        isSuspendedByVendor(
          {
            status: period.status,
            kind: period.kind,
            autoRenew: period.autoRenew,
            renewalDate: period.renewalDate,
            endDate: period.endDate,
            renewedById: period.renewedById,
            outcomeRecorded: recorded.has(period.subscriptionId),
          },
          today,
        )
      ) {
        suspended.add(period.subscriptionId);
      }
    }

    return suspended;
  }
}
