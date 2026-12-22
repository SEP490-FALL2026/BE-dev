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
    const nextPeriodId = periods.get(line.subscriptionId)?.renewedById;
    const next = nextPeriodId ? periods.get(nextPeriodId) : undefined;
    const start = next?.startDate ?? null;
    const close = line.closedOn === null ? null : addDays(line.closedOn, 1);
    if (nextPeriodId && start !== null && start > from && (close === null || close >= start)) {
      const nextLine = lines.get(`${nextPeriodId}:${line.planId}`);
      if (nextLine && servesEmergencySeat(nextLine, initial.workspaceId, start)) {
        segments.push({ line, from, untilExclusive: start, reason: 'MOVED_TO_NEXT_PERIOD' });
        line = nextLine;
        from = start;
        continue;
      }
      segments.push({ line, from, untilExclusive: start, reason: 'NO_NEXT_LINE' });
      return segments;
    }
    segments.push({ line, from, untilExclusive: close, reason: close === null ? null : 'LINE_CLOSED' });
    return segments;
  }
}

export function selectedEmergencySeat<T extends { validFrom: BusinessDate; validUntil: BusinessDate | null }>(
  intervals: readonly T[],
  today: BusinessDate,
): T | undefined {
  return intervals.find((interval) => interval.validFrom <= today) ?? intervals[0];
}
