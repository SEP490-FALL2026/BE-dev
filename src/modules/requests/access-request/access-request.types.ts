import type { Money } from '../../../core/money/money';
import type { BusinessDate } from '../../../core/business-date';
import type { AccessRequestBranchCode, RequestPolicy, RequestStepState } from './access-request.policy';
export type BillingCycleCode = 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'OTHER';
export type MissingPriceReason = 'NO_PRICED_SUBSCRIPTION' | 'CYCLE_UNKNOWN' | 'AMOUNT_TOO_LARGE' | 'AWAITING_QUOTE';
import type { WaitingReason } from './routing.policy';

export type ReadableNeedWaitingReason = WaitingReason;
import type { LineRecord, ReadableCancelCause } from './group-request.types';

export const MAX_CROSS_CHECK_CANDIDATES = 499;

/** The shapes the repository of requests reads and writes; the repository re-exports them, so importers do not change. */

/**
 * `DRAFT` is a paid request saved before the finance gates: it has no Cost Center, no moment it was sent, no step, no check
 * and no commitment. It is neither listed nor readable as a request (`AccessRequestRepo.findById` and every other read filter it out and
 * no wire of a request carries it): only `RequestDraftRepo` and the four draft operations see it.
 */
export type AccessRequestState =
  | 'DRAFT'
  | 'PENDING'
  | 'WAITING_CONTROLLED'
  | 'AWAITING_EXECUTION'
  | 'AWAITING_IT_ASSESSMENT'
  | 'AWAITING_SPEND_SUBMISSION'
  | 'AWAITING_SPEND_DECISION'
  | 'AWAITING_REQUESTER_REVISION'
  | 'REJECTED'
  | 'IT_REJECTED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'FAILED'
  | 'AWAITING_IT_CLOSE'
  | 'WITHDRAWN'
  | 'CANCELLED';
/** A need step is held or waiting, then decided, or closed because the request ended without a decision (`US-05-08`). */
export type NeedStepState = Exclude<RequestStepState, 'COMPLETED'>;
export type DeciderRole = 'MANAGER' | 'SPENDING_APPROVER';

/** What the request costs: nothing for internal software, one amount for the year it is counted in (`QĐ-109`), or a missing price. */
export interface PricingRecord {
  status: 'NOT_APPLICABLE' | 'PRICED' | 'MISSING';
  missingReason: MissingPriceReason | null;
  kind: 'RECURRING' | 'ONE_TIME' | null; // Pricing model: BR-MF1-07
  budgetYear: number | null;
  expectedEndDate: BusinessDate | null; // Date the right ends; BR-MF1-06a
  amountMonths: number | null; // Months of term for calculation; BR-MF1-06
  amount: Money | null;
  unitPrice: Money | null;
  /** The monthly price per seat in dong persisted at submit/reprice time (`access_requests.monthly_price_minor`). */
  monthlyPriceMinor?: bigint | null;
  billingCycle: BillingCycleCode | null;
  /**
   * What the first year of a request to go on using would cost when it begins in the year after the day it is judged (`QĐ-109b`):
   * shown to the approver, never held against a budget. Worked out when the amount is, not stored; null for any other request.
   */
  nextYearAmount: Money | null;
  /**
   * Where the price of a priced request comes from (`QĐ-113a`): `SUBSCRIPTION` the subscription that prices the plan, `PLAN_REFERENCE` the reference price of
   * the plan itself. Not a column: it is shown in the preview and kept in the audit of the request; a record read back from the row does not carry it.
   */
  priceSource?: 'SUBSCRIPTION' | 'PLAN_REFERENCE' | null;
}

