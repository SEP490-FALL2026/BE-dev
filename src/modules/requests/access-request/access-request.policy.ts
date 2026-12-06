import { addDays, type BusinessDate } from '../../../core/business-date';
import {
  addWorkingDays,
  instantAtWallClock,
  workingDaysBetween,
  type NonWorkingDates,
} from '../../../core/working-days';
import {
  K1_ANNUAL_COMMITMENT_MONTHS,
  k1PaidThroughOn,
  k1RemainingBillingStart,
  termRuleOf,
  type TermKind,
  type TermRefusal,
} from '../../../core/term-limit';
import type { RequestRouting } from './routing.policy';
/**
 * The branch and the chain of step kinds of a request, and the SLA of its steps, fixed when it is sent (`US-05-02`
 * AC-3, AC-9). Paid or licensed software that is already in the catalog always has a spend step, whatever the seats left
 * on its subscription (`QĐ-82m` C); internal software with no fee never has one (`QĐ-50a`).
 */

/** The kinds of application the catalog holds (`QĐ-49a`). */
export type ApplicationKind = 'SAAS' | 'LICENSED' | 'INTERNAL';

/** The lists the types come from, so the codec of the `policy` column (`access-request.json.ts`) reads the same values. */
export const ACCESS_REQUEST_BRANCHES = ['INTERNAL_FREE', 'PAID_IN_CATALOG', 'NEW_SOFTWARE'] as const;
export type AccessRequestBranchCode = (typeof ACCESS_REQUEST_BRANCHES)[number];

export const CHAIN_STEPS = ['NEED', 'IT_ASSESSMENT', 'SPEND_APPROVAL', 'IT_EXECUTION'] as const;
/**
 * The state a request is read as. The migration that retired the review of Finance put every request that waited for it back in the queue
 * of its head, and a CHECK refuses the two states from then on, so a row has them only in a database that was not migrated; it is read as
 * waiting in that queue rather than as a state nothing handles. Generic over the states the database holds, so the two retired ones leave the
 * type of what is read (`QĐ-97c`).
 */
export function currentStateOf<S extends string>(
  state: S,
): Exclude<S, 'AWAITING_FINANCE_REVIEW' | 'AWAITING_BUDGET'> | 'AWAITING_SPEND_SUBMISSION' {
  return (state === 'AWAITING_FINANCE_REVIEW' || state === 'AWAITING_BUDGET' ? 'AWAITING_SPEND_SUBMISSION' : state) as
    Exclude<S, 'AWAITING_FINANCE_REVIEW' | 'AWAITING_BUDGET'> | 'AWAITING_SPEND_SUBMISSION';
}

/**
 * The reason a request or a batch item is read as when a stored one says a price is missing. An older release also wrote `RATE_MISSING` (no
 * rate for the day to turn the price into dong); nothing is converted any more and nothing writes it (`QĐ-111an`, R-4), so a row that has
 * it is read as the missing price it comes to: the price is not in dong. Generic over the reasons the database holds, so the retired one
 * leaves the type of what is read.
 */
export function currentMissingReasonOf<R extends string>(reason: R): Exclude<R, 'RATE_MISSING'> | 'PRICE_MISSING' {
  return (reason === 'RATE_MISSING' ? 'PRICE_MISSING' : reason) as Exclude<R, 'RATE_MISSING'> | 'PRICE_MISSING';
}

/** A link of the chain of a request. `IT_EXECUTION` is the task of the IT Admin, not an approval step. */
export type ChainStep = (typeof CHAIN_STEPS)[number];

/** The version of the rules of this policy; a request keeps the version it was sent under. */
export const CURRENT_POLICY_VERSION = 2;

export interface RequestPolicy {
  version: number;
  branch: AccessRequestBranchCode;
  chain: ChainStep[];
  /** Working days a step may wait, as the parameter was at the time of sending. */
  slaWorkingDays: number;
}

/** The policy of a request for a plan of an application of this kind, with the SLA in force now. A fresh value each time. */
export function policyFor(kind: ApplicationKind, slaWorkingDays: number, routing?: RequestRouting): RequestPolicy {
  return kind === 'INTERNAL'
    ? {
        version: CURRENT_POLICY_VERSION,
        branch: 'INTERNAL_FREE',
        chain: routing?.mode === 'ONE_STEP' ? ['IT_EXECUTION'] : ['NEED', 'IT_EXECUTION'],
        slaWorkingDays,
      }
    : {
        version: CURRENT_POLICY_VERSION,
        branch: 'PAID_IN_CATALOG',
        chain:
          routing?.mode === 'ONE_STEP'
            ? ['SPEND_APPROVAL', 'IT_EXECUTION']
            : ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
        slaWorkingDays,
      };
}

