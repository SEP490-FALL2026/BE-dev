import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AssignmentService } from '../assignment/assignment.service';
import {
  RenewalSavingsService,
  type RecordRealisedSavingInput,
  type RecordRealisedSavingResult,
} from '../subscription-renewal/savings/renewal-savings.service';
import { ProvisioningFailureService, type FailureRecorded } from '../provisioning/provisioning-failure.service';
import {
  ProvisioningCancellationService,
  type GrantCancelInput,
} from '../provisioning/grant-cancellation/provisioning-cancellation.service';
import { RevocationViewService } from '../provisioning/revocation-view.service';
import { RevocationWithdrawalService } from '../provisioning/revocation-withdrawal/revocation-withdrawal.service';
import { RevocationService } from '../provisioning/revocation.service';
import { SharedPoolService } from '../shared-pool/shared-pool.service';
import type {
  AssignmentRecord,
  GrantCancellation,
  HeldSoftware,
  OpenedRevocation,
  OpenRevocationInput,
  PersonalSeat,
  ProvisioningFailureKind,
  ProvisioningKind,
  ProvisioningTaskStatus,
  RightChain,
  SeatHolding,
  RevocationSource,
  SelfExecutionMode,
  SystemActor,
  TerminatingAccess,
  WaitingRegrant,
  WithdrawnRevocation,
  WithdrawRevocationInput,
} from './licensing.types';
import type { GrantTaskRef } from './licensing-open-grants.types';

/**
 * The licensing facade other modules call for the revocation of personal seats, the grant task of a request, the failures of the
 * connector, and the seats a person holds. The rules of the seats themselves live behind it.
 */
@Injectable()
export class LicensingApi {
  constructor(
    private readonly assignments: AssignmentService,
    private readonly provisioningFailures: ProvisioningFailureService,
    private readonly cancellations: ProvisioningCancellationService,
    private readonly revocations: RevocationService,
    private readonly withdrawals: RevocationWithdrawalService,
    private readonly revocationView: RevocationViewService,
    private readonly sharedPool: SharedPoolService,
    private readonly renewalSavings: RenewalSavingsService,
  ) {}

  /**
   * The one gate that opens the revocation of a personal seat, for every source (a return, a departure, a transfer review, an
   * expiry, a reduced or cancelled subscription...): a task of the queue is made, or, when the seat has one already, the
   * reason is added to it. Done in the transaction of the source, which decides who is revoked and why; the seat is given back
   * only when the task is completed. Asking again for the same source and reference changes nothing. Throws
   * RevocationRefusedError, AssignmentNotFoundError, AssignmentNotOpenError, SeatTargetNotFoundError and
   * ProvisioningAnotherItAdminNeededError. A sweeper that acts on a rule passes the system as `actor`: the task is then marked as made by
   * the system and no self-execution rule applies.
   */
  openRevocation(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    input: OpenRevocationInput,
  ): Promise<OpenedRevocation> {
    return this.revocations.open(tx, actor, input);
  }

  /**
   * Takes back the reason a source gave for the revocation of a seat (the source decided otherwise, or its cause ended), in the
   * transaction of that source: the task goes on while another reason stands, and is cancelled as no longer applying when none does
   * (a task in progress only when `cancelInProgressClaimedBy` is the IT Admin who took it). Asking twice changes nothing. The
   * listeners hear `REASON_WITHDRAWN`.
   */
  withdrawRevocationReason(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: WithdrawRevocationInput,
  ): Promise<WithdrawnRevocation> {
    return this.withdrawals.withdraw(tx, actor, input);
  }

  /**
   * The personal seats a person holds on `onDate` or will, with how each is taken away (its kind of provisioning, the note of
   * the plan and whether removal loses data) and the revocation under way: what the list of a departure and the review after a
   * transfer start from. A fixed number of statements however many seats there are.
   */
  listPersonalSeatsOf(employeeId: string, onDate: BusinessDate, tx?: DbTx): Promise<PersonalSeat[]> {
    return this.revocationView.personalSeatsOf(employeeId, onDate, tx);
  }

