import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { Contributions } from '../../../core/extension/contributions';
import { Hook } from '../../../core/extension/hook';
import { Listeners } from '../../../core/extension/listeners';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { PendingRenewal, RenewalFinancialReader, RenewalUsageReader } from './licensing-renewal.types';
import type { SeatBaselineClosedHolder } from './licensing.types';
import type {
  GrantOutcome,
  GrantRequestAnswer,
  RevocationContext,
  RevocationReasonFacts,
  GrantOutcomeFacts,
  RevocationTaskFacts,
  RightChain,
} from './licensing.types';

/**
 * What the grant of a seat asks of the module that owns requests, which binds it when it starts so licensing never imports it
 * (ADR-0015, the way the catalog learns how seats are held, ADR-0013 item 4).
 */
export interface GrantRequestGate {
  /**
   * The state of the request as a read without a lock: to find the plan and the person before the grant begins. A request for a
   * group is granted one person at a time, so every call names the person (`employeeId`); a request for one person ignores it.
   */
  check(requestId: string, employeeId?: string): Promise<GrantRequestAnswer>;
  /**
   * Inside the transaction of the grant: locks the request, judges it again and, only if it may be granted, moves it to
   * the state of a request being carried out (what lets it be granted once). Any answer but `GRANTABLE` leaves it as it was.
   */
  claimForGrant(tx: DbTx, requestId: string, employeeId?: string): Promise<GrantRequestAnswer>;
  /**
   * Inside the transaction that completes or closes as failed the task of a grant: says how the request ended. A completed grant also says
   * what was granted (`facts`): from the pool or not, the kind, the day, the assignment.
   */
  reportOutcome(
    tx: DbTx,
    requestId: string,
    outcome: GrantOutcome,
    employeeId?: string,
    facts?: GrantOutcomeFacts,
  ): Promise<void>;
  /**
   * Inside the transaction in which the IT Admin completes the task of an extension (`BR-MF1-08d`): the renewal the task answers for is
   * applied (the record that follows the old one is written) and the request ends, as the module of requests decides. `actor` is the IT
   * Admin who completed it.
   */
  reportExtended(tx: DbTx, actor: AuthenticatedPrincipal, requestId: string, now: Date): Promise<void>;
  /**
   * Inside the transaction in which the IT Admin closes the failed task of an extension (`BR-MF1-08d`): the extension will not be done, so
   * the renewal the task answers for fails as a failed grant does (what was held goes back) and the right keeps the end it had. A request
   * that is not a renewal waiting for the task changes nothing. `actor` is the IT Admin who closed it.
   */
  reportExtensionFailed(tx: DbTx, actor: AuthenticatedPrincipal, requestId: string, now: Date): Promise<void>;
  /** Whether the request waits for the IT Admin to close the task of its grant as cancelled: nothing else is decided on it. */
  isWithdrawing(tx: DbTx, requestId: string, employeeId?: string): Promise<boolean>;
  /**
   * Inside the transaction in which the IT Admin cancels the failed task of a withdrawn request: the request ends as withdrawn
   * and what was held for it goes back. Returns false, changing nothing, when the request was not waiting for that.
   */
  reportCancelled(tx: DbTx, requestId: string, employeeId?: string): Promise<boolean>;
  /**
   * Returns `${requestId}:${beneficiaryEmployeeId}` keys for items whose request is spend-approved and eligible for
   * seat purchase on `expectedPlanId`.
   */
  checkSeatPurchaseItems(
    tx: DbTx,
    items: readonly { requestId: string; beneficiaryEmployeeId: string }[],
    expectedPlanId: string,
  ): Promise<Set<string>>;
  /**
   * Counts company-wide grantable waiting items for `planId` (approved GRANT, ACCEPTED SERVICE_ACCOUNT, and APPROVED
   * GROUP_GRANT lines; excludes RENEWAL and already-claimed items).
   */
  countGrantable(tx: DbTx, planId: string): Promise<number>;
  /** Returns `(beneficiaries, chargedExcess)` per `REQUEST` lot id for `F11` seat reservation checks. */
  reservedForRequestLots(
    lotRequests: readonly { lotId: string; requestId: string }[],
    tx?: DbTx,
  ): Promise<Map<string, { beneficiaries: number; chargedExcess: number }>>;
  /** Whether the lot already has at least one `license_lot_charges` row. */
  hasLotCharges(lotId: string, tx?: DbTx): Promise<boolean>;
  /** Unlocked read of `switch_from_assignment_id` on a request (used in `beforeLock` of `ProvisioningService.complete`, R2-2). */
  switchSourceOf(tx: DbTx, requestId: string): Promise<string | null>;
  /**
   * In-place plan switch completion: locks every request in the money scope of `source` together with `requestId`
   * in one ordered `FOR UPDATE` statement. Returns the sorted list of locked request ids.
   */
  lockForInPlaceCompletion(tx: DbTx, input: { requestId: string; source: RightChain }): Promise<string[]>;
  /**
   * After Licensing locks the source assignment (tier 8): re-reads the money scope of `source` together with `requestId`
   * and throws `TransientDatabaseError` if the set differs from `lockedRequestIds`.
   */
  confirmInPlaceScope(
    tx: DbTx,
    input: { requestId: string; source: RightChain; lockedRequestIds: readonly string[] },
  ): Promise<void>;
}

