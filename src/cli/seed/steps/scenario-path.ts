import type { DemoRequestStep, DemoRequestTarget } from '../fixture/demo-fixture.types';

export type ScenarioAction =
  | 'NEED_APPROVE'
  | 'NEED_REJECT'
  | 'NEED_RETURN'
  | 'WITHDRAW'
  | 'SUBMIT_BATCH'
  | 'CONFIRM_RESERVE'
  | 'APPROVE_SPEND'
  | 'REJECT_SPEND'
  | 'RETURN_SPEND'
  | 'RESUBMIT'
  | 'CLAIM_TASK'
  | 'CANCEL_FOR_DEPARTURE'
  | 'ASSESSMENT_REJECT'
  | 'ASSESSMENT_RETURN'
  | 'GRANT'
  | 'FAIL_TASK_OPEN'
  | 'FAIL_TASK_CLOSE'
  | 'COMPLETE_TASK';

/**
 * What the seed reads of a request to place it on the path of its scenario. `stage` is `request.spend.stage` (not submitted, waiting for the
 * reserve confirmation, blocked, refused, ...); for a request that is `EXECUTING` it is the status of the task of its grant (`QUEUED`,
 * `IN_PROGRESS`, `FAILED`), which the request itself does not carry (Review 1, C-3).
 */
export interface ScenarioPosition {
  state: string;
  stage: string | null;
  /** The requester has sent the request again after a return, with a note (`latestReply`). */
  replied?: boolean;
}

export interface ScenarioGoal {
  target: DemoRequestTarget;
  confirmReserve?: boolean;
  rejectAt?: DemoRequestStep;
  returnAt?: DemoRequestStep;
  task?: 'IN_PROGRESS';
}

/**
 * Whether the request is where its scenario wants it. The two budget stops are read from the spend step, not from the state: a request
 * that waits for the head's confirmation of the reserve, or was blocked by the check, still waits in the queue of the head. A refusal of
 * the spending approver is a `REJECTED` request at the stage `REFUSED`, and a refusal of the need is one that is not.
 */
export function reachedTarget(position: ScenarioPosition, goal: ScenarioGoal): boolean {
  const read = READINGS[goal.target]?.(position, goal);

  return read ?? position.state === goal.target;
}

type Reading = (position: ScenarioPosition, goal: ScenarioGoal) => boolean | undefined;

/** The targets that are read from more than the state, or from another state; a target not listed is its state. */
const READINGS: Partial<Record<DemoRequestTarget, Reading>> = {
  PENDING_AFTER_REPLY: (position) => position.state === 'PENDING' && position.replied === true,
  EXECUTING: (position, goal) =>
    goal.task ? position.state === 'EXECUTING' && position.stage === goal.task : undefined,
  RESERVE_UNCONFIRMED: (position) => position.stage === 'RESERVE_CONFIRMATION',
  BLOCKED: (position) => position.stage === 'BLOCKED' || position.stage === 'RETURNED_TO_REQUESTER',
  WITHDRAWN_AFTER_RETURN: (position) => position.state === 'WITHDRAWN',
  PENDING_OR_CANCELLED: (position) => position.state === 'PENDING' || position.state === 'CANCELLED',
  REJECTED: (position, goal) =>
    position.state === 'REJECTED' && (position.stage === 'REFUSED') === (goal.rejectAt === 'SPEND'),
};

/**
 * The point of the path a goal lies at. Two goals with the same target can lie at different points (a request refused or sent back by the
 * head, by IT or by the spending approver), so the sets below are of these names and not of targets.
 */
type Point =
  DemoRequestTarget | 'REJECTED_AT_SPEND' | 'RETURNED_AT_NEED' | 'RETURNED_AT_ASSESSMENT' | 'RETURNED_AT_SPEND';

function pointOf(goal: ScenarioGoal): Point {
  if (goal.target === 'REJECTED' && goal.rejectAt === 'SPEND') return 'REJECTED_AT_SPEND';
  if (goal.target !== 'AWAITING_REQUESTER_REVISION') return goal.target;
  if (goal.returnAt === 'ASSESSMENT') return 'RETURNED_AT_ASSESSMENT';

  return goal.returnAt === 'SPEND' ? 'RETURNED_AT_SPEND' : 'RETURNED_AT_NEED';
}

/** The targets where the grant task has been opened: the request was approved to be granted. */
const GRANTED: readonly Point[] = ['EXECUTING', 'FAILED'];

