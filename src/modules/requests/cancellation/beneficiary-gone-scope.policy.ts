import type { ProvisioningTaskStatus } from '../../licensing/public/licensing.types';
import type { AccessRequestBranchCode } from '../access-request/access-request.policy';
import { ENDED_STATES, type AccessRequestKind, type AccessRequestState } from '../access-request/access-request.types';
import { OPEN_LINE_STATES, type LineState, type SystemCancelCause } from '../access-request/group-request.types';
import type { BeneficiaryGoneScope } from '../public/requests.types';

/**
 * Which requests of a person who is gone the system closes (`BeneficiaryGoneCancellation`, `QĐ-110d`, `QĐ-110o`, M-12):
 * - `ALL_OPEN` (MF-2, the day access is blocked): every open request of the person, whatever it asks for and costs;
 * - `PAID_OLD_DEPARTMENT` (MF-3, the day the transfer takes effect): the paid requests (`GRANT`, `RENEWAL`, a group) sent from the
 *   department the person left, which keeps what it paid for, and a proposal of new software (case B) once the IT Admin has priced it with
 *   a payment (`QĐ-110o`, `QĐ-90b`, `BR-MF3-03`: case B is a request for a new grant, so a priced one is a paid request of the old
 *   department). A request of the new department, a free one and a proposal not priced yet are not touched.
 */
export type GoneScope = BeneficiaryGoneScope;

/** The kinds of request the transfer of a person reaches: the paid ones that ask for a seat or for more time on one. */
const PAID_KINDS: readonly AccessRequestKind[] = ['GRANT', 'RENEWAL', 'GROUP_GRANT'];

/**
 * The states of a proposal of new software (case B) that come after the IT Admin priced it with a payment (`registeredShapeOf`): it keeps
 * the branch `NEW_SOFTWARE` and goes on to the spend step. Before that (with its head, or with the IT Admin) it has no price yet.
 */
const PRICED_PROPOSAL_STATES: readonly AccessRequestState[] = [
  'AWAITING_SPEND_SUBMISSION',
  'AWAITING_SPEND_DECISION',
  'AWAITING_EXECUTION',
  'EXECUTING',
  'AWAITING_IT_CLOSE',
];

function isPaid(request: GoneRequestFacts): boolean {
  if (request.branch === 'PAID_IN_CATALOG') return true;

  return request.branch === 'NEW_SOFTWARE' && PRICED_PROPOSAL_STATES.includes(request.state);
}

/** What is known of the request when it is judged, read under its lock. */
export interface GoneRequestFacts {
  type: AccessRequestKind;
  branch: AccessRequestBranchCode;
  /** The department the request was sent from, which a paid request keeps. */
  departmentId: string;
  state: AccessRequestState;
}

/**
 * What the system does to a request, or to the line of the person in a request for a group:
 * - `CANCEL`: no grant task has begun, so the request (or the line) ends as cancelled and what was held for it goes back to the budget;
 * - `NEEDS_IT_CHECK`: a task of the grant is alive on the request (see `hasLiveTask`), so nothing is cancelled: the vendor may already have
 *   sent the invitation, and a task that stays alive under a cancelled request would be completed with nothing held for it. The IT Admin
 *   checks it and closes the request by hand, which cancels the task with the request;
 * - `SKIP`: outside the scope, or not open (over, a draft, no line of the person).
 *
 * A request withdrawn while its grant had failed (`AWAITING_IT_CLOSE`, a line likewise) is also `NEEDS_IT_CHECK`: its task of the grant waits
 * for the IT Admin to close it as cancelled, which only they can do, and it is not left waiting unseen for a person who is gone.
 */
export type GoneVerdict = 'CANCEL' | 'NEEDS_IT_CHECK' | 'SKIP';

function inScope(scope: GoneScope, request: GoneRequestFacts): boolean {
  if (scope.kind === 'ALL_OPEN') return true;

  return isPaid(request) && PAID_KINDS.includes(request.type) && request.departmentId === scope.oldDepartmentId;
}

/**
 * Whether a task of the grant, or of the extension of a renewal, is alive on the request, from its state under the lock: a grant makes its
 * task in the move to `EXECUTING`, and the approval of a renewal opens the task that extends the right (`EXTEND`, `BR-MF1-08d`) in the
 * transaction that moves it to `AWAITING_EXECUTION`, where it waits for the IT Admin. A renewal never waits there without it: when the task
 * cannot be opened the request fails (`RenewalApplyService`).
 */
function hasLiveTask(request: GoneRequestFacts): boolean {
  return request.state === 'EXECUTING' || (request.type === 'RENEWAL' && request.state === 'AWAITING_EXECUTION');
}

/**
 * The verdict on one request of the person. A request for a group is judged by the line of the person (`line`, null when they have none),
 * since the others carry on; any other request by its own state. For `PAID_OLD_DEPARTMENT`, a live task (`EXECUTING`, group line
 * `EXECUTING`, or `RENEWAL` `AWAITING_EXECUTION`) is cancelled automatically when `liveTaskStatus === 'QUEUED'`, and left to IT
 * otherwise; `ALL_OPEN` ignores `liveTaskStatus`.
 */
export function verdictOf(
  scope: GoneScope,
  request: GoneRequestFacts,
  line: LineState | null,
  liveTaskStatus: ProvisioningTaskStatus | null = null,
): GoneVerdict {
  if (!inScope(scope, request)) return 'SKIP';
  const taskStatus = scope.kind === 'PAID_OLD_DEPARTMENT' ? liveTaskStatus : null;
  if (request.type === 'GROUP_GRANT') return line === null ? 'SKIP' : byLine(line, taskStatus);
  if (request.state === 'DRAFT' || ENDED_STATES.includes(request.state)) return 'SKIP';
  if (request.state === 'AWAITING_IT_CLOSE') return 'NEEDS_IT_CHECK';
  if (hasLiveTask(request)) return taskStatus === 'QUEUED' ? 'CANCEL' : 'NEEDS_IT_CHECK';

  return 'CANCEL';
}

function byLine(line: LineState, liveTaskStatus: ProvisioningTaskStatus | null): GoneVerdict {
  if (line === 'AWAITING_IT_CLOSE') return 'NEEDS_IT_CHECK';
  if (line === 'EXECUTING') return liveTaskStatus === 'QUEUED' ? 'CANCEL' : 'NEEDS_IT_CHECK';

  return (OPEN_LINE_STATES as readonly LineState[]).includes(line) ? 'CANCEL' : 'SKIP';
}

/** Why the request ends: the departure for the person who left, the transfer for the one who was moved. */
export function goneCauseOf(scope: GoneScope): SystemCancelCause {
  return scope.kind === 'ALL_OPEN' ? 'SYSTEM_BENEFICIARY_LEFT' : 'SYSTEM_BENEFICIARY_TRANSFERRED';
}
