import { ghostSeatEvidenceJson } from '../ghost-seat/ghost-seat-evidence.json';
import { thresholdsOf } from './usage-assessment.policy';
import { snapshotOf } from './usage-evidence-snapshot.policy';

describe('the evidence of a G3/G4 (TC-3, FR-4.14, QĐ-101i)', () => {
  const source = {
    kind: 'VENDOR' as const,
    rowMeaning: 'LAST_ACTIVITY' as const,
    sourceId: '2f8c2b6c-7a64-4a35-9d0b-0f3f6f2f6a10',
    name: 'Figma',
    coverage: { from: '2026-06-01', to: '2026-09-01' },
    windows: [{ from: '2026-06-01', to: '2026-09-01', workspaceId: null }],
    ageDays: 1,
    stale: false,
    strictness: 'STRICT' as const,
    activityDefinition: 'open a file',
    canConcludeAbsence: true,
    detectableGroups: ['G3', 'G4'] as Array<'G3' | 'G4'>,
    // The rows carry days only; the snapshot must never copy them.
    employees: [
      {
        employeeId: 'x',
        activeDates: ['2026-06-01'],
        otherAccountDates: [],
        appeared: true,
        lastAuthOnlyDate: null,
        weakestMethod: null,
        mappingChangedOn: null,
      },
    ],
  };

  it('is complete, passes the codec, and carries no volume, session, token or event row', () => {
    const evidence = snapshotOf({
      group: 'G4',
      employeeId: '2f8c2b6c-7a64-4a35-9d0b-0f3f6f2f6a11',
      planId: '8d9b1f6e-4a52-4c8e-8f43-6c0d7b9d4f20',
      sources: [
        source,
        {
          ...source,
          kind: 'COLLECTOR',
          rowMeaning: null,
          sourceId: null,
          name: 'collector',
          strictness: null,
          activityDefinition: null,
        },
      ],
      matchMethod: 'EXACT_EMAIL',
      assessment: {
        status: 'INACTIVE',
        lastActiveDate: '2026-06-28',
        inactiveDays: 65,
        coverageDays: 91,
        tier: 'REVIEW',
      },
      thresholds: thresholdsOf(null, null),
      confidence: { level: 'MEDIUM', reasons: ['x'] },
      otherAccountDays: 0,
      expectedEndDate: null,
      potentialSaving: null,
      previousDecision: null,
    });

    expect(ghostSeatEvidenceJson.decode(ghostSeatEvidenceJson.encode(evidence))).toEqual(evidence);
    expect(evidence.labels).toEqual(['P-05']);
    expect(JSON.stringify(evidence)).not.toMatch(/tokens|sessions|events|volume|responses|employees|activeDates/);
  });

  it('VD-18(a): adds OTHER_ACCOUNT label when otherAccountDays > 0 without adding any key to the evidence JSON', () => {
    const evidence = snapshotOf({
      group: 'G3',
      employeeId: '2f8c2b6c-7a64-4a35-9d0b-0f3f6f2f6a11',
      planId: '8d9b1f6e-4a52-4c8e-8f43-6c0d7b9d4f20',
      sources: [source],
      matchMethod: null,
      assessment: {
        status: 'NEVER_ACTIVE',
        lastActiveDate: null,
        inactiveDays: null,
        coverageDays: 91,
        tier: 'ACTION',
      },
      thresholds: thresholdsOf(null, null),
      confidence: { level: 'HIGH', reasons: [] },
      otherAccountDays: 5,
      expectedEndDate: null,
      potentialSaving: null,
      previousDecision: null,
    });

    expect(evidence.labels).toEqual(['OTHER_ACCOUNT']);
    expect('otherAccountDays' in evidence).toBe(false);
    expect(ghostSeatEvidenceJson.decode(ghostSeatEvidenceJson.encode(evidence))).toEqual(evidence);
  });
});
