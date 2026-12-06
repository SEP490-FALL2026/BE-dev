import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { Hook } from '../../../core/extension/hook';
import { Contributions } from '../../../core/extension/contributions';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { EvidenceOwnerKind, OpenSeatHoldings } from './catalog.types';

/** The owning module checks existence and current responsibility, including Super Admin access to existing owners. */
export interface EvidenceOwnerReader {
  kind: EvidenceOwnerKind;
  canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean>;
}

@Injectable()
export class EvidenceReadAccess extends Contributions<EvidenceOwnerReader> {
  constructor() {
    super('catalog.evidence-read-access');
  }
}

// The points the catalog opens for the modules above it (`core/extension`): they bind them from a `*.listener.ts` when their
// module starts, so the catalog never imports them. One instance of each per application.

export interface OpenK4GrantTask {
  taskId: string;
  planId: string;
  requestId: string | null;
  subscriptionId: string | null;
  createdAt: Date;
}

/**
 * What the catalog needs to know of the seats that licensing holds, without importing it (ADR-0013 item 4). An assignment holds
 * a seat from the day it is made until it ends or fails; one that has not ended counts, a future start included.
 */
export interface SeatOccupancyReader {
  /** The assignments of the subscription that have not ended and have not failed as of `day`. */
  occupiedBySubscription(subscriptionId: string, day: BusinessDate, tx?: DbTx): Promise<number>;
  /** How many different people hold an assignment on these plans that has not ended and has not failed. */
  openHolderCount(planIds: readonly string[], day: BusinessDate): Promise<number>;
  /**
   * The first `limit` assignments on these plans that have not ended and have not failed, how many there are in all and
   * how many per plan (never every seat); with `tx`, read in the caller's transaction.
   */
  openAssignmentsOfPlans(
    planIds: readonly string[],
    day: BusinessDate,
    limit: number,
    tx?: DbTx,
  ): Promise<OpenSeatHoldings>;
  /** Which of these subscriptions have an assignment that has not ended and has not failed as of `day`: one read for any number of them. */
  subscriptionsWithOpenSeats(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<ReadonlySet<string>>;
  /**
   * For each of these subscriptions, the seats it holds from `day` on (the most assignments held on any day from then, as the database counts a
   * new seat) and how many of the assignments not ended are held by a right whose revocation is still open: one read for any number of
   * them. A subscription nobody holds a seat of is absent.
   */
  seatsOfSubscriptions(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<ReadonlyMap<string, { occupied: number; inRevocation: number }>>;
  /**
   * Combined single-query read for `GET /subscriptions`: returns both subscription-level peak/revocation occupancy and
   * per-`(subscription, plan)` today occupancy (`G-8`).
   */
  seatsAndPlansOfSubscriptions(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<{
    bySubscription: ReadonlyMap<string, { occupied: number; inRevocation: number }>;
    bySubscriptionPlan: ReadonlyMap<string, number>;
  }>;
  occupiedBySubscriptionPlans(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<ReadonlyMap<string, number>>;
  /**
   * For each of these lots, the keys in the store and not withdrawn, those given to a person and those withdrawn, in one read. A lot with no key is
   * absent. What the list of lots says of the keys of each (`keysInStore`, and what can be granted at once).
   */
  keyCountsOfLots(
    lotIds: readonly string[],
    tx?: DbTx,
  ): Promise<ReadonlyMap<string, { inStore: number; assigned: number; withdrawn: number }>>;
  /** Whether any key of the lot has ever been assigned, activated on a device, or recorded in lot charges. */
  hasLotBeenUsed(lotId: string, tx?: DbTx): Promise<boolean>;
  openGrantTasksWithoutKeyOfPlans(planIds: readonly string[], tx?: DbTx): Promise<OpenK4GrantTask[]>;
}

/**
 * The reader of occupied seats, bound by `licensing`. A rule that needs the seats (a quantity that cannot go under them, a
 * software that cannot be retired while they are held, a department kept in use by a perpetual purchase) asks it; unbound, it
 * fails loudly instead of letting the rule pass.
 */
@Injectable()
export class SeatOccupancyHook extends Hook<SeatOccupancyReader> {
  constructor() {
    super('catalog.seat-occupancy');
  }
}

/** Where the installation of the organization stands, as far as the rules of the catalog that only bind after it need to know. */
export interface SeatBaselinePhase {
  /** True once the seat baseline of the organization is closed: from then on a second subscription of a K2 or K4 plan is refused (`QĐ-104k`(3)). */
  isClosed(tx: DbTx, organizationId: string): Promise<boolean>;
}

/**
 * The phase of the seat baseline, bound by `licensing`. While it is open a duplicate subscription of a shared-pool plan is only warned
 * about; once closed it is refused. Unbound, the catalog takes the baseline as closed, so nothing is let through by accident.
 */
@Injectable()
export class SeatBaselinePhaseHook extends Hook<SeatBaselinePhase> {
  constructor() {
    super('catalog.seat-baseline-phase');
  }
}