  /**
   * The request that made each of these rights and the assignments each continues (a renewal or a handover carries a right on), in the order
   * given: what the module of requests finds the money held for a right by when it gives it back without a revocation completed, the day a
   * transfer takes effect (`QĐ-111bg`). Read in the caller's transaction.
   */
  listRightChainsOf(tx: DbTx, assignmentIds: readonly string[]): Promise<RightChain[]> {
    return this.revocationView.rightChainsOf(tx, assignmentIds);
  }

  /**
   * Which of these rights a later right replaced (R-49): the ones the grant of a request ended the day it gave the person the same software again on
   * the same subscription, and so the grace of a transfer does not take back. One statement.
   */
  listRegrantedAssignments(assignmentIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    return this.assignments.regrantedAmong(assignmentIds, tx);
  }

  /**
   * The grants of a right asked for again (R-49) of this person that still wait (not done, not failed, not cancelled), with the day the right each
   * ended began: a transfer is not closed while one waits, because a grant that fails gives its old right back. One statement.
   */
  listWaitingRegrants(employeeId: string, tx?: DbTx): Promise<WaitingRegrant[]> {
    return this.assignments.waitingRegrantsOf(employeeId, tx);
  }

  /**
   * The software a person holds on `onDate` (personal seats begun, not failed, not cancelled, not ended), oldest first, with how many
   * there are in all: what a department head reads of a member. The page and the count share a snapshot, and the number of
   * statements does not grow with the page.
   */
  pageHeldSoftwareOf(
    employeeId: string,
    onDate: BusinessDate,
    page: { skip: number; take: number },
    tx?: DbTx,
  ): Promise<{ items: HeldSoftware[]; total: number }> {
    return this.revocationView.heldSoftwareOf(employeeId, onDate, page, tx);
  }

  /** Which of these subscriptions the company has decided to end (the live renewal case was decided `CANCEL`), in one statement. */
  getSubscriptionIdsToEnd(subscriptionIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    return this.renewalSavings.endingAmong(subscriptionIds, tx);
  }

  /** How many seats each of these subscriptions holds as of `onDate`, the way the warehouse counts them (a service account and a future start included), in one statement. */
  countSeatsOfSubscriptions(
    subscriptionIds: readonly string[],
    onDate: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    return this.assignments.countHoldingOfSubscriptions(subscriptionIds, onDate, tx);
  }

  /**
   * The seats of these subscriptions held as of `onDate`, counted the way the warehouse counts them (a service account and a future start
   * included), by the person who holds each or answers for it, in one statement: the baseline charges a seat to that person's department
   * (`QĐ-103k`).
   */
  countSeatsByHolderOfSubscriptions(
    subscriptionIds: readonly string[],
    onDate: BusinessDate,
    tx?: DbTx,
  ): Promise<SeatHolding[]> {
    return this.assignments.countHoldingByHolder(subscriptionIds, onDate, tx);
  }

  /** How many personal seats each of these people holds on `onDate` or will, in one statement (the people with none are absent). */
  countPersonalSeatsOf(employeeIds: readonly string[], onDate: BusinessDate, tx?: DbTx): Promise<Map<string, number>> {
    return this.revocationView.countPersonalSeats(employeeIds, onDate, tx);
  }

  /**
   * How many personal seats each of these people holds on `onDate` or will **without a completed task of revocation**, in one statement
   * (the people with none are absent): the late rights of a departure (`QĐ-110c`), whether or not a task was ever opened for the seat.
   */
  countPersonalSeatsWithoutCompletedTaskOf(
    employeeIds: readonly string[],
    onDate: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    return this.revocationView.countPersonalSeatsWithoutCompletedTask(employeeIds, onDate, tx);
  }

  /**
   * How many personal seats of one kind of provisioning (K1: the mailbox) a person holds on `onDate` or will **without a completed task of
   * revocation**: what a departure asks before it locks the mailbox for good (`B-1`, `QĐ-110e`), the same seats
   * {@link LicensingApi.countPersonalSeatsWithoutCompletedTaskOf} counts, narrowed to the kind. One statement.
   */
  countPersonalSeatsOfKindWithoutCompletedTask(
    employeeId: string,
    kind: ProvisioningKind,
    onDate: BusinessDate,
    tx?: DbTx,
  ): Promise<number> {
    return this.revocationView.countPersonalSeatsOfKindWithoutCompletedTask(employeeId, kind, onDate, tx);
  }

