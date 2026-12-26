import type { BusinessDate } from '../../../../core/business-date';
import type { PendingBlockOutcome } from '../../../identity-access/public/identity-access.types';
import type { WithdrawnRevocation } from '../../../licensing/public/licensing.types';
import type { AccessBlockMode, OffboardingState } from '../offboarding.types';

/** What the new last working day is judged against (`US-03-04` AC-14): the facts of the case, the person and the placement, and the move. */
export function changeFactsOf(
  held: {
    state: OffboardingState;
    accessBlockMode: AccessBlockMode;
    lastWorkingDay: BusinessDate;
    accountLockAt: Date | null;
  },
  read: {
    today: BusinessDate;
    hireDate: BusinessDate;
    placementFrom: BusinessDate | null;
    newLastWorkingDay: BusinessDate;
    reason: string;
    groundsNote?: string | undefined;
    revocationCount: number;
  },
) {
  return {
    state: held.state,
    accessBlockMode: held.accessBlockMode,
    today: read.today,
    hireDate: read.hireDate,
    placementFrom: read.placementFrom,
    currentLastWorkingDay: held.lastWorkingDay,
    newLastWorkingDay: read.newLastWorkingDay,
    reason: read.reason,
    groundsNote: read.groundsNote,
    accountLocked: held.accountLockAt !== null,
    revocationCount: read.revocationCount,
  };
}

/**
 * Whether the login block was already effective, so the cancellation leaves it for the Super Admin to lift and ends machine registration.
 */
export function cancelTakesBackEffects(block: PendingBlockOutcome): boolean {
  return block === 'IN_FORCE';
}

/** What taking back the reasons of the departure did to the tasks, by outcome: the `revocationsWithdrawn` of the answer. */
export interface RevocationsWithdrawn {
  /** Tasks that waited and now are cancelled as no longer applying. */
  cancelled: number;
  /** Tasks in progress, left to the IT Admin who works them to close by what happened at the provider. */
  itAdminToClose: number;
  /** Tasks that go on because another source still asks for the revocation. */
  continues: number;
  /** Completed tasks of this departure, including those for rights that have ended. */
  alreadyDone: number;
}

/** The count of the outcomes of the withdrawals; a seat the departure never asked a revocation for, or whose task ended, counts nowhere. */
export function revocationsWithdrawnOf(outcomes: readonly WithdrawnRevocation['outcome'][]): RevocationsWithdrawn {
  const count = (outcome: WithdrawnRevocation['outcome']): number => outcomes.filter((one) => one === outcome).length;

  return {
    cancelled: count('CANCELLED'),
    itAdminToClose: count('IT_ADMIN_TO_CLOSE'),
    continues: count('CONTINUES'),
    alreadyDone: count('ALREADY_ENDED'),
  };
}