/**
 * The policy of a proposal of software that is not in the catalog (`US-05-02` AC-8): the need, the assessment of the IT
 * Admin, the spend decision, then the grant. It has a spend step always: the only way out of it that skips the spend is
 * the rejection of the assessment or the registration of internal software, which end or change the request.
 */
export function proposalPolicy(slaWorkingDays: number, routing?: RequestRouting): RequestPolicy {
  return {
    version: CURRENT_POLICY_VERSION,
    branch: 'NEW_SOFTWARE',
    chain:
      routing?.mode === 'ONE_STEP'
        ? ['IT_ASSESSMENT', 'SPEND_APPROVAL', 'IT_EXECUTION']
        : ['NEED', 'IT_ASSESSMENT', 'SPEND_APPROVAL', 'IT_EXECUTION'],
    slaWorkingDays,
  };
}

/**
 * Whether a person who holds these roles may send a request. The Super Admin files and decides no business record (`QĐ-87a`, `SoD-1`): whatever else they hold, they send none, on any route that sends one, and every service that sends judges it itself.
 */
export const mayRequest = (roles: readonly string[]): boolean => !roles.includes('SUPER_ADMIN');

/** Whether the chain has an IT assessment: a proposal of software that is not in the catalog (`QĐ-113d`: the IT Admin decides first). */
export const hasAssessmentStep = (policy: Pick<RequestPolicy, 'chain'>): boolean =>
  policy.chain.includes('IT_ASSESSMENT');

/** Whether the chain has a spend step: only then can one person hold both the need step and the spend step. */
export const hasSpendStep = (policy: Pick<RequestPolicy, 'chain'>): boolean => policy.chain.includes('SPEND_APPROVAL');

/**
 * The Cost Center a request that costs money is charged to. The table gives every such request one: only a free internal request of
 * a department that has none carries none (`QĐ-87g(2)`), and it has no spend step, no budget check and no commitment to charge.
 */
export function chargedCostCenterId(request: { id: string; costCenterId: string | null }): string {
  if (request.costCenterId === null) throw new Error(`The request ${request.id} is charged to no Cost Center.`);

  return request.costCenterId;
}

/** Who is asking and which roles they hold now. */
export interface ViewingActor {
  employeeId: string;
  roles: readonly string[];
}

/**
 * Who may see a request: the person who sent it, the people it is for, the person who holds its need step and an IT Admin
 * (`BM-01`: requester, people who decide, IT Admin). A Super Admin files and decides no business record (`SoD-1`), and
 * nobody else sees a request they have no part in.
 */
export function canViewRequest(actor: ViewingActor, request: ViewFacts): boolean {
  return (
    actor.employeeId === request.requesterEmployeeId ||
    request.beneficiaryEmployeeIds.includes(actor.employeeId) ||
    actor.employeeId === request.needStepAssigneeEmployeeId ||
    (request.needStepAssigneeEmployeeIds ?? []).includes(actor.employeeId) ||
    actor.roles.includes('IT_ADMIN')
  );
}

/**
 * What else decides who reads a request, beyond the people who have a part in it: the department it was sent from, the department
 * the caller heads today, and how far it went on its way to the money. Loaded once for one read.
 */
export interface ReadFacts extends ViewFacts {
  isGroup: boolean;
  departmentId: string;
  /** The department the caller heads today; null when they head none. */
  actorHeadsDepartmentId: string | null;
  /** A spend step was opened on the request, whatever became of it since. */
  spendStepOpened: boolean;
  /** The spend was approved, so a commitment was made for the request (released since or not). */
  spendApproved: boolean;
}

/** Whether the caller reads the request, and, when they read it only as one person of a request for a group, whose line. */
export type ReadAccess = { read: false } | { read: true; onlyLineOf: string | null };

/**
 * Who reads a request and its history: the sender, whoever holds or held a need step, an IT Admin, the head today of the department
 * it was sent from, a spending approver once a spend step was opened on it, Finance once its spend was approved. A person it is for
 * reads it too, but of a request for a group only their own line. There is no branch for the Super Admin, who files and decides no
 * business record (`SoD-1`): they read none. Reading gives no right to act; every action keeps its own policy.
 */
export function canReadRequest(actor: ViewingActor, facts: ReadFacts): ReadAccess {
  if (decidesOrSent(actor, facts) || oversees(actor, facts)) return { read: true, onlyLineOf: null };
  if (facts.beneficiaryEmployeeIds.includes(actor.employeeId)) {
    return { read: true, onlyLineOf: facts.isGroup ? actor.employeeId : null };
  }

  return { read: false };
}