/** What the request of a service account adds to a request (`US-05-21`); neither a password nor a key is kept. */
export interface ServiceAccountRecord {
  purpose: string;
  /** The sender's guess of the identifier at the vendor; the one that counts is entered by the IT Admin when granting. */
  expectedIdentifier: string;
  /** The person who answers for the account: the sender. */
  responsibleEmployeeId: string;
  boundaryState: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  boundaryReason: string | null;
  boundaryDecidedByEmployeeId: string | null;
  boundaryDecidedAt: Date | null;
  /** The IT Admin who decided answers for the account themselves and no other usable IT Admin could (`QĐ-77m`). */
  boundarySelfExecuted: boolean;
}

/** What a request for the renewal of a right adds (`US-05-14`): the right it renews, the ends, and what approval wrote. */
export interface RenewalRecord {
  assignmentId: string;
  previousExpectedEndDate: BusinessDate;
  /** Null for a renewal that goes on with no end (_Dùng lâu dài_). */
  newExpectedEndDate: BusinessDate | null;
  /** The months the right would run on without a break once renewed; over twelve needs the confirmation of the head. */
  consecutiveMonths: number;
  /** The record that follows the old one, written when the request was approved; null until then. */
  successorAssignmentId: string | null;
  appliedAt: Date | null;
}

export type AccessRequestKind = 'GRANT' | 'SERVICE_ACCOUNT' | 'RENEWAL' | 'GROUP_GRANT';

export interface TicketRef {
  id: string;
  position: number;
  itemCount: number;
}

export interface NewAccessRequest {
  /** A request for a service account also gets its row of detail, written in the same transaction by its own repository. */
  type?: AccessRequestKind;
  organizationId: string;
  branch: AccessRequestBranchCode;
  state: AccessRequestState;
  /** Null for a proposal of software that is not in the catalog yet. */
  planId: string | null;
  requesterEmployeeId: string;
  /** The people it is for, in order: one today. */
  beneficiaryEmployeeIds: readonly string[];
  departmentId: string;
  /** Null only for a free internal request of a department that has no Cost Center in use (`QĐ-87g(2)`). */
  costCenterId: string | null;
  businessReason: string;
  /** Months of use asked or computed at submission; null for K4. */
  termMonths: number | null;
  /** True when omitted at submission so the right runs until 31 December of the start year. */
  termUntilYearEnd?: boolean;
  pricing: PricingRecord;
  policy: RequestPolicy;
  expectedEndDate?: BusinessDate | null;
  createdByAppUserId: string;
  now: Date;
  needStep: NewNeedStep;
  /** Why the request was left out of GH-1/GH-2 when it was sent; absent or null when it was not (`QĐ-110q`). */
  limitExemption?: LimitExemption | null;
  /** The old right of the person, held from before a transfer, that this request replaces (R-49): only beside the exemption of the grace. */
  replacesAssignmentId?: string | null;
  /** Plan switch (GH-4): the open right of another K1/K2 plan of the same application that this GRANT request replaces. */
  switchFromAssignmentId?: string | null;
  /**
   * The draft this request is made from: the row of the draft becomes the request, so it is the same request from the
   * day it was saved. Absent for a request written new. The caller holds the lock of the draft (`RequestDraftRepo.lock`).
   */
  draftId?: string | null;
  /** Ticket envelope and 1-based position when submitted as part of a multi-item ticket. */
  ticket?: { id: string; position: number };
}

/** A need step as it is written: the first one with the request, the others after it (`addNeedStep`). */
export interface NewNeedStep {
  state: NeedStepState;
  assigneeEmployeeId: string | null;
  routingRow: number;
  waitingReason: WaitingReason | null;
  slaWorkingDays: number;
}

export interface NeedStepRecord {
  id: string;
  state: NeedStepState;
  assigneeEmployeeId: string | null;
  routingRow: number;
  waitingReason: ReadableNeedWaitingReason | null;
  samePersonAsSpend: boolean;
  slaWorkingDays: number;
  createdAt: Date;
  assignedAt: Date | null;
  decidedAt: Date | null;
}

/** A need step with the record of the decision that was taken on it, for a request that has more than one. */
export interface NeedStepWithDecision extends NeedStepRecord {
  decision: ApprovalRecordRecord | null;
}