/** The one gate of requests the provisioning asks (bound by requests; every graph that loads licensing loads it). */
@Injectable()
export class GrantRequestGateHook extends Hook<GrantRequestGate> {
  constructor() {
    super('licensing.grant-request-gate');
  }
}

/**
 * What a revocation tells the modules that extend it (the return of a seat of `g5-return-and-renewal-requests`, the release of
 * the money held for the seat, the ghost seat rule), in the transaction of each moment: they open their step when it opens (`OPENED`), may refuse
 * to let the work start or end by throwing at `BEFORE_WORK`, learn how the work ended (`AFTER_WORK`), and are told when the task
 * is closed as failed (`CLOSED_FAILED`) or a source takes back one of its reasons (`REASON_WITHDRAWN`). The status of the task says which moment of the work it is: before the task is taken it is
 * `QUEUED` or `RETRY_SCHEDULED`, before it is completed `IN_PROGRESS`; after it is `IN_PROGRESS` or `COMPLETED`.
 */
export type RevocationEvent =
  | {
      /**
       * A task was opened or a reason added to it. `reasons` are all the task has, the first first; `actor` is who asked for the
       * revocation (null when the system did, on a rule) and `now` the instant the source gave (or the clock): the day a deadline counts from.
       */
      moment: 'OPENED';
      task: RevocationTaskFacts;
      reasons: readonly RevocationReasonFacts[];
      context: RevocationContext;
      actor: AuthenticatedPrincipal | null;
      now: Date;
    }
  | {
      /**
       * A source took back one of its reasons (`withdrawRevocationReason`). `remaining` are the reasons that still stand, the first first;
       * `cancelled` is true when none stood and the task ended as cancelled (`task.status` is then `CANCELLED`).
       */
      moment: 'REASON_WITHDRAWN';
      task: RevocationTaskFacts;
      withdrawn: RevocationReasonFacts;
      remaining: readonly RevocationReasonFacts[];
      cancelled: boolean;
      now: Date;
      actor: AuthenticatedPrincipal;
    }
  | { moment: 'BEFORE_WORK'; task: RevocationTaskFacts; now: Date }
  | { moment: 'AFTER_WORK'; task: RevocationTaskFacts; now: Date; actor: AuthenticatedPrincipal }
  | {
      /** The IT Admin closed the failed task for good: the seat stays as it was. */
      moment: 'CLOSED_FAILED';
      task: RevocationTaskFacts;
      closeReason: string;
      now: Date;
      actor: AuthenticatedPrincipal;
    };

/**
 * The modules that extend a revocation, told in the order they were added and stopped at the first that throws. A test pins the
 * order (`provisioning-revocation-read-contracts.integration-spec.ts`). No handover is confirmed any more (`QĐ-110g`), so no listener
 * holds the work for it.
 */