/** The sender and whoever holds or held a need step of the request. */
const decidesOrSent = (actor: ViewingActor, facts: ReadFacts): boolean =>
  actor.employeeId === facts.requesterEmployeeId ||
  actor.employeeId === facts.needStepAssigneeEmployeeId ||
  (facts.needStepAssigneeEmployeeIds ?? []).includes(actor.employeeId);

/** The roles that oversee requests, each as far as it reaches: the IT Admin, the head today, the spending approver, Finance. */
function oversees(actor: ViewingActor, facts: ReadFacts): boolean {
  const { roles } = actor;

  return (
    roles.includes('IT_ADMIN') ||
    (facts.actorHeadsDepartmentId !== null && facts.actorHeadsDepartmentId === facts.departmentId) ||
    (roles.includes('SPENDING_APPROVER') && facts.spendStepOpened) ||
    (roles.includes('FINANCE') && facts.spendApproved)
  );
}

/** What decides who may see a request. */
export interface ViewFacts {
  requesterEmployeeId: string;
  beneficiaryEmployeeIds: readonly string[];
  needStepAssigneeEmployeeId: string | null;
  /** Every need step of a request for a group, which has more than one holder; absent for any other request. */
  needStepAssigneeEmployeeIds?: readonly (string | null)[];
}

/** The facts of a request that decide who sees it, read from the request as the repository returns it. */
export const viewFactsOf = (request: {
  requesterEmployeeId: string;
  beneficiaryEmployeeIds: readonly string[];
  needStep: { assigneeEmployeeId: string | null };
  needSteps: readonly { assigneeEmployeeId: string | null }[];
}): ViewFacts => ({
  requesterEmployeeId: request.requesterEmployeeId,
  beneficiaryEmployeeIds: request.beneficiaryEmployeeIds,
  needStepAssigneeEmployeeId: request.needStep.assigneeEmployeeId,
  needStepAssigneeEmployeeIds: request.needSteps.map((step) => step.assigneeEmployeeId),
});

/** Window for a K1 annual transfer-grace replacement (`QĐ-117c`): keeps the existing plan source and splits billing at the next cycle. */
export interface K1TransferReplacementPeriod {
  keepSource: true;
  paidThroughOn: BusinessDate;
  oldDepartmentCycleEndsOn: BusinessDate;
  chargeFrom: BusinessDate;
  chargeThrough: BusinessDate;
}

/**
 * Computes the remaining charge window when re-requesting a K1 annual right inside transfer grace (`QĐ-117c`):
 * the running rolling month stays with the old department and the new department pays from the next monthly cycle through `paidThroughOn`.
 */
export function k1TransferReplacementPeriod(facts: {
  billingAnchorOn: BusinessDate | null | undefined;
  personalCommitmentMonths: number | null | undefined;
  today: BusinessDate;
}): K1TransferReplacementPeriod | null {
  if (facts.personalCommitmentMonths !== K1_ANNUAL_COMMITMENT_MONTHS || !facts.billingAnchorOn) return null;
  const paidThroughOn = k1PaidThroughOn(facts.billingAnchorOn, facts.today, 12);
  const chargeFrom = k1RemainingBillingStart(facts.billingAnchorOn, facts.today);
  if (chargeFrom > paidThroughOn) return null;

  return {
    keepSource: true,
    paidThroughOn,
    oldDepartmentCycleEndsOn: addDays(chargeFrom, -1),
    chargeFrom,
    chargeThrough: paidThroughOn,
  };
}

/** Whether a plan is a K1 annual commitment plan (`referenceCommitmentMonths === 12`). */
export const isK1AnnualPlan = (plan: {
  provisioningType: TermKind;
  referenceCommitmentMonths?: number | null;
}): boolean => plan.provisioningType === 'K1' && plan.referenceCommitmentMonths === K1_ANNUAL_COMMITMENT_MONTHS;

/** Whether an approval or assessment step is still open (`PENDING` or waiting under control). */
export type RequestStepState =
  'PENDING' | 'WAITING' | 'APPROVED' | 'REJECTED' | 'CLOSED' | 'COMPLETED' | 'NOT_REQUIRED';

export const isOpenStepState = (state: RequestStepState): boolean => state === 'PENDING' || state === 'WAITING';

export type TermRefusalDetails =
  { contractEndDate: BusinessDate | null } | { maxMonths: number; provisioningType?: TermKind };

/** Extra details returned to callers when a requested term is refused. */
export function termDetailsOf(error: {
  reason: TermRefusal;
  contractEndDate: BusinessDate | null;
  kind: TermKind | null;
}): TermRefusalDetails | null {
  if (error.reason === 'TERM_CONTRACT_ENDED' || error.reason === 'K1_ANNUAL_CONTRACT_TOO_SHORT') {
    return { contractEndDate: error.contractEndDate };
  }
  if (error.reason !== 'TERM_MONTHS_OUT_OF_RANGE') return null;
  const { maxMonths } = termRuleOf(error.kind ?? 'K2');

  return { maxMonths, ...(error.kind === null ? {} : { provisioningType: error.kind }) };
}