/** The electronic approval record of a decision (never changed once written). */
export interface ApprovalRecordRecord {
  /** `RETURNED`: sent back to the person who sent the request, to add what is missing (`QĐ-111ap`, R-24). */
  decision: 'APPROVED' | 'REJECTED' | 'RETURNED';
  decidedByEmployeeId: string;
  deciderRole: DeciderRole;
  reason: string | null;
  decidedAt: Date;
}

export interface NewNeedDecision {
  organizationId: string;
  requestId: string;
  stepId: string;
  requestState: AccessRequestState;
  departmentId: string;
  record: ApprovalRecordRecord;
}

/** The withdrawal of a request: who asked, when, why, and when it ended (null while the IT Admin has still to close the task). */
export interface WithdrawalRecord {
  requestedAt: Date;
  requestedByEmployeeId: string;
  reason: string | null;
  withdrawnAt: Date | null;
}

/**
 * The closing of a request whose beneficiary left: who closed it, when, why and the note they gave (`US-03-04` AC-25). Nobody
 * (`null`) when the conversion command closed it for the spending approver (`SPENDING_APPROVER_PARTY`, OD-6).
 */
export interface CancellationRecord {
  cancelledAt: Date;
  cancelledByEmployeeId: string | null;
  cause: ReadableCancelCause;
  note: string | null;
}

/** Why a request is left out of GH-1/GH-2: a request again in the grace of a transfer (`QĐ-110q`, R-49), or after a role ended (`QĐ-108c`). */
export const LIMIT_EXEMPTIONS = ['TRANSFER_GRACE', 'ROLE_ENDED'] as const;
export type LimitExemption = (typeof LIMIT_EXEMPTIONS)[number];

export interface AccessRequestRecord {
  routing?: import('./routing.policy').RequestRouting;
  /** Why the request was left out of GH-1/GH-2 when it was sent (`QĐ-110q`: `TRANSFER_GRACE`); null (or absent) when it was not. */
  limitExemption?: LimitExemption | null;
  /** Plan switch (GH-4): the open right of another K1/K2 plan of the same application that this GRANT request replaces. */
  switchFromAssignmentId?: string | null;
  /** The old right of the person this request replaces (R-49); internal, never on the wire. */
  replacesAssignmentId?: string | null;
  oneStepBlockedReason?: 'PRICE_MISSING' | null;
  id: string;
  organizationId: string;
  type: AccessRequestKind;
  branch: AccessRequestBranchCode;
  state: AccessRequestState;
  planId: string | null;
  requesterEmployeeId: string;
  departmentId: string;
  /** Null only for a free internal request of a department that has no Cost Center in use (`QĐ-87g(2)`): nothing is charged. */
  costCenterId: string | null;
  businessReason: string;
  /** Months of use stored on the request; null for K4 or legacy completed records. */
  termMonths: number | null;
  /** True when omitted at submission so the right runs until 31 December of the start year. */
  termUntilYearEnd?: boolean;
  pricing: PricingRecord;
  /** The line of the plan of the budget it is attached to; null when it is attached to none. */
  planLine: { versionId: string; position: number; confirmed: boolean } | null;
  /** The head chose "outside the plan": a flag for Finance and the approver, never an exception. */
  offPlan: boolean;
  expectedEndDate: BusinessDate | null;
  policy: RequestPolicy;
  submittedAt: Date;
  /** Ticket membership reference when submitted inside a ticket; null for standalone requests. */
  ticket: TicketRef | null;
  /** Null unless the request was withdrawn or is waiting for the IT Admin to close the task of its grant. */
  withdrawal: WithdrawalRecord | null;
  /** Null unless the IT Admin cancelled the request because its beneficiary left. */
  cancellation: CancellationRecord | null;
  /** Set for a request for a service account and for no other. */
  serviceAccount: ServiceAccountRecord | null;
  /** Set for a request for the renewal of a right and for no other. */
  renewal: RenewalRecord | null;
  beneficiaryEmployeeIds: string[];
  /** The first need step: the only one of a request for one person, and the one the single-person routes decide. */
  needStep: NeedStepRecord;
  /** Every need step in order; one for any request but a request for a group, which has one for the others and one for the head. */
  needSteps: NeedStepWithDecision[];
  needDecision: ApprovalRecordRecord | null;
  /** The people of a request for a group, in the order they were named, each with their own state; empty for any other request. */
  lines: LineRecord[];
}

