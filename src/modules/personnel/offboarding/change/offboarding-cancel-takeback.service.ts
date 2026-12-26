import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { PendingBlockOutcome } from '../../../identity-access/public/identity-access.types';
import { LicensingApi } from '../../../licensing/public/licensing.api';
import type { WithdrawnRevocation } from '../../../licensing/public/licensing.types';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { PersonnelNotifier } from '../../event-notice/personnel-notifier.service';
import type { PersonnelActor } from '../../public/personnel.types';
import { TransferGuardService } from '../../transfer/transfer-guard.service';
import { OffboardingHandoverService } from '../offboarding-handover.service';
import { departureRevocationSource } from '../offboarding.policy';
import type { OffboardingRecord } from '../offboarding.types';
import { cancelTakesBackEffects, revocationsWithdrawnOf, type RevocationsWithdrawn } from './offboarding-change.policy';

/** What cancelling a handover did to the block on the access: what became of it and, when it had taken effect, what was taken back. */
export interface BlockSettled {
  block: PendingBlockOutcome;
  /** The block had taken effect: it stays for the Super Admin to lift, and the machines of the person end their registration. */
  inForce: boolean;
  withdrawn: RevocationsWithdrawn;
}

/**
 * Cancellation drops a pending login block and leaves an applied one for the Super Admin to lift. Company access can already have been
 * taken away on the last working day, so the case's revocation reasons are withdrawn through `licensing` in the cancellation transaction.
 * The machine registration follows the applied login block through `DeviceRegistrationHook`. A task that
 * waits and has no other reason is cancelled as no longer applying and its seat stays as it was; a task another source asks for goes on; a
 * task in progress is left to the IT Admin who works it, who closes it by what happened at the provider, and the IT Admin in charge is
 * told once for the case. Completed revocations are counted and kept. IT is also told when a company account needs reopening. The controlled procedure
 * (no account) withdraws as the Super Admin it serves and the Audit Trail says `OPERATOR`.
 */
@Injectable()
export class OffboardingCancelTakeBack {
  constructor(
    private readonly licensing: LicensingApi,
    private readonly guard: TransferGuardService,
    private readonly notifications: NotificationsApi,
    private readonly notifier: PersonnelNotifier,
    private readonly handovers: OffboardingHandoverService,
  ) {}

  /** Settles the login block and withdraws the revocations belonging to this departure. */
  async settleBlock(
    tx: DbTx,
    actor: PersonnelActor,
    held: OffboardingRecord,
    today: BusinessDate,
  ): Promise<BlockSettled> {
    const block = await this.handovers.releaseAccessBlock(tx, held.employeeId, today);
    const inForce = cancelTakesBackEffects(block);
    const withdrawn = await this.withdrawRevocations(tx, actor, held);
    if (withdrawn.itAdminToClose > 0 || held.accountLockAt !== null) {
      await this.tellItAdmin(tx, held, withdrawn.itAdminToClose);
    }

    return {
      block,
      inForce,
      withdrawn,
    };
  }

  private async withdrawRevocations(
    tx: DbTx,
    actor: PersonnelActor,
    held: OffboardingRecord,
  ): Promise<RevocationsWithdrawn> {
    const source = departureRevocationSource(held.accessBlockMode);
    const tasks = await this.licensing.listRevocationsOfReference(tx, { source, referenceId: held.id });
    if (tasks.length === 0) return revocationsWithdrawnOf([]);
    const principal = await this.guard.standIn(tx, actor);
    const operator = actor.kind === 'OPERATOR' ? actor : undefined;
    const outcomes: WithdrawnRevocation['outcome'][] = [];
    for (const { assignmentId } of tasks) {
      const withdrawn = await this.licensing.withdrawRevocationReason(tx, principal, {
        assignmentId,
        source,
        referenceId: held.id,
        cause: 'NO_LONGER_APPLIES',
        cancelInProgressClaimedBy: principal.appUserId,
        ...(operator ? { operator } : {}),
      });
      outcomes.push(withdrawn.outcome);
    }
    return revocationsWithdrawnOf(outcomes);
  }

  /**
   * Notifies the acting IT Admins of the department (or the usable Super Admin fallback) once for the case, excluding the departing
   * employee whose account is blocked.
   */
  private async tellItAdmin(tx: DbTx, held: OffboardingRecord, taskCount: number): Promise<void> {
    for (const recipientEmployeeId of await this.notifier.itAdminsOrSuperAdminOfDeparture(tx, held)) {
      const delivery = {
        organizationId: held.organizationId,
        recipientEmployeeId,
        subject: { type: 'OFFBOARDING_CASE' as const, id: held.id },
      };
      const params = { caseId: held.id, employeeId: held.employeeId };
      if (taskCount > 0) {
        await this.notifications.notifyInApp(tx, {
          ...delivery,
          code: 'DEPARTURE_REVOCATION_IT_CLOSE',
          params: { ...params, taskCount },
          eventKey: `DEPARTURE_REVOCATION_IT_CLOSE:${held.id}`,
        });
      }
      if (held.accountLockAt !== null) {
        await this.notifications.notifyInApp(tx, {
          ...delivery,
          code: 'DEPARTURE_CANCELLED_REOPEN_ACCOUNT',
          params,
          eventKey: `DEPARTURE_CANCELLED_REOPEN_ACCOUNT:${held.id}`,
        });
      }
    }
  }
}