  /**
   * Which of these people have a completed K1 revocation that ticked the lock of the mailbox of a departure (the step only the last K1
   * revocation of a person carries): what the personnel module settles the lock of the mailbox from when it could not write it as the
   * revocation completed (`P28`). One statement for any number of people; the people with none are absent.
   */
  listPeopleWithMailboxLockTicked(
    people: readonly { employeeId: string; since: Date }[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    return this.revocationView.mailboxLockTickedAmong(people, tx);
  }

  /**
   * Which of these seats have a revocation under way or done that a source asked for with this reference (the record of its own
   * decision, for example the review a head made), whatever else asked for it too: what tells a source whether the seat it decided
   * about is already being taken back. A revocation that was cancelled or closed as failed does not count. One statement.
   */
  listRevocationsOpenedFor(
    reference: { sources: readonly RevocationSource[]; referenceId: string },
    assignmentIds: readonly string[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    return this.revocationView.openedByReference(reference.sources, reference.referenceId, assignmentIds, tx);
  }

  /**
   * The K1 seats of these people whose renewal is cancelled but whose access runs on to the end of the paid period: the warning
   * that a person who left still has access until a day. A fixed number of statements however many people there are.
   */
  listTerminatingAccess(employeeIds: readonly string[], tx?: DbTx): Promise<TerminatingAccess[]> {
    return this.revocationView.terminatingAccess(employeeIds, tx);
  }

  /**
   * Self-execution mode when an acting IT Admin works on a task for themselves: allowed and marked as self-executed
   * so the audit event records it and the Super Admin is notified once for the task (`SoD-5`).
   */
  selfExecutionMode(actor: AuthenticatedPrincipal, beneficiaryEmployeeId: string): Promise<SelfExecutionMode> {
    return this.revocations.selfExecutionMode(actor, beneficiaryEmployeeId);
  }

  /**
   * Locks the grant task of a request before the request itself is locked, so the order of locks is the one of the IT Admin
   * who works the task. Returns whether IT can cancel the locked task for a departing beneficiary.
   */
  lockGrantOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<boolean> {
    return this.cancellations.lockGrantOf(tx, requestId, employeeId);
  }

  /** Locks the latest `GRANT`/`EXTEND` task of a request (or group line) and returns its reference, or null. */
  lockGrantTaskStatusOf(tx: DbTx, requestId: string, employeeId?: string): Promise<GrantTaskRef | null> {
    return this.cancellations.lockGrantTaskStatusOf(tx, requestId, employeeId);
  }

  /** Locks the latest `GRANT`/`EXTEND` tasks for multiple requests in `t.id ASC` order (`FOR UPDATE OF t`). */
  lockGrantTasksOf(
    tx: DbTx,
    refs: readonly { requestId: string; employeeId?: string }[],
  ): Promise<Map<string, GrantTaskRef>> {
    return this.cancellations.lockGrantTasksOf(tx, refs);
  }

  /** Reads the latest `GRANT`/`EXTEND` task reference of a request (or group line) without locking. */
  grantTaskStatusOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<GrantTaskRef | null> {
    return this.cancellations.grantTaskStatusOfRequest(tx, requestId, employeeId);
  }

  /** Reads the latest `GRANT` task status of an assignment without locking (§14.1). */
  grantTaskStatusOfAssignment(tx: DbTx, assignmentId: string): Promise<ProvisioningTaskStatus | null> {
    return this.cancellations.grantTaskStatusOfAssignment(tx, assignmentId);
  }

  /**
   * The seat the grant of a request made, when that grant is done: where a person whose request cannot be withdrawn goes on, with
   * the return of that seat (`US-05-13`). Null when the request has no grant or its grant is not done.
   */
  completedGrantOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<string | null> {
    return this.cancellations.completedGrantOf(tx, requestId, employeeId);
  }

  /**
   * What the withdrawal of a request or an effective transfer does to its grant (`US-05-08`, SPEC 0.10 §3.4): a task nobody has worked is
   * cancelled with its assignment, and every other case is answered for the caller to act on. Done in the caller transaction. Throws
   * AssignmentNotFoundError and AssignmentNotOpenError.
   */
  cancelGrantOfRequest(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    input: GrantCancelInput,
  ): Promise<GrantCancellation> {
    return this.cancellations.cancelForWithdrawal(tx, actor, input);
  }

  /**
   * The entry of the connector when a try failed (US-07-04): a temporary failure waits for its next try, anything else
   * goes to the failure queue for an IT Admin to decide. Throws ProvisioningTaskNotFoundError,
   * ProvisioningTaskNotConnectorError and ProvisioningTaskStateError.
   */
  recordProvisioningFailure(input: {
    taskId: string;
    kind: ProvisioningFailureKind;
    detail: string;
    now?: Date;
  }): Promise<FailureRecorded> {
    return this.provisioningFailures.recordFailure(input);
  }

  /**
   * One page of the personal seats a person holds today in these plans, and how many in all: what a head sees of the
   * tools a person already has that do the same work as the one asked for (`US-05-04` AC-3).
   */
  async getSeatsHeldInPlans(
    employeeId: string,
    planIds: readonly string[],
    page: { skip: number; take: number },
    tx?: DbTx,
  ): Promise<{ items: AssignmentRecord[]; total: number }> {
    return this.assignments.pageHeldOfPlans(employeeId, planIds, page, tx);
  }

  /**
   * Returns transfer IDs that still have an open assignment whose transfer revocation closed as failed
   * and currently has no live revocation task. One statement.
   */
  listTransferIdsWithFailedRevocation(transferIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    return this.revocationView.transferIdsWithFailedRevocation(transferIds, tx);
  }

  /**
   * Records the avoided cost for a grant task completed from the shared pool (`B1-R8`, idempotent per task).
   */
  recordAvoidedCost(
    tx: DbTx,
    taskId: string,
    amount: { amountMinor: bigint; currency: string },
    completedOn: BusinessDate,
  ): Promise<void> {
    return this.sharedPool.recordAvoidedCost(tx, taskId, amount, completedOn);
  }

  /**
   * Records one-time realised renewal savings when Finance confirms the first invoice of the renewed period
   * (or closes its discrepancy case, `Q-G`).
   */
  recordRealisedSaving(tx: DbTx, input: RecordRealisedSavingInput): Promise<RecordRealisedSavingResult> {
    return this.renewalSavings.recordRealisedSaving(tx, input);
  }

  /** Effective personal holdings, separated by request and beneficiary key, in one read. */
  personalHoldingsIn(
    pairs: readonly { key: string; employeeId: string; planIds: readonly string[] }[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, string[]>> {
    return this.assignments.personalHoldingsIn(pairs, day, tx);
  }

  departmentEquivalentsOf(
    pairs: readonly { departmentId: string; planIds: readonly string[] }[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, Map<string, string[]>>> {
    return this.assignments.departmentEquivalentsOf(pairs, day, tx);
  }

  freeSeatsOfPlans(planIds: readonly string[], today: BusinessDate) {
    return this.sharedPool.stockOfPlans(planIds, today);
  }

  /** Whether the assignment has a GRANT task still open (not COMPLETED, CANCELLED, or CLOSED_FAILED). */
  hasPendingGrantTask(tx: DbTx, assignmentId: string): Promise<boolean> {
    return this.revocationView.hasPendingGrantTask(tx, assignmentId);
  }

  /** Which of these assignments currently have a live revocation task. */
  listLiveRevocationAssignmentIds(tx: DbTx, assignmentIds: readonly string[]): Promise<Set<string>> {
    return this.revocationView.liveRevocationAssignmentIds(tx, assignmentIds);
  }

  /** Looks up assignments by id in one statement. */
  findAssignmentsByIds(ids: readonly string[], tx?: DbTx): Promise<AssignmentRecord[]> {
    return this.assignments.findByIds(ids, tx);
  }

  /** Forward chain lookup for the last open (`valid_until IS NULL`) personal assignment of `employeeId` starting at `assignmentId`. */
  liveSuccessorOf(tx: DbTx, assignmentId: string, employeeId: string): Promise<string | null> {
    return this.revocationView.liveSuccessorOf(tx, assignmentId, employeeId);
  }
}
