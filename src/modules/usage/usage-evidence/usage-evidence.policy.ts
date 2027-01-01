import type { BusinessDate } from '../../../core/business-date';
import type { EvidenceMatchMethod, EvidenceSourceKind, RowMeaning } from '../public/usage-evidence.types';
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
