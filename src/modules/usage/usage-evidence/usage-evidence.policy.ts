import { addDays, type BusinessDate } from '../../../core/business-date';
import type {
  EvidenceMatchMethod,
  EvidenceSourceKind,
  EvidenceWindow,
  RowMeaning,
} from '../public/usage-evidence.types';
import {
  canConcludeAbsence as vendorCanConcludeAbsence,
  detectableGroups,
} from '../vendor-source/vendor-source.policy';
import type { EvidenceDirection } from '../vendor-source/vendor-source.types';

/**
 * Whether the absence of activity in a source may be read as not used (`DA6-14`, `FR-4.14a`): never for a collector; for a vendor only if it
 * tells the negative as well as the positive and can tell the days (the last activity or the detail of events).
 */
export function canConcludeAbsence(
  kind: EvidenceSourceKind,
  vendor: { direction: EvidenceDirection; capLastActivity: boolean; capEventDetail: boolean; rowMeaning?: RowMeaning },
): boolean {
  return (
    kind === 'VENDOR' &&
    vendorCanConcludeAbsence(
      vendor.direction,
      { lastActivity: vendor.capLastActivity, eventDetail: vendor.capEventDetail },
      vendor.rowMeaning,
    )
  );
}

/** The groups a vendor can detect (`FR-4.4`): members only gives `G1` and `G2`; the last activity or the detail of events gives up to `G4`. */
export function detectableGroupsOf(vendor: {
  capMemberList: boolean;
  capLastActivity: boolean;
  capEventDetail: boolean;
  direction?: EvidenceDirection;
  rowMeaning?: RowMeaning;
}): Array<'G1' | 'G2' | 'G3' | 'G4'> {
  return detectableGroups(
    { memberList: vendor.capMemberList, lastActivity: vendor.capLastActivity, eventDetail: vendor.capEventDetail },
    vendor.direction,
    vendor.rowMeaning,
  );
}

/** How weak a way of tying an identifier is: a rule of aliases is weaker than an exact email or an account, and anything is weaker than a tie made by hand. */
const WEAKNESS: Readonly<Record<EvidenceMatchMethod, number>> = {
  ALIAS_RULE: 0,
  EXACT_EMAIL: 1,
  ACCOUNT_IDENTIFIER: 1,
  MANUAL: 2,
};

/** The weakest of these ways; null when there are none. */
export function weakestMethod(methods: readonly EvidenceMatchMethod[]): EvidenceMatchMethod | null {
  return methods.reduce<EvidenceMatchMethod | null>(
    (weakest, method) => (weakest === null || WEAKNESS[method] < WEAKNESS[weakest] ? method : weakest),
    null,
  );
}

/** The days of a list, each once, oldest first. */
export function distinctSorted(dates: readonly BusinessDate[]): BusinessDate[] {
  return [...new Set(dates)].sort();
}

interface RawVendorWindow {
  from: BusinessDate;
  to: BusinessDate;
  workspaceId: string | null;
}

function latestCoveredBeforeCutoff(
  group: readonly RawVendorWindow[],
  cutoff: BusinessDate,
  dayBeforeCutoff: BusinessDate,
): BusinessDate | null {
  let latest: BusinessDate | null = null;
  for (const w of group) {
    if (w.from >= cutoff) continue;
    const beforeTo = w.to < cutoff ? w.to : dayBeforeCutoff;
    if (latest === null || beforeTo > latest) latest = beforeTo;
  }

  return latest;
}

function latestWindowOf(group: readonly RawVendorWindow[]): RawVendorWindow {
  return group.reduce((best, w) => (w.to > best.to || (w.to === best.to && w.from > best.from) ? w : best));
}

/**
 * Clips vendor coverage windows at the 6-month retention cutoff per `(source, workspace)` pair while keeping
 * the latest original window whenever a pair has no post-cutoff window (so stale notices still fire) and
 * attaching `coveredBeforeCutoffTo` so G3/G4 distinguishes purged old activity from never-used seats.
 */
export function clipVendorWindows(windows: readonly RawVendorWindow[], cutoff: BusinessDate): EvidenceWindow[] {
  const dayBeforeCutoff = addDays(cutoff, -1);
  const byWorkspace = new Map<string, RawVendorWindow[]>();
  for (const w of windows) {
    const key = w.workspaceId ?? '';
    const list = byWorkspace.get(key);
    if (list) list.push(w);
    else byWorkspace.set(key, [w]);
  }
  const out: EvidenceWindow[] = [];
  for (const group of byWorkspace.values()) {
    const coveredBeforeCutoffTo = latestCoveredBeforeCutoff(group, cutoff, dayBeforeCutoff);
    const kept = group
      .filter((w) => w.to >= cutoff)
      .map((w): EvidenceWindow => ({
        from: w.from < cutoff ? cutoff : w.from,
        to: w.to,
        workspaceId: w.workspaceId,
        coveredBeforeCutoffTo,
      }));
    if (kept.length > 0) out.push(...kept);
    else out.push({ ...latestWindowOf(group), coveredBeforeCutoffTo });
  }

  return out.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}
