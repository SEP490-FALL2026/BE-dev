import type { BusinessDate } from '../../../../core/business-date';
import { vendorFreshnessOf } from '../../../usage/public/evidence-freshness.policy';
import type { EvidenceSource, EvidenceWindow } from '../../../usage/public/usage-evidence.types';

export function sourcesForWorkspace(
  sources: readonly EvidenceSource[],
  seat: { workspaceId: string | null },
  servingWorkspaceIds: readonly string[],
  asOf: BusinessDate,
): EvidenceSource[] {
  return sources.map((source) => {
    if (source.kind === 'COLLECTOR') return source;
    const windows = source.windows.filter((window) => {
      if (window.workspaceId !== null) return window.workspaceId === seat.workspaceId;
      if (servingWorkspaceIds.length === 0) return true;
      return servingWorkspaceIds.length === 1 && servingWorkspaceIds[0] === seat.workspaceId;
    });
    return vendorWithWindows(source, windows, asOf);
  });
}

export function vendorWithWindows(
  source: EvidenceSource,
  windows: EvidenceWindow[],
  asOf: BusinessDate,
): EvidenceSource {
  return {
    ...source,
    ...vendorFreshnessOf(windows, asOf),
    windows,
    canConcludeAbsence: windows.length > 0 && source.canConcludeAbsence,
  };
}
