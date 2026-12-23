import { businessDateAt } from '../../../core/business-date';
import { dayOffset } from '../demo-dates';
import type { DemoDevice } from '../fixture/demo-fixture.types';

type Tool = NonNullable<DemoDevice['tools']>[number];
export interface CollectorRun {
  dates: string[];
  /** Historical runs build at 08:00; null uses the injected current instant. */
  generatedOn: string | null;
}

export function runsOf(machine: Pick<DemoDevice, 'history'>, today: string): CollectorRun[] {
  const windows = [
    [-30, -24, -23],
    [-23, -17, -16],
    [-16, -10, -9],
    [-9, -3, -2],
    [-2, 0, null],
  ] as const;
  return windows.slice(0, machine.history === 'STALE' ? 2 : 5).map(([from, to, generated]) => ({
    dates: Array.from({ length: to - from + 1 }, (_, index) => dayOffset(today, from + index)),
    generatedOn: generated === null ? null : dayOffset(today, generated),
  }));
}

export function dayValue(
  machine: DemoDevice,
  tool: Tool,
  date: string,
): {
  coverage: 'COVERED' | 'NOT_OBSERVABLE';
  responses: number;
  totalTokens: number;
} {
  if (machine.assetCode === 'SV-LT-009' && tool === 'CODEX')
    return { coverage: 'NOT_OBSERVABLE', responses: 0, totalTokens: 0 };
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const sparse =
    machine.assetCode === 'SV-LT-007' ||
    (tool === 'ANTIGRAVITY_CLI' && ['SV-LT-001', 'SV-LT-008'].includes(machine.assetCode));
  const used = !sparse || weekday === (machine.assetCode === 'SV-LT-007' ? 5 : 2);
  let hash = 0;
  for (const character of `${machine.assetCode}:${tool}:${date}`) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  const responses = used ? (sparse ? (hash % 3) + 1 : (hash % 70) + 10) : 0;
  return { coverage: 'COVERED', responses, totalTokens: responses * 1200 };
}

export function historyUsageBody(
  machine: DemoDevice,
  run: CollectorRun,
  generatedAt: Date,
  timeZone: string,
  acceptFromAt: string,
) {
  const currentDay = businessDateAt(generatedAt, timeZone);
  return {
    generatedAt: generatedAt.toISOString(),
    acceptFromAt,
    days: run.dates.map((date) => ({
      date,
      tools: (machine.tools ?? []).map((tool) => {
        const value = dayValue(machine, tool, date);
        return {
          tool,
          ...value,
          coverage: value.coverage === 'COVERED' && date === currentDay ? 'PARTIAL' : value.coverage,
        };
      }),
    })),
  };
}

const QUOTAS: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  'SV-LT-001:CODEX': [
    ['PRIMARY', 35],
    ['SECONDARY', 20],
  ],
  'SV-LT-001:ANTIGRAVITY_CLI': [
    ['FIVE_HOUR', 10],
    ['DAILY', 5],
    ['WEEKLY', 3],
  ],
  'SV-LT-002:CODEX': [
    ['PRIMARY', 50],
    ['SECONDARY', 30],
  ],
  'SV-LT-002:CLAUDE_CODE': [
    ['SESSION', 40],
    ['WEEKLY_ALL', 25],
  ],
  'SV-LT-006:CODEX': [['PRIMARY', 96]],
  'SV-LT-006:ANTIGRAVITY_CLI': [['WEEKLY', 60]],
  'SV-LT-007:CODEX': [
    ['PRIMARY', 5],
    ['SECONDARY', 2],
  ],
  'SV-LT-008:ANTIGRAVITY_CLI': [['DAILY', 20]],
  'SV-LT-009:ANTIGRAVITY_CLI': [['DAILY', 100]],
};

export function historySnapshotsBody(machine: DemoDevice, observedAt: Date) {
  return {
    snapshots: (machine.tools ?? []).map((tool) => {
      const unobservable = machine.assetCode === 'SV-LT-009' && tool === 'CODEX';
      const windows = unobservable ? [] : QUOTAS[`${machine.assetCode}:${tool}`];
      if (!windows) throw new Error(`No historical quota profile for ${machine.assetCode}:${tool}`);
      return {
        tool,
        observedAt: observedAt.toISOString(),
        auth: { status: unobservable ? 'LOGGED_OUT' : 'LOGGED_IN' },
        quota: {
          status: unobservable ? 'NOT_SUPPORTED' : 'OK',
          windows: windows.map(([code, usedPercent]) => ({ code, usedPercent, resetsAt: null })),
        },
      };
    }),
  };
}
