import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { SeatTarget } from '../../../catalog/public/catalog.types';
import { AssignmentChainRepo } from '../../seat-history/assignment-chain.repo';
import { ProvisioningSwitchSameSubscriptionError } from '../../public/licensing.errors';
import type { GrantRequestAnswer } from '../../public/licensing.types';

/**
 * Plan-switch same-subscription guard (GH-4, SPEC §3.4, R2-5): refuses granting a plan-switch request
 * onto a subscription still held by any assignment in the forward chain of `switchFromAssignmentId`.
 */
@Injectable()
export class ProvisioningReplacementService {
  constructor(private readonly chains: AssignmentChainRepo) {}

  /**
   * Plan-switch same-subscription guard (Owner Q-6, SPEC §3.4, R2-5): refuses granting on any subscription
   * still held from `today` by any assignment in the forward chain of `switchFromAssignmentId`.
   */
  assertNotSameSwitchSubscriptionForClaim(
    tx: DbTx,
    claimed: Extract<GrantRequestAnswer, { status: 'GRANTABLE' }>,
    target: SeatTarget,
    today: BusinessDate,
  ): Promise<void> {
    if (claimed.seat !== 'PERSONAL' || !claimed.switchFromAssignmentId || !target.subscriptionId) {
      return Promise.resolve();
    }
    return this.assertNotSameSwitchSubscription(tx, {
      switchFromAssignmentId: claimed.switchFromAssignmentId,
      employeeId: claimed.employeeId,
      targetSubscriptionId: target.subscriptionId,
      today,
    });
  }

  async assertNotSameSwitchSubscription(
    tx: DbTx,
    input: {
      switchFromAssignmentId: string;
      employeeId: string;
      targetSubscriptionId: string;
      today: BusinessDate;
    },
  ): Promise<void> {
    const heldSubs = await this.chains.forwardSubscriptionsHeldFrom(
      tx,
      input.switchFromAssignmentId,
      input.employeeId,
      input.today,
    );
    if (heldSubs.includes(input.targetSubscriptionId)) {
      throw new ProvisioningSwitchSameSubscriptionError(input.targetSubscriptionId, input.switchFromAssignmentId);
    }
  }
}
