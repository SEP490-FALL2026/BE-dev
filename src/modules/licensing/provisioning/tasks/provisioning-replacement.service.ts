import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { SeatTarget } from '../../../catalog/public/catalog.types';
import { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import { AssignmentRepo } from '../../assignment/assignment.repo';
import { normalizeAccountIdentifier } from '../../public/account-identifier.policy';
import {
  AssignmentConflictError,
  ProvisioningSwitchSameSubscriptionError,
  ProvisioningSwitchSourceBusyError,
  type ProvisioningSwitchSameSubscriptionReason,
} from '../../public/licensing.errors';
import type { AssignmentRecord, GrantRequestAnswer } from '../../public/licensing.types';
import { AssignmentChainRepo } from '../../seat-history/assignment-chain.repo';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';

/**
 * Plan-switch same-subscription classifier, 9-rule opening validation (§5.1), and E3 concurrency guards (§5.5).
 */
@Injectable()
export class ProvisioningReplacementService {
  constructor(
    private readonly chains: AssignmentChainRepo,
    private readonly assignments: AssignmentRepo,
    private readonly periods: SubscriptionPeriodApi,
    private readonly tasks: ProvisioningTaskRepo,
  ) {}

  /**
   * Classifies whether a grant is an in-place switch on the same subscription; if so, validates all 9 rules in order
   * and returns the source assignment `L`. Returns `null` for non-switch and cross-subscription switch grants.
   */
  async resolveInPlaceSwitchSource(
    tx: DbTx,
    claimed: Extract<GrantRequestAnswer, { status: 'GRANTABLE' }>,
    target: SeatTarget,
    today: BusinessDate,
    requestedAccountIdentifier: string | undefined,
  ): Promise<AssignmentRecord | null> {
    if (claimed.seat !== 'PERSONAL' || !claimed.switchFromAssignmentId || !target.subscriptionId) return null;
    const heldSubs = await this.chains.forwardSubscriptionsHeldFrom(
      tx,
      claimed.switchFromAssignmentId,
      claimed.employeeId,
      today,
    );
    if (!heldSubs.includes(target.subscriptionId)) return null;

    return this.validateInPlaceSwitch(tx, {
      switchFromAssignmentId: claimed.switchFromAssignmentId,
      employeeId: claimed.employeeId,
      target,
      subscriptionId: target.subscriptionId,
      today,
      requestedAccountIdentifier,
    });
  }

  /** E3 check for opening an in-place switch (under subscription lock, before reserving a seat). */
  async assertNoInPlaceSwitchConflict(
    tx: DbTx,
    input: { source: AssignmentRecord; subscriptionId: string; today: BusinessDate },
  ): Promise<void> {
    const pending = await this.assignments.findPendingInPlaceSwitchForSource(tx, input.source.id);
    if (pending !== null) {
      throw new ProvisioningSwitchSourceBusyError(input.source.id, 'SWITCH_PENDING', null);
    }
    const personConflict = await this.assignments.findLivePersonalConflictExcluding(tx, {
      subscriptionId: input.subscriptionId,
      employeeId: input.source.employeeId,
      excludeAssignmentId: input.source.id,
      today: input.today,
    });
    if (personConflict !== null) throw new AssignmentConflictError('OVERLAP', 0, undefined, personConflict);
    const accountConflict = await this.assignments.findLiveAccountConflictExcluding(tx, {
      subscriptionId: input.subscriptionId,
      normalizedAccountIdentifier: normalizeAccountIdentifier(input.source.accountIdentifier),
      excludeAssignmentId: input.source.id,
      today: input.today,
    });
    if (accountConflict !== null) throw new AssignmentConflictError('IDENTIFIER_IN_USE', 0, undefined, accountConflict);
  }

  /** E3 check for non-in-place personal K2 grants (individual and group lines), before reserving a seat. */
  async assertNoPendingInPlaceConflict(
    tx: DbTx,
    input: { subscriptionId: string; employeeId: string; accountIdentifier: string },
  ): Promise<void> {
    const byPerson = await this.assignments.findPendingInPlaceByEmployee(tx, input.subscriptionId, input.employeeId);
    if (byPerson !== null) throw new AssignmentConflictError('OVERLAP', 0, undefined, byPerson);
    const byAccount = await this.assignments.findPendingInPlaceByAccount(
      tx,
      input.subscriptionId,
      normalizeAccountIdentifier(input.accountIdentifier),
    );
    if (byAccount !== null) throw new AssignmentConflictError('IDENTIFIER_IN_USE', 0, undefined, byAccount);
  }

  private async validateInPlaceSwitch(
    tx: DbTx,
    input: {
      switchFromAssignmentId: string;
      employeeId: string;
      target: SeatTarget;
      subscriptionId: string;
      today: BusinessDate;
      requestedAccountIdentifier: string | undefined;
    },
  ): Promise<AssignmentRecord> {
    const fail = (reason: ProvisioningSwitchSameSubscriptionReason): never => {
      throw new ProvisioningSwitchSameSubscriptionError(input.subscriptionId, input.switchFromAssignmentId, reason);
    };
    if (input.target.provisioningType !== 'K2') return fail('NOT_K2');
    const liveId = await this.chains.liveSuccessorOf(tx, input.switchFromAssignmentId, input.employeeId);
    const source = liveId ? await this.assignments.find(liveId, tx) : null;
    if (!source || source.subscriptionId !== input.subscriptionId) return fail('SOURCE_ON_OTHER_PERIOD');
    const [period] = await this.periods.getPeriods([input.subscriptionId], tx);
    if (period?.renewedById) return fail('NEXT_PERIOD_RECORDED');
    this.assertSourceEligible(source, input, fail);
    const revocationTaskId = await this.tasks.findLiveRevocationId(tx, source.id);
    if (revocationTaskId !== null) {
      throw new ProvisioningSwitchSourceBusyError(source.id, 'REVOCATION_OPEN', revocationTaskId);
    }

    return source;
  }

  private assertSourceEligible(
    source: AssignmentRecord,
    input: { target: SeatTarget; today: BusinessDate; requestedAccountIdentifier: string | undefined },
    fail: (reason: ProvisioningSwitchSameSubscriptionReason) => never,
  ): void {
    const startedOn = source.grantedOn ?? source.effectiveFrom;
    if (startedOn >= input.today) fail('SOURCE_NOT_STARTED');
    if (source.roleRight) fail('ROLE_RIGHT');
    if (source.isMachineAccount) fail('MACHINE_ACCOUNT');
    if (input.target.seatCounting !== 'FIXED') fail('MEMBERS_COUNTING');
    if (
      input.requestedAccountIdentifier !== undefined &&
      normalizeAccountIdentifier(input.requestedAccountIdentifier) !==
        normalizeAccountIdentifier(source.accountIdentifier)
    ) {
      fail('ACCOUNT_DIFFERS');
    }
  }
}
