import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import { timingsOf, type SegmentKind, type TimingFacts } from './request-timing.policy';

export interface StepWaitEvent {
  readonly action: string;
  readonly occurredAt: Date;
  readonly waitingReason: string | null;
  readonly requesterBecameHead: boolean;
}

export interface HeadWaitInterval {
  readonly from: Date;
  readonly to: Date | null;
}

export interface HeadWaitResult {
  readonly intervals: HeadWaitInterval[];
  readonly requesterBecameHead: boolean;
}

export interface SummaryRequestSample {
  readonly id: string;
  readonly type: string;
  readonly facts: TimingFacts;
  readonly needSteps: readonly { readonly id: string; readonly createdAt: Date; readonly decidedAt: Date | null }[];
}

export interface SegmentSummary {
  readonly count: number;
  readonly medianSeconds: number | null;
}

export interface TimingSummaryResult {
  readonly window: { readonly from: BusinessDate; readonly to: BusinessDate };
  readonly counted: number;
  readonly medianTotalSeconds: number | null;
  readonly medianApprovalSeconds: number | null;
  readonly medianGrantSeconds: number | null;
  readonly segments: {
    readonly NEED: SegmentSummary;
    readonly IT_ASSESSMENT: SegmentSummary;
    readonly QUEUE_WAIT: SegmentSummary;
    readonly SPEND_DECISION: SegmentSummary;
    readonly GRANT: SegmentSummary;
  };
  readonly excludedHeadWaitSeconds: number;
  readonly unclosedWaits: number;
  readonly requesterBecameHeadSteps: number;
  readonly renewals: {
    readonly count: number;
    readonly medianApprovalSeconds: number | null;
  };
}

const STEP_WAITING_ACTION = 'ACCESS_REQUEST.STEP_WAITING';
const STEP_ASSIGNED_FROM_WAIT_ACTION = 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT';
const STEP_NOT_REQUIRED_ACTION = 'ACCESS_REQUEST.STEP_NOT_REQUIRED';

