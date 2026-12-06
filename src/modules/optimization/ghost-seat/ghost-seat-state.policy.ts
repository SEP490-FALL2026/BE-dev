import type { GhostSeatEvidence } from './ghost-seat-evidence.json';
import type { GhostSeatCloseReason, GhostSeatGroup, GhostSeatState, GhostSeatTier } from './ghost-seat.types';

/**
 * How a recommendation moves (the states of `FR-4.12`): it is made `OPEN`; a reclaim decided on it (by the IT Admin for `G2`, by the
 * head for `G3`/`G4`) makes it `RECLAIM_DECIDED`, and a reclaim closed as failed puts it back; a transfer of the holder of a `G3`/`G4` makes it
 * `PAUSED`; a head's queue is `AWAITING_DECISION` (or `WAITING_FOR_HEAD` while the department has no head); anything closes with a reason and a closed one never moves again.
 */
const MOVES: Readonly<Record<GhostSeatState, readonly GhostSeatState[]>> = {
  OPEN: ['PAUSED', 'AWAITING_DECISION', 'WAITING_FOR_HEAD', 'RECLAIM_DECIDED', 'CLOSED'],
  AWAITING_DECISION: ['PAUSED', 'WAITING_FOR_HEAD', 'RECLAIM_DECIDED', 'CLOSED'],
  WAITING_FOR_HEAD: ['PAUSED', 'AWAITING_DECISION', 'RETURNED_TO_HEAD', 'CLOSED'],
  RETURNED_TO_HEAD: ['PAUSED', 'WAITING_FOR_HEAD', 'RECLAIM_DECIDED', 'CLOSED'],
  PAUSED: ['OPEN', 'AWAITING_DECISION', 'WAITING_FOR_HEAD', 'RETURNED_TO_HEAD', 'RECLAIM_DECIDED', 'CLOSED'],
  RECLAIM_DECIDED: ['OPEN', 'RETURNED_TO_HEAD', 'WAITING_FOR_HEAD', 'CLOSED'],
  CLOSED: [],
};

/**
 * The states in which no head has decided yet (`FR-4.12`): the rules of `G3`/`G4` that deny a recommendation (activity after it,
 * a right about to end) read these; the states that wait for a head or were returned to one are among them.
 */
export const UNDECIDED_STATES: readonly GhostSeatState[] = [
  'OPEN',
  'AWAITING_DECISION',
  'WAITING_FOR_HEAD',
  'RETURNED_TO_HEAD',
  'PAUSED',
];

/** The undecided states a transfer of the holder pauses (a paused one is already paused). */
export const PAUSABLE_STATES: readonly GhostSeatState[] = UNDECIDED_STATES.filter((state) => state !== 'PAUSED');

/** The states in which a head may decide (`US-10-06` AC-8): the queue of the head and a reclaim the IT Admin returned. */
export const DECIDABLE_STATES: readonly GhostSeatState[] = ['AWAITING_DECISION', 'RETURNED_TO_HEAD'];

/** The states that sit in the department's queue and count on its dashboard (`US-12-15` dòng 20). */
export const QUEUE_STATES = DECIDABLE_STATES;

export function canMove(from: GhostSeatState, to: GhostSeatState): boolean {
  return MOVES[from].includes(to);
}

/** The IT Admin may open the reclaim of a `G2` that is `OPEN` and nothing else (a `G1` has no seat; a decided one is already under way). */
export function isReclaimable(row: { group: GhostSeatGroup; state: GhostSeatState }): boolean {
  return row.group === 'G2' && row.state === 'OPEN';
}

/**
 * Why a recommendation closes when its seat ends: `ACCEPTED` when the task that ended it carries the reason of this recommendation
 * (the IT Admin acted on it), `SEAT_ENDED` when something else did (another source, the seat expiring).
 */
export function closeReasonOfEndedSeat(taskReferencesRecommendation: boolean): GhostSeatCloseReason {
  return taskReferencesRecommendation ? 'ACCEPTED' : 'SEAT_ENDED';
}

/** What a recommendation about a seat does when its seat or its revocation task moved. */
export type Settlement = { kind: 'KEEP' } | { kind: 'CLOSE'; reason: GhostSeatCloseReason } | { kind: 'REOPEN' };

export interface SettlementInput {
  group: GhostSeatGroup;
  state: GhostSeatState;
  /** Whether the seat chain still has an assignment that holds a seat today (a K1 seat whose access runs on still does). */
  seatStillOpen: boolean;
  /** The revocation task the recommendation holds, when it holds one: where it stands and whether it carries this recommendation's reason. */
  task: { status: string; referencesRecommendation: boolean } | null;
}

/**
 * What the listener of a revocation and the daily run do with a recommendation about a seat (`US-07-05` AC-12, AC-15; `DA6-02`,
 * `DA6-27`): a seat that no longer holds a seat closes it (`ACCEPTED` when the task that ended it carries its reason, else
 * `SEAT_ENDED`); a `G2` whose reclaim was closed as failed goes back to open; everything else waits (a claim of the task, a K1
 * access that runs on, a recommendation a head paused). The task counts as completed only when its status says so.
 */