@Injectable()
export class RevocationListeners extends Listeners<RevocationEvent, DbTx> {
  constructor() {
    super('licensing.revocation');
  }
}

/**
 * Whether a seat has a renewal waiting for its decision (`US-05-14` AC-4): the revocation of a right that has reached its end
 * (`g6-time-limited-access`) leaves it alone while one is. Implemented by the module of requests.
 */
export interface RenewalHold {
  hasPendingRenewal(assignmentId: string, tx?: DbTx): Promise<boolean>;
  /**
   * The renewal waiting for its decision of each of these seats, in one read: the queue of the rights that have ended
   * (`g6-time-limited-access`) keeps such an item waiting and shows where its request stands. A seat with none is absent.
   */
  pendingRenewalsOf(assignmentIds: readonly string[], tx?: DbTx): Promise<Map<string, PendingRenewal>>;
  /**
   * How many requests for the plan are not in a final state (a request of a person, of a group or to go on using, at any step): while
   * one is open the renewal of a subscription of the plan is not cancelled (`QĐ-103e`).
   */
  openRequestsOfPlan(planId: string, tx?: DbTx): Promise<number>;
  /**
   * How many people the requests for the plan, approved in full, are still to be granted for: the request waits for the IT Admin to
   * make the task of its grant, so no seat of a subscription holds it yet (`QĐ-103e`, `QĐ-103v`(2)). A request to go on using is not
   * one (it is read through `pendingRenewalsOf`) and a grant whose task was made is read by the seat it holds.
   */
  approvedAwaitingGrantOfPlan(planId: string, tx?: DbTx): Promise<number>;
}

/** The renewals of requests that hold a seat (bound by requests). */
@Injectable()
export class RenewalHoldHook extends Hook<RenewalHold> {
  constructor() {
    super('licensing.renewal-hold');
  }
}

/** The open departure cases that qualify for the case reminder on a working day. */
export interface DepartureReminder {
  remindedByCase(employeeIds: readonly string[], today: BusinessDate): Promise<ReadonlySet<string>>;
}

@Injectable()
export class DepartureReminderHook extends Hook<DepartureReminder> {
  constructor() {
    super('licensing.departure-reminder');
  }
}

/**
 * What closing the seat baseline (step 4 of the installation) tells the modules that act on it, in the transaction of the closing
 *, once, after the closing is written and audited. `holders` are only the people who hold a seat on a subscription owned by
 * another department than their own, one entry for each person, sorted by employee id.
 */
export interface SeatBaselineClosedEvent {
  organizationId: string;
  /** The closing day in the calendar of the organization. */
  closedOn: BusinessDate;
  holders: SeatBaselineClosedHolder[];
}

/**
 * The modules told of the closing of the seat baseline; a listener that throws rolls the closing back. With none, closing tells nobody.
 * No module listens now: the review after the setup that personnel opened here went with the review after a transfer (`QĐ-110p`).
 */
@Injectable()
export class SeatBaselineClosedListeners extends Listeners<SeatBaselineClosedEvent, DbTx> {
  constructor() {
    super('licensing.seat-baseline-closed');
  }
}

/**
 * Who builds the snapshot of money a renewal is decided on (`US-11-02` AC-4, AC-5): the module that owns budgets and costs adds
 * one reader. With none added the decision is still taken, and the snapshot frozen with it says that no figure was connected
 * instead of showing a 0; with more than one the first is read.
 */
@Injectable()
export class RenewalFinancialContributions extends Contributions<RenewalFinancialReader> {
  constructor() {
    super('licensing.renewal-financial-snapshot');
  }
}

/**
 * Who tells the renewal what the evidence of use says of each seat (the last activity, an open waste recommendation): the owner of
 * usage evidence adds one reader once it exists. With none, the renewal ranks the seats without it and says the usage cannot be
 * judged; it never guesses a usage of 0.
 */
@Injectable()
export class RenewalUsageContributions extends Contributions<RenewalUsageReader> {
  constructor() {
    super('licensing.renewal-usage-evidence');
  }
}
