import {
  canConcludeAbsence,
  clipVendorWindows,
  detectableGroupsOf,
  distinctSorted,
  weakestMethod,
} from './usage-evidence.policy';
import { STALE_AFTER_DAYS, ageDaysOf, isStale } from '../public/evidence-freshness.policy';

describe('DA6-09: the freshness of a source is a constant of its kind (QĐ-101b)', () => {
  it('a vendor is stale after 7 days and a collector after 14', () => {
    expect(STALE_AFTER_DAYS).toEqual({ VENDOR: 7, COLLECTOR: 14 });
    const asVendor = ageDaysOf('2026-09-01', '2026-09-09');
    expect(asVendor).toBe(8);
    expect(isStale('VENDOR', asVendor)).toBe(true);
    expect(isStale('VENDOR', 7)).toBe(false);
  });

  it('US-10-02 AC-14: a collector last seen on 01/09 is fresh on 12/09 and stale on 16/09', () => {
    expect(isStale('COLLECTOR', ageDaysOf('2026-09-01', '2026-09-12'))).toBe(false);
    expect(isStale('COLLECTOR', ageDaysOf('2026-09-01', '2026-09-14'))).toBe(false);
    expect(isStale('COLLECTOR', ageDaysOf('2026-09-01', '2026-09-16'))).toBe(true);
  });
});

describe('DA6-14: when an absence can be read as not used', () => {
  const full = { direction: 'POSITIVE_AND_NEGATIVE' as const, capLastActivity: true, capEventDetail: false };

  it('a vendor that tells the negative and the days can; the other cases, and any collector, cannot', () => {
    expect(canConcludeAbsence('VENDOR', full)).toBe(true);
    expect(canConcludeAbsence('VENDOR', { ...full, direction: 'POSITIVE_ONLY' })).toBe(false);
    expect(canConcludeAbsence('VENDOR', { ...full, capLastActivity: false })).toBe(false);
    expect(canConcludeAbsence('COLLECTOR', full)).toBe(false);
  });

  it('FR-4.4: a vendor that only lists members detects G1 and G2', () => {
    expect(detectableGroupsOf({ capMemberList: true, capLastActivity: false, capEventDetail: false })).toEqual([
      'G1',
      'G2',
    ]);
    expect(detectableGroupsOf({ capMemberList: true, capLastActivity: true, capEventDetail: false })).toEqual([
      'G1',
      'G2',
      'G3',
      'G4',
    ]);
  });

  it('draws conclusions from leaderboard silence only with a positive-and-negative source', () => {
    const vendor = {
      direction: 'POSITIVE_AND_NEGATIVE' as const,
      capMemberList: false,
      capLastActivity: false,
      capEventDetail: false,
      rowMeaning: 'ACTIVE_IN_WINDOW' as const,
    };
    const positiveOnly = { ...vendor, direction: 'POSITIVE_ONLY' as const };
    expect(canConcludeAbsence('VENDOR', vendor)).toBe(true);
    expect(detectableGroupsOf(vendor)).toEqual(['G1', 'G2', 'G3', 'G4']);
    expect(canConcludeAbsence('VENDOR', positiveOnly)).toBe(false);
    expect(detectableGroupsOf(positiveOnly)).toEqual([]);
  });
});

describe('what is said of a person', () => {
  it('the weakest way an identifier was tied: an alias is weaker than an exact email, and a tie by hand the strongest', () => {
    expect(weakestMethod(['EXACT_EMAIL', 'ALIAS_RULE', 'MANUAL'])).toBe('ALIAS_RULE');
    expect(weakestMethod(['MANUAL', 'EXACT_EMAIL'])).toBe('EXACT_EMAIL');
    expect(weakestMethod(['MANUAL'])).toBe('MANUAL');
    expect(weakestMethod([])).toBeNull();
  });

  it('keeps each day once, oldest first', () => {
    expect(distinctSorted(['2026-08-02', '2026-08-01', '2026-08-02'])).toEqual(['2026-08-01', '2026-08-02']);
  });
});

describe('clipVendorWindows (N1)', () => {
  it('clips windows crossing cutoff, keeps post-cutoff windows, and computes coveredBeforeCutoffTo per workspace', () => {
    const out = clipVendorWindows(
      [
        { from: '2026-01-01', to: '2026-05-01', workspaceId: 'ws-1' },
        { from: '2026-06-01', to: '2026-09-01', workspaceId: 'ws-1' },
        { from: '2026-04-01', to: '2026-09-01', workspaceId: 'ws-2' },
      ],
      '2026-03-02',
    );

    expect(out).toEqual([
      { from: '2026-03-02', to: '2026-05-01', workspaceId: 'ws-1', coveredBeforeCutoffTo: '2026-03-01' },
      { from: '2026-04-01', to: '2026-09-01', workspaceId: 'ws-2', coveredBeforeCutoffTo: null },
      { from: '2026-06-01', to: '2026-09-01', workspaceId: 'ws-1', coveredBeforeCutoffTo: '2026-03-01' },
    ]);
  });

  it('keeps the latest pre-cutoff window per workspace when all windows are before cutoff', () => {
    const out = clipVendorWindows(
      [
        { from: '2025-10-01', to: '2025-11-30', workspaceId: 'ws-old' },
        { from: '2025-12-01', to: '2026-01-31', workspaceId: 'ws-old' },
        { from: '2025-11-01', to: '2026-02-15', workspaceId: null },
      ],
      '2026-03-02',
    );

    expect(out).toEqual([
      { from: '2025-11-01', to: '2026-02-15', workspaceId: null, coveredBeforeCutoffTo: '2026-02-15' },
      { from: '2025-12-01', to: '2026-01-31', workspaceId: 'ws-old', coveredBeforeCutoffTo: '2026-01-31' },
    ]);
  });
});
