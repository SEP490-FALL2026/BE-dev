import type { BusinessDate } from '../../../core/business-date';
import type { EvidenceSourceKind, EvidenceWindow } from './usage-evidence.types';

export const STALE_AFTER_DAYS: Readonly<Record<EvidenceSourceKind, number>> = { VENDOR: 7, COLLECTOR: 14 };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function ageDaysOf(coverageTo: BusinessDate, asOf: BusinessDate): number {
  return Math.round((Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${coverageTo}T00:00:00Z`)) / MS_PER_DAY);
}

export function isStale(kind: EvidenceSourceKind, ageDays: number): boolean {
  return ageDays > STALE_AFTER_DAYS[kind];
}

export function vendorFreshnessOf(windows: readonly EvidenceWindow[], asOf: BusinessDate) {
  if (windows.length === 0) return { coverage: null, ageDays: null, stale: true };
  const coverage = windows.reduce(
    (bounds, window) => ({
      from: window.from < bounds.from ? window.from : bounds.from,
      to: window.to > bounds.to ? window.to : bounds.to,
    }),
    { from: windows[0].from, to: windows[0].to },
  );
  const ageDays = ageDaysOf(coverage.to, asOf);
  return { coverage, ageDays, stale: isStale('VENDOR', ageDays) };
}