export const RECORDED_AS = { APPROVE: 'APPROVED', REJECT: 'REJECTED', RETURN: 'RETURNED' } as const;
export type AskedDecision = keyof typeof RECORDED_AS;
export type RecordedDecision = (typeof RECORDED_AS)[AskedDecision];

/** Maps a recorded decision on the latest closed step back to `ALREADY_DECIDED` when it matches `asked`. */
export function replayOutcome(
  recorded: RecordedDecision | null | undefined,
  asked: AskedDecision,
): { outcome: RecordedDecision; reason: 'ALREADY_DECIDED' } | null {
  if (recorded !== RECORDED_AS[asked]) return null;

  return { outcome: recorded, reason: 'ALREADY_DECIDED' };
}

export type TimingStepKind = 'NEED' | 'IT_ASSESSMENT' | 'FINANCE_REVIEW' | 'SPEND_APPROVAL';

export interface TimingStep {
  kind: TimingStepKind;
  state: string;
  createdAt: Date;
  decidedAt: Date | null;
}

export interface ApprovalMomentFacts {
  requestState: string;
  steps: readonly TimingStep[];
}

/** The states a request is in once every approval has been given. */
const APPROVED_STATES: ReadonlySet<string> = new Set([
  'AWAITING_EXECUTION',
  'EXECUTING',
  'COMPLETED',
  'FAILED',
  'AWAITING_IT_CLOSE',
]);

/** The last approval: the latest decision of a step that approved, or of the assessment that was completed. */
export function approvedAtOf(facts: ApprovalMomentFacts): Date | null {
  if (!APPROVED_STATES.has(facts.requestState)) return null;
  const decided = facts.steps
    .filter(
      (step) =>
        step.decidedAt !== null &&
        (step.state === 'APPROVED' || (step.kind === 'IT_ASSESSMENT' && step.state === 'COMPLETED')),
    )
    .map((step) => step.decidedAt as Date);

  return decided.length === 0 ? null : new Date(Math.max(...decided.map((moment) => moment.getTime())));
}

const GRANT_SLA_STATES: ReadonlySet<string> = new Set(['AWAITING_EXECUTION', 'EXECUTING']);
const END_OF_DAY_MS = 23 * 3_600_000 + 59 * 60_000 + 59 * 1000 + 999;

export interface GrantStanding {
  dueOn: BusinessDate;
  late: boolean;
  overdueWorkingDays: number;
}

/** Whether a request is waiting for or undergoing provisioning and eligible for a grant SLA reminder. */
export function isGrantSubject(state: string, type: string): boolean {
  return GRANT_SLA_STATES.has(state) && type !== 'RENEWAL';
}

/**
 * When the grant SLA clock starts: the final approval moment, else when a need step ended `NOT_REQUIRED` after submission,
 * else `submittedAt` for requests born one-step internal-free.
 */
export function grantStartOf(facts: ApprovalMomentFacts & { submittedAt: Date }): Date {
  const approved = approvedAtOf(facts);
  if (approved !== null) return approved;
  const endedNotRequired = facts.steps
    .filter((step) => step.state === 'NOT_REQUIRED' && step.decidedAt !== null)
    .map((step) => step.decidedAt as Date);
  if (endedNotRequired.length > 0) {
    return new Date(Math.max(...endedNotRequired.map((moment) => moment.getTime())));
  }

  return facts.submittedAt;
}

/** The business date the grant is due on, counted in working days after `startDay`. */
export function grantDueOn(
  startDay: BusinessDate,
  slaWorkingDays: number,
  nonWorkingDates: NonWorkingDates,
): BusinessDate {
  return addWorkingDays(startDay, slaWorkingDays, nonWorkingDates);
}

/** Date-based standing of a grant against `today`: `dueOn` itself is on time; strictly after `dueOn` is late. */
export function grantStanding(
  dueOn: BusinessDate,
  today: BusinessDate,
  nonWorkingDates: NonWorkingDates,
): GrantStanding {
  const late = today > dueOn;

  return {
    dueOn,
    late,
    overdueWorkingDays: late ? workingDaysBetween(dueOn, today, nonWorkingDates) : 0,
  };
}

/**
 * End-of-day instant of `dueOn` in the organization's time zone, stored in `step_sla_reminders.due_at` (NOT NULL)
 * because grant SLA is evaluated by business date rather than wall-clock time-of-day.
 */
export function grantDueAt(dueOn: BusinessDate, timeZone: string): Date {
  return instantAtWallClock({ date: dueOn, msOfDay: END_OF_DAY_MS }, timeZone);
}