/** What the person already holds of the plan: the seat that makes asking for it again pointless (`US-05-01` AC-2). */
export interface HeldAccess {
  assignmentId: string;
  effectiveFrom: BusinessDate;
  validUntil: BusinessDate | null;
}

/**
 * Why the IT Admin may not close a request because its beneficiary left (`US-03-04` AC-25). The checks run in this order, so a request
 * has one answer; the task of the grant is judged by licensing, in the transaction (`EVIDENCE_REQUIRED` is its answer).
 */
export type CancellationRefusal =
  /** Refused, rejected, completed, failed, withdrawn or already cancelled: nothing is left to close. */
  | 'ALREADY_ENDED'
  /** The requester withdrew and the request waits for the IT Admin to close the task of its grant: that has its own way. */
  | 'WITHDRAWAL_PENDING'
  /**
   * A request for a group with more than one person still live: one of them leaving is not the end of the request, so the IT Admin
   * removes each person who left from their own line. A request whose last live line is the leaver's is that removal.
   */
  | 'GROUP_REQUEST_UNSUPPORTED'
  /** The person it is for still works, handing over included: the request is only listed until they have left. */
  | 'BENEFICIARY_NOT_LEFT'
  /**
   * The request is closed because its beneficiary was transferred, and they are not: they still sit in the department the request was
   * sent from, left the company, or the request is not a request of one person for access.
   */
  | 'BENEFICIARY_NOT_TRANSFERRED';

/**
 * The rows of the routing table that give the need step to a person: the head (1), the spending approver for a head who sent for
 * themselves (2), the head who sent for others (5) and the head who decides the lines of a group an Employee sent (9). Row 8 gives
 * the step to nobody, so its step waits and is never in a queue; rows 3 and 4 (the approver of last resort, `QĐ-93c`) are not written
 * any more, and the migration that drops the old roles refuses a database that still has a pending step on one.
 */
export const HELD_ROUTING_ROWS = [1, 5, 9] as const;

/** The states a request ends in: nothing is left to do for anybody (not `DRAFT`, which is not a request yet). */
export const ENDED_STATES: readonly AccessRequestState[] = [
  'REJECTED',
  'IT_REJECTED',
  'COMPLETED',
  'FAILED',
  'WITHDRAWN',
  'CANCELLED',
];

/**
 * The states of a request that is not open for the person it is for who left: at an end of its own, or waiting for the IT Admin to close
 * the task of a withdrawal (that has its own way).
 */
export const NOT_OPEN_FOR_LEAVER: readonly AccessRequestState[] = [...ENDED_STATES, 'AWAITING_IT_CLOSE'];

/**
 * Where a request that costs money stands on its way to the spending approver, as the people with a part in it read it
 * (`US-06-14` AC-9, AC-13). It says what is waiting and, for a request that stopped, why: and it is never what is left of a
 * budget (`QĐ-82m` `INF-06`).
 */
export type SpendStage =
  | 'NOT_SUBMITTED'
  | 'RETURNED_TO_REQUESTER'
  /** Its check says it uses the reserve and the head has not confirmed it with a line of reason (`BR-MF1-06h`). */
  | 'RESERVE_CONFIRMATION'
  | 'BLOCKED'
  | 'WAITING_SPEND_DECISION'
  /** The spending approver refused it, with the reason (`US-06-01` AC-4). */
  | 'REFUSED';