export function medianOfSeconds(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function headWaitIntervalsOf(
  step: { readonly createdAt: Date; readonly decidedAt: Date | null },
  events: readonly StepWaitEvent[],
): HeadWaitResult {
  const intervals: HeadWaitInterval[] = [];
  let openFrom: Date | null = null;
  let sawPrior = false;
  let requesterBecameHead = false;

  for (const event of events) {
    if (event.action === STEP_NOT_REQUIRED_ACTION) {
      if (event.requesterBecameHead && event.occurredAt.getTime() > step.createdAt.getTime()) {
        requesterBecameHead = true;
      }
      openFrom = null;
      sawPrior = true;
    } else if (event.action === STEP_WAITING_ACTION) {
      if (event.waitingReason === 'NO_DEPARTMENT_HEAD' && openFrom === null) openFrom = event.occurredAt;
      sawPrior = true;
    } else if (event.action === STEP_ASSIGNED_FROM_WAIT_ACTION) {
      if (!sawPrior) {
        intervals.push({ from: step.createdAt, to: event.occurredAt });
      } else if (openFrom !== null) {
        intervals.push({ from: openFrom, to: event.occurredAt });
        openFrom = null;
      }
      sawPrior = true;
    }
  }

  if (openFrom !== null) {
    intervals.push({ from: openFrom, to: step.decidedAt });
  }

  return { intervals, requesterBecameHead };
}

export function waitingSecondsOf(intervals: readonly HeadWaitInterval[]): number {
  const closed = intervals
    .filter((interval): interval is { from: Date; to: Date } => interval.to !== null && interval.to > interval.from)
    .sort((a, b) => a.from.getTime() - b.from.getTime());
  let totalMs = 0;
  let currentStart = 0;
  let currentEnd = -1;
  for (const { from, to } of closed) {
    const start = from.getTime();
    const end = to.getTime();
    if (start <= currentEnd) {
      if (end > currentEnd) currentEnd = end;
    } else {
      if (currentEnd >= currentStart) totalMs += currentEnd - currentStart;
      currentStart = start;
      currentEnd = end;
    }
  }
  if (currentEnd >= currentStart) totalMs += currentEnd - currentStart;
  return Math.round(totalMs / 1000);
}

function emptySegments(): Record<SegmentKind, number[]> {
  return { NEED: [], IT_ASSESSMENT: [], QUEUE_WAIT: [], SPEND_DECISION: [], GRANT: [] };
}

function summarizeSegment(values: readonly number[]): SegmentSummary {
  return { count: values.length, medianSeconds: medianOfSeconds(values) };
}

function isInBusinessWindow(instant: Date | null, from: BusinessDate, to: BusinessDate, timeZone: string): boolean {
  if (instant === null) return false;
  const date = businessDateAt(instant, timeZone);
  return date >= from && date <= to;
}

interface SummaryAccumulators {
  readonly totals: number[];
  readonly approvals: number[];
  readonly grants: number[];
  readonly renewalApprovals: number[];
  readonly segments: Record<SegmentKind, number[]>;
  counted: number;
  excludedHeadWaitSeconds: number;
  unclosedWaits: number;
  requesterBecameHeadSteps: number;
}

function accumulateNeedWaits(
  req: SummaryRequestSample,
  eventsByStepId: ReadonlyMap<string, readonly StepWaitEvent[]>,
  acc: SummaryAccumulators,
): number {
  const allIntervals: HeadWaitInterval[] = [];
  for (const step of req.needSteps) {
    const events = eventsByStepId.get(step.id) ?? [];
    const wait = headWaitIntervalsOf(step, events);
    allIntervals.push(...wait.intervals);
    acc.unclosedWaits += wait.intervals.filter((interval) => interval.to === null).length;
    if (wait.requesterBecameHead) acc.requesterBecameHeadSteps += 1;
  }
  const requestExcluded = waitingSecondsOf(allIntervals);
  acc.excludedHeadWaitSeconds += requestExcluded;
  return requestExcluded;
}

function recordGrantSample(
  req: SummaryRequestSample,
  input: {
    readonly from: BusinessDate;
    readonly to: BusinessDate;
    readonly timeZone: string;
    readonly eventsByStepId: ReadonlyMap<string, readonly StepWaitEvent[]>;
  },
  acc: SummaryAccumulators,
): void {
  if (!isInBusinessWindow(req.facts.grantCompletedAt, input.from, input.to, input.timeZone)) return;
  const computed = timingsOf(req.facts);
  acc.counted += 1;
  const requestExcluded = accumulateNeedWaits(req, input.eventsByStepId, acc);
  if (computed.approvalSeconds !== null) acc.approvals.push(Math.max(0, computed.approvalSeconds - requestExcluded));
  if (computed.grantSeconds !== null) acc.grants.push(computed.grantSeconds);
  if (computed.totalSeconds !== null) acc.totals.push(Math.max(0, computed.totalSeconds - requestExcluded));
  for (const seg of computed.segments) {
    if (seg.seconds !== null) acc.segments[seg.kind].push(seg.seconds);
  }
}

export function summaryOf(input: {
  readonly from: BusinessDate;
  readonly to: BusinessDate;
  readonly timeZone: string;
  readonly requests: readonly SummaryRequestSample[];
  readonly eventsByStepId: ReadonlyMap<string, readonly StepWaitEvent[]>;
}): TimingSummaryResult {
  const acc: SummaryAccumulators = {
    totals: [],
    approvals: [],
    grants: [],
    renewalApprovals: [],
    segments: emptySegments(),
    counted: 0,
    excludedHeadWaitSeconds: 0,
    unclosedWaits: 0,
    requesterBecameHeadSteps: 0,
  };

  for (const req of input.requests) {
    if (req.type === 'SERVICE_ACCOUNT' || req.facts.requestState === 'DRAFT') continue;
    if (req.type === 'RENEWAL') {
      if (req.facts.requestState !== 'COMPLETED') continue;
      const computed = timingsOf(req.facts);
      if (
        computed.approvalSeconds !== null &&
        isInBusinessWindow(computed.approvedAt, input.from, input.to, input.timeZone)
      ) {
        acc.renewalApprovals.push(computed.approvalSeconds);
      }
      continue;
    }
    if (req.type === 'GRANT' || req.type === 'GROUP_GRANT') {
      recordGrantSample(req, input, acc);
    }
  }

  return {
    window: { from: input.from, to: input.to },
    counted: acc.counted,
    medianTotalSeconds: medianOfSeconds(acc.totals),
    medianApprovalSeconds: medianOfSeconds(acc.approvals),
    medianGrantSeconds: medianOfSeconds(acc.grants),
    segments: {
      NEED: summarizeSegment(acc.segments.NEED),
      IT_ASSESSMENT: summarizeSegment(acc.segments.IT_ASSESSMENT),
      QUEUE_WAIT: summarizeSegment(acc.segments.QUEUE_WAIT),
      SPEND_DECISION: summarizeSegment(acc.segments.SPEND_DECISION),
      GRANT: summarizeSegment(acc.segments.GRANT),
    },
    excludedHeadWaitSeconds: acc.excludedHeadWaitSeconds,
    unclosedWaits: acc.unclosedWaits,
    requesterBecameHeadSteps: acc.requesterBecameHeadSteps,
    renewals: {
      count: acc.renewalApprovals.length,
      medianApprovalSeconds: medianOfSeconds(acc.renewalApprovals),
    },
  };
}
