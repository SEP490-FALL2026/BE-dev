import type { BusinessDate } from '../../../core/business-date';
import type { ProvisioningKind } from '../../licensing/public/licensing.types';

/**
 * Where the Request to grant a software that a person sent for themselves stands on its way, as the review of the accounts outside the process reads it
 * (`US-13-05` AC-23): before the step of the spending approver, at that step (to be sent as spend, waiting for the decision, or sent back to the
 * requester), or approved (to be carried out, being carried out, or done).
 */
export interface GrantRequestOnItsWay {
  requestId: string;
  stage: 'BEFORE_SPEND' | 'AT_SPEND' | 'APPROVED';
  /** The day it came to the queue of the step of the spending approver, in the calendar of the organization; null before it, or when it was not recorded. */
  reachedSpendOn: BusinessDate | null;
}

/** The Request of one person for one application that a case asks about; a Request done counts only when the right was granted on or after `since`. */
export interface GrantRequestQuestion {
  employeeId: string;
  applicationId: string;
  since: BusinessDate;
}

/** A request a person is the beneficiary of that is not over, as the IT Admin sees it beside the record of their departure (`US-03-04` AC-24). */
export interface OpenRequestOfBeneficiary {
  requestId: string;
  type: 'GRANT' | 'SERVICE_ACCOUNT' | 'RENEWAL' | 'GROUP_GRANT';
  state: string;
  /** The plan asked for; null for software that is not in the catalog yet. */
  plan: { planId: string; planName: string; applicationId: string; applicationName: string } | null;
  requester: { employeeId: string; employeeCode: string; fullName: string };
  submittedAt: Date;
  /** The request is for a group of people: the line of this person is the open part of it, and closing that line leaves the request for the others. */
  group: boolean;
  /** The IT Admin may close it now: the person has left (their line only, when the request is for a group). */
  cancellable: boolean;
}

/**
 * Which requests of a person who is gone the system closes (`QĐ-110d`, `QĐ-110o`):
 * - `ALL_OPEN` (MF-2, the day access is blocked): every open request of the person, whatever it asks for and costs;
 * - `PAID_OLD_DEPARTMENT` (MF-3, the day the transfer takes effect): only the paid requests (`GRANT`, `RENEWAL`, a group) sent from the
 *   department the person left.
 */
export type BeneficiaryGoneScope = { kind: 'ALL_OPEN' } | { kind: 'PAID_OLD_DEPARTMENT'; oldDepartmentId: string };

export interface BeneficiaryGoneInput {
  /** The person who left or was moved. */
  employeeId: string;
  scope: BeneficiaryGoneScope;
  now?: Date;
}

/** A request, or the line of the person in a request for a group, that the system dealt with. */
export interface BeneficiaryGoneItem {
  requestId: string;
  /** The line of the person in a request for a group, which is all that ends of it. */
  line: boolean;
}

/**
 * What the system did to the open requests of the person. `cancelled` ended as cancelled (what was held for them went back to the budget,
 * the requester and Finance are told). `needsItCheck` were not touched: the grant is being carried out, so the IT Admin checks the vendor
 * and closes them by hand, and was told in the inbox. Whatever else the person has open is out of the scope and appears nowhere.
 */
export interface BeneficiaryGoneResult {
  cancelled: BeneficiaryGoneItem[];
  needsItCheck: BeneficiaryGoneItem[];
  /** Money released back to the budget from cancelled requests and group lines, summed by currency. */
  released: { currency: string; amountMinor: bigint }[];
  /** Number of QUEUED grant/extend tasks cancelled automatically by SYSTEM (PAID_OLD_DEPARTMENT only). */
  grantsCancelled: number;
}

/** Grant lifecycle stage of an open request or group line in transfer preview (SPEC 1.7 §4.5.1). */
export type RequestGrantStage = 'NOT_APPROVED' | 'WAITING_GRANT' | 'GRANTING' | 'DONE';

/** A request, or the line of the person in a request for a group, that closing would deal with, as the preview tells it. */
export interface BeneficiaryGonePreviewItem extends BeneficiaryGoneItem {
  type: string;
  /** The state of the request; of the line of the person when the request is for a group. */
  state: string;
  /** Grant stage derived from the single rule table (`grantStageOf`). */
  grantStage: RequestGrantStage;
}

/**
 * What `cancelForBeneficiaryGone` would do, read and never written: `wouldCancel` end as cancelled, `needsItCheck` are left to the IT
 * Admin because a grant is being carried out. `heldToRelease` is what the requests that end hold and have not spent, one entry for each
 * commitment (the share of a person in a request for a group is not in it).
 */
export interface BeneficiaryGonePreview {
  wouldCancel: BeneficiaryGonePreviewItem[];
  needsItCheck: BeneficiaryGonePreviewItem[];
  heldToRelease: { requestId: string; currency: string; heldMinor: bigint }[];
  /** Assignment IDs of QUEUED GRANT tasks that cancelling open requests would void (excluded from seat release preview). */
  cancelledAssignmentIds: string[];
}

/**
 * The old rights of a person whose transfer has taken effect (`QĐ-111bg`, MF3-B.3): the money held for each of them by the department they
 * left goes back by the day, from the day the transfer takes effect, once. `rights` are the personal rights the person held then; a kind whose
 * price is not by the month (K3, K4, K5) gives nothing back.
 */
export interface TransferReleaseInput {
  transferId: string;
  /** The day the transfer takes effect: the first day the old department no longer pays for the rights. */
  effectiveOn: BusinessDate;
  rights: readonly { assignmentId: string; provisioningType: ProvisioningKind }[];
  now?: Date;
}

/** Read-only preview input for `previewReleaseForTransfer` (no `transferId` or locks; deducts step (1) releases first). */
export interface TransferReleasePreviewInput {
  effectiveOn: BusinessDate;
  rights: readonly { assignmentId: string; provisioningType: ProvisioningKind }[];
  alreadyReleasedByRequest?: ReadonlyMap<string, bigint>;
}

/** What went back to the budget for the rights of a transfer, by currency in the smallest unit; nothing when it was released before. */
export interface TransferReleaseResult {
  released: { currency: string; amountMinor: bigint }[];
}

/** One submitted request concerning an employee for personal-data export, hiding other people and reviewer remarks. */
export interface PersonalRequest {
  id: string;
  type: 'GRANT' | 'SERVICE_ACCOUNT' | 'RENEWAL' | 'GROUP_GRANT';
  applicationName: string;
  planName: string;
  state: string;
  submittedAt: string;
  myRole: 'REQUESTER' | 'BENEFICIARY';
  businessReason: string | null;
}

/** Brief summary of an open spend-approval step for the spending-approver dashboard. */
export interface SpendApprovalBrief {
  stepId: string;
  requestId: string;
  type: string;
  assignedAt: string | null;
  dueOn: BusinessDate | null;
  overdue: boolean;
  amountMinor: bigint | null;
  currency: string | null;
}
