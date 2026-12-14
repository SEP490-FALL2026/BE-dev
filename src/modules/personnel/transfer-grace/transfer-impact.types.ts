import type { BusinessDate } from '../../../core/business-date';
import type {
  CommitmentToRelease,
  OpenRequestImpact,
  RightToRevoke,
} from '../departure-deadline/departure-impact.types';
import type {
  TransferGrantStage,
  TransferGrantSummary,
  TransferMoneyBack,
} from '../transfer-money/transfer-money.policy';

export interface TransferOpenRequestImpact extends OpenRequestImpact {
  grantStage: TransferGrantStage;
}

/**
 * What a transfer does to a person, read and never written (`P23`, `MIN-7`, `QĐ-110n`, `QĐ-110o`, `QĐ-110p`). The record of the transfer
 * (`P6`) and the preview before it share it, as the departure does (`DepartureImpact`); the shape is the same so the screen reads both
 * alike, with the day the grace ends in place of the day the revocations are due.
 *
 * `responsibilities` is what an IT Admin who is moved answers for in the catalog (subscriptions and applications, `R-8`). `vendorAdminRoles` lists the plans they administer at the vendor (`QĐ-110k`). Not yet counted: the
 * commitment that the seats of the old department give back the day the
 * transfer takes effect (MF3-B.3 adds it to `commitmentToRelease`).
 */
export interface TransferImpact {
  /**
   * The personal rights of the old department the system takes back when the grace ends (`QĐ-110p`): the ones the picture of the day the transfer takes effect
   * would name that are still in force and of a kind a revocation can take away, which `rightsToTakeBack` of the sweeper judges (`isOldRightOf`), so this list is the set the
   * sweeper then opens a revocation for. One granted again meanwhile (R-49) is only known later and is not in it.
   */
  rightsToRevoke: RightToRevoke[];
  /** The paid requests sent from the old department that the system closes the day the transfer takes effect (`QĐ-110o`). */
  openRequestsToCancel: TransferOpenRequestImpact[];
  /** The requests with a grant being carried out: not closed, the IT Admin in charge is told to check the vendor and close them. */
  provisioningInFlight: TransferOpenRequestImpact[];
  /** Deprecated: equal to `moneyBack.cancelledRequests`. */
  commitmentToRelease: CommitmentToRelease[];
  /** Three-line money returned to the old department budget: cancelled requests, unused right months, and total. */
  moneyBack: TransferMoneyBack;
  /** Summary counters of open requests by grantStage, willCancel, and itCheck (SPEC 1.7 §4.5.2). */
  grantSummary: TransferGrantSummary;
  responsibilities: { subscriptions: number; applications: number };
  vendorAdminRoles: string[];
  headSuccessorRequired: boolean;
  /** The last day the person keeps the rights of the old department. */
  graceEndsOn: BusinessDate;
  /** The day the person is told once more that the rights are about to be taken back. */
  graceReminderOn: BusinessDate;
}

/** What the impact of a transfer is read from: the facts the caller already judged. */
export interface TransferImpactInput {
  employeeId: string;
  /** The department the person leaves: the requests sent from it are the ones the system closes. */
  fromDepartmentId: string;
  today: BusinessDate;
  /** The day the transfer takes effect, which is day 1 of the grace. */
  effectiveOn: BusinessDate;
  /** The person heads the department they leave (the caller judged it, so a preview needs no write path). */
  headSuccessorRequired: boolean;
}
