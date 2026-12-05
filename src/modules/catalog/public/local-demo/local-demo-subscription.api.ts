import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { SubscriptionBackdateRepo } from '../../subscription/local-demo/subscription-backdate.repo';

const DAY_MS = 86_400_000;

/** Why a subscription's `createdAt` was not backdated: it must exist and have been created on `today`. */
export type SubscriptionBackdateRefusal = 'NOT_FOUND' | 'NOT_CREATED_TODAY';

/**
 * Local-only backdate of a subscription's `created_at` for the demo seed CLI, declared only in
 * `CatalogLocalSeedFacadeModule` and loaded by the seed graph. Never touches a subscription not created today.
 */
@Injectable()
export class LocalDemoSubscriptionApi {
  constructor(private readonly repo: SubscriptionBackdateRepo) {}

  async backdateCreatedAt(
    tx: DbTx,
    input: { subscriptionId: string; today: BusinessDate; days: number; timeZone?: string },
  ): Promise<{ previous: Date; current: Date } | { refused: SubscriptionBackdateRefusal }> {
    if (!Number.isInteger(input.days) || input.days <= 0) {
      throw new RangeError(`days must be a positive integer, got ${input.days}.`);
    }
    const previous = await this.repo.findCreatedAt(tx, input.subscriptionId);
    if (!previous) return { refused: 'NOT_FOUND' };
    if (businessDateAt(previous, input.timeZone ?? 'UTC') !== input.today) {
      return { refused: 'NOT_CREATED_TODAY' };
    }
    const current = new Date(previous.getTime() - input.days * DAY_MS);
    if (!(await this.repo.backdate(tx, input.subscriptionId, previous, current))) {
      return { refused: 'NOT_CREATED_TODAY' };
    }

    return { previous, current };
  }
}
