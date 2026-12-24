import { addDays, type BusinessDate } from '../../../../core/business-date';
import type { EmergencySeatEndReason } from '../../../../generated/prisma/enums';
import {
  isLineServingOn,
  type ServingLineInput,
  type ServingPeriodInput,
} from '../../line-serving/line-serving.policy';

export interface EmergencyLine extends ServingLineInput {
  id: string;
  subscriptionId: string;
  planId: string;
  workspaceId: string;
  provisioningType: string;
  period: ServingPeriodInput & { kind: string };
}

export interface EmergencyPeriod extends ServingPeriodInput {
  renewedById: string | null;
}

export interface EmergencySegment {
  line: EmergencyLine;
  from: BusinessDate;
  untilExclusive: BusinessDate | null;
  reason: EmergencySeatEndReason | null;
}

export function servesEmergencySeat(line: EmergencyLine, workspaceId: string, day: BusinessDate): boolean {
  return (
    line.workspaceId === workspaceId &&
    line.provisioningType === 'K2' &&
    line.period.kind === 'TERM' &&
    line.period.status === 'ACTIVE' &&
    isLineServingOn(line, day, line.period)
  );
}

function successorOf(
  periodId: string,
  periods: ReadonlyMap<string, EmergencyPeriod>,
  from: BusinessDate,
  close: BusinessDate | null,
) {
  const id = periods.get(periodId)?.renewedById;
  const start = id ? periods.get(id)?.startDate : null;
  if (!id || !start || start <= from || (close !== null && close < start)) return null;
  return { id, start };
}

export function splitEmergencySeat(
  initial: EmergencyLine,
  today: BusinessDate,
  periods: ReadonlyMap<string, EmergencyPeriod>,
  lines: ReadonlyMap<string, EmergencyLine>,
): EmergencySegment[] {
  const segments: EmergencySegment[] = [];
  let line = initial;
  let from = today;
  for (;;) {
    const close = line.closedOn === null ? null : addDays(line.closedOn, 1);
    const next = successorOf(line.subscriptionId, periods, from, close);
    if (!next) {
      segments.push({ line, from, untilExclusive: close, reason: close === null ? null : 'LINE_CLOSED' });
      return segments;
    }
    const nextLine = lines.get(`${next.id}:${line.planId}`);
    if (!nextLine || !servesEmergencySeat(nextLine, initial.workspaceId, next.start)) {
      segments.push({ line, from, untilExclusive: next.start, reason: 'NO_NEXT_LINE' });
      return segments;
    }
    segments.push({ line, from, untilExclusive: next.start, reason: 'MOVED_TO_NEXT_PERIOD' });
    line = nextLine;
    from = next.start;
  }
}

export function selectedEmergencySeat<T extends { validFrom: BusinessDate; validUntil: BusinessDate | null }>(
  intervals: readonly T[],
  today: BusinessDate,
): T | undefined {
  return intervals.find((interval) => interval.validFrom <= today) ?? intervals[0];
}