export function settlementOf(input: SettlementInput): Settlement {
  if (input.state === 'CLOSED' || input.state === 'PAUSED') return { kind: 'KEEP' };
  if (!input.seatStillOpen) {
    const accepted = input.task?.status === 'COMPLETED' && input.task.referencesRecommendation;

    return { kind: 'CLOSE', reason: closeReasonOfEndedSeat(accepted) };
  }
  const failed = input.task?.status === 'CLOSED_FAILED' || input.task?.status === 'CANCELLED';

  return failed && input.group === 'G2' && input.state === 'RECLAIM_DECIDED' ? { kind: 'REOPEN' } : { kind: 'KEEP' };
}

/**
 * Close reasons left out of both the numerator and the denominator of KPI-5: a recommendation left to expire, and one that a later recommendation for the same seat
 * replaced (whatever it was: a pause, or one still open that the reclaim took over). The seat is counted once, in the recommendation that replaced it, never twice.
 */
export const KPI5_EXCLUDED_REASONS: readonly GhostSeatCloseReason[] = ['LEFT_TO_EXPIRE', 'SUPERSEDED'];

/**
 * `KPI-5` (`DA6-39`, `QĐ-116ba`): the share of recommendations that did not hold (the head kept the seat, an exemption was granted, or the usage of the person showed
 * it was in use), among those the IT Admin was asked to look at. The tier
 * _watch_ is only an observation of the IT Admin (`FR-4.12`), so it is not in the denominator; a `G1` has no tier and counts.
 * Recommendations closed as left to expire or superseded are also excluded from KPI-5.
 */
export function countsInKpi5(row: {
  group: GhostSeatGroup;
  tier: GhostSeatTier | null;
  closeReason?: GhostSeatCloseReason | null;
}): boolean {
  if (row.closeReason != null && KPI5_EXCLUDED_REASONS.includes(row.closeReason)) return false;

  return row.group === 'G1' || row.group === 'G2' || row.tier === 'REVIEW' || row.tier === 'ACTION';
}

/** The reasons that count in the numerator of `KPI-5`: the recommendation was refused or negated, so it did not hold (`QĐ-116ba`). */
export const KPI5_NUMERATOR_REASONS: readonly GhostSeatCloseReason[] = ['KEPT', 'EXEMPTED', 'NEGATED'];

export interface Kpi5Row {
  group: GhostSeatGroup;
  tier: GhostSeatTier | null;
  state: GhostSeatState;
  closeReason: GhostSeatCloseReason | null;
}

export interface Kpi5Slice {
  denominator: number;
  numerator: number;
  /** In percent with one decimal; null when nothing was recommended (no figure is made up). */
  ratePercent: number | null;
}

const slice = (rows: readonly Kpi5Row[]): Kpi5Slice => {
  const numerator = rows.filter(
    (row) => row.closeReason !== null && KPI5_NUMERATOR_REASONS.includes(row.closeReason),
  ).length;

  return {
    denominator: rows.length,
    numerator,
    ratePercent: rows.length === 0 ? null : Math.round((numerator / rows.length) * 1000) / 10,
  };
};

/** The figure of `KPI-5` over the recommendations made in a period, and for each group (the confidence label of `G1`/`G2` is internal data). */
export function kpi5Of(rows: readonly Kpi5Row[]): Kpi5Slice & { byGroup: Record<string, Kpi5Slice> } {
  const counted = rows.filter(countsInKpi5);
  const groups = [...new Set(counted.map((row) => row.group))].sort();

  return {
    ...slice(counted),
    byGroup: Object.fromEntries(groups.map((group) => [group, slice(counted.filter((row) => row.group === group))])),
  };
}

/**
 * What a head reads of the evidence of a recommendation (`SoD-2`, `FR-4.12`, BRD 7.5): the state, the last day of activity, the days and the
 * thresholds they were judged against, the confidence level, the end of a right and what was decided before, and of each source only its name,
 * its kind and the days it covers. How the person was tied, how old each source was, what it reads as activity and why the confidence is what it
 * is stay with the IT Admin. The evidence of a `G1` or a `G2` is the IT Admin's and is never a head's.
 */
export function headEvidenceOf(evidence: GhostSeatEvidence): Record<string, unknown> {
  if (evidence.group !== 'G3' && evidence.group !== 'G4') return { group: evidence.group };

  return {
    group: evidence.group,
    activityStatus: evidence.activityStatus,
    lastActiveDate: evidence.lastActiveDate,
    inactiveDays: evidence.inactiveDays,
    coverageDays: evidence.coverageDays,
    thresholds: evidence.thresholds,
    confidence: { level: evidence.confidence.level },
    timeBound: evidence.timeBound,
    potentialSaving: evidence.potentialSaving,
    previousDecision: evidence.previousDecision ?? null,
    sources: evidence.sources.map((source) => ({
      name: source.name,
      kind: source.kind,
      coverageFrom: source.coverageFrom,
      coverageTo: source.coverageTo,
    })),
  };
}
