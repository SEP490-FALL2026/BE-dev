import type { PeriodRefusal } from './subscription-period.types';

/** The catalog refused to record the period a renewal makes; nothing is written. */
export class SubscriptionPeriodRefusedError extends Error {
  /** `planId` names the plan whose application is retired when the refusal is `APPLICATION_RETIRED`. */
  constructor(
    readonly reason: PeriodRefusal,
    readonly planId?: string,
  ) {
    super(`The new period of the subscription was refused: ${reason}.`);
    this.name = 'SubscriptionPeriodRefusedError';
  }
}
/** A live line of this plan already serves the workspace. The conflicting period may be unknown after a concurrent insert. */
export class PlanAlreadyServedError extends Error {
  constructor(
    readonly planId: string,
    readonly subscriptionId: string | null,
  ) {
    super('A live subscription line already serves this plan in the workspace.');
    this.name = 'PlanAlreadyServedError';
  }
}

export class EmergencySeatCarryRefusedError extends Error {
  constructor(
    readonly planId: string,
    readonly seatsInUse: number,
    readonly quantity: number,
    readonly emergencySeats: number,
  ) {
    super('The renewed line has no seat available for the emergency account.');
  }
}