const PAST_NEED: ReadonlySet<Point> = new Set<Point>([
  'AWAITING_SPEND_SUBMISSION',
  'AWAITING_SPEND_DECISION',
  'AWAITING_EXECUTION',
  'AWAITING_IT_ASSESSMENT',
  'RESERVE_UNCONFIRMED',
  'BLOCKED',
  'COMPLETED',
  'REJECTED_AT_SPEND',
  'RETURNED_AT_ASSESSMENT',
  'RETURNED_AT_SPEND',
  'IT_REJECTED',
  ...GRANTED,
]);
const PAST_BATCH: ReadonlySet<Point> = new Set<Point>([
  'AWAITING_SPEND_DECISION',
  'AWAITING_EXECUTION',
  'RESERVE_UNCONFIRMED',
  'BLOCKED',
  'COMPLETED',
  'REJECTED_AT_SPEND',
  'RETURNED_AT_SPEND',
  ...GRANTED,
]);
const PAST_SPEND: ReadonlySet<Point> = new Set<Point>(['AWAITING_EXECUTION', 'COMPLETED', ...GRANTED]);
/** Targets that lie past the head's confirmation of the reserve: the request has gone to the spending approver. */
const PAST_CONFIRMATION: ReadonlySet<Point> = new Set<Point>([
  'AWAITING_SPEND_DECISION',
  'AWAITING_EXECUTION',
  'COMPLETED',
  'REJECTED_AT_SPEND',
  'RETURNED_AT_SPEND',
  ...GRANTED,
]);

type Step = (goal: ScenarioGoal, stage: string | null, replied: boolean) => ScenarioAction | null;

const fromPending: Step = (goal, _stage, replied) => {
  const point = pointOf(goal);
  if (point === 'PENDING_AFTER_REPLY') return replied ? null : 'NEED_RETURN';
  if (point === 'REJECTED') return 'NEED_REJECT';
  if (point === 'RETURNED_AT_NEED') return 'NEED_RETURN';
  if (point === 'WITHDRAWN') return 'WITHDRAW';
  if (point === 'CANCELLED') return 'CANCEL_FOR_DEPARTURE';
  // QĐ-113d: the head sends it back first (nothing is decided yet), and the requester withdraws it from there.
  if (point === 'WITHDRAWN_AFTER_RETURN') return 'NEED_RETURN';

  return PAST_NEED.has(point) ? 'NEED_APPROVE' : null;
};

const fromAssessment: Step = (goal) => {
  const point = pointOf(goal);
  if (point === 'IT_REJECTED') return 'ASSESSMENT_REJECT';

  return point === 'RETURNED_AT_ASSESSMENT' ? 'ASSESSMENT_RETURN' : null;
};

const fromSubmission: Step = (goal, stage) => {
  const point = pointOf(goal);
  if (stage === 'RESERVE_CONFIRMATION') {
    return goal.confirmReserve && PAST_CONFIRMATION.has(point) ? 'CONFIRM_RESERVE' : null;
  }
  if (stage === 'BLOCKED') return null;

  return PAST_BATCH.has(point) ? 'SUBMIT_BATCH' : null;
};

const fromSpendDecision: Step = (goal) => {
  const point = pointOf(goal);
  if (point === 'REJECTED_AT_SPEND') return 'REJECT_SPEND';
  if (point === 'RETURNED_AT_SPEND') return 'RETURN_SPEND';

  return PAST_SPEND.has(point) ? 'APPROVE_SPEND' : null;
};

const fromExecution: Step = (goal) =>
  goal.target !== 'AWAITING_EXECUTION' && PAST_SPEND.has(pointOf(goal)) ? 'GRANT' : null;

/** The request was sent back to its requester: a scenario of withdrawal after the return ends it with the withdrawal (`QĐ-113d`). */
const fromRevision: Step = (goal) => {
  if (goal.target === 'PENDING_AFTER_REPLY') return 'RESUBMIT';

  return goal.target === 'WITHDRAWN_AFTER_RETURN' ? 'WITHDRAW' : null;
};

/** The grant task is open: complete it, or fail it and close it as failed (`SBF-17`); the requester no longer withdraws a request being granted. */
const fromExecuting: Step = (goal, taskStatus) => {
  if (goal.target === 'EXECUTING' && goal.task === 'IN_PROGRESS')
    return taskStatus === 'IN_PROGRESS' ? null : 'CLAIM_TASK';
  if (goal.target === 'COMPLETED') return 'COMPLETE_TASK';
  if (goal.target === 'FAILED') return taskStatus === 'FAILED' ? 'FAIL_TASK_CLOSE' : 'FAIL_TASK_OPEN';

  return null;
};

/** What each state leads to; a state not listed leads nowhere the scenarios go. */
const FROM_STATE: Readonly<Record<string, Step>> = {
  PENDING: fromPending,
  AWAITING_IT_ASSESSMENT: fromAssessment,
  AWAITING_SPEND_SUBMISSION: fromSubmission,
  AWAITING_SPEND_DECISION: fromSpendDecision,
  AWAITING_EXECUTION: fromExecution,
  AWAITING_REQUESTER_REVISION: fromRevision,
  EXECUTING: fromExecuting,
};

/**
 * The one next action that brings a request from where it is towards the target of its scenario, or null when no action of the
 * scenario leads there (the request went another way: a refusal, a stop, a different route of the budget check). Pure: the caller
 * reads the position, asks, acts, reads again.
 */
export function nextScenarioAction(position: ScenarioPosition, goal: ScenarioGoal): ScenarioAction | null {
  if (reachedTarget(position, goal)) return null;

  return FROM_STATE[position.state]?.(goal, position.stage, position.replied === true) ?? null;
}
