import type { LicensingYearSavings } from '../../licensing/public/licensing-savings.api';
import type { GhostSeatEvidence, GhostSeatPotentialSaving } from '../ghost-seat/ghost-seat-evidence.json';
import {
  summarizeSavings,
  type ApplicationRef,
  type SummarizeSavingsInput,
  type UnclosedRecommendationFact,
} from './savings-summary.policy';

const APP_A = '00000000-0000-4000-8000-0000000000a1';
const APP_B = '00000000-0000-4000-8000-0000000000b2';
const PLAN_A = '00000000-0000-4000-8000-0000000001a1';
const PLAN_B = '00000000-0000-4000-8000-0000000001b2';
const EMP_1 = '00000000-0000-4000-8000-000000000901';

const emptyLicensing = (): LicensingYearSavings => ({
  avoided: [],
  reduced: [],
  cancelled: [],
  unpriced: { avoided: [], realised: [] },
  reclaimedSeats: [],
  cancelledPersonalPlans: [],
});

const usageEvidence = (
  group: 'G3' | 'G4',
  planId: string,
  potentialSaving: GhostSeatPotentialSaving | null,
): GhostSeatEvidence => ({
  group,
  employeeId: EMP_1,
  planId,
  sources: [],
  matchMethod: 'EXACT_EMAIL',
  activityStatus: group === 'G3' ? 'NEVER_ACTIVE' : 'INACTIVE',
  lastActiveDate: null,
  inactiveDays: 90,
  coverageDays: 90,
  thresholds: { values: { monitor: 30, review: 60, action: 90 }, origin: 'DEFAULT' },
  confidence: { level: 'HIGH', reasons: [] },
  labels: [],
  timeBound: null,
  potentialSaving,
});

const baseInput = (overrides: Partial<SummarizeSavingsInput> = {}): SummarizeSavingsInput => ({
  asOf: '2026-09-01',
  year: 2026,
  currency: 'VND',
  recommendations: [],
  licensing: emptyLicensing(),
  usageRates: [],
  planToApp: new Map<string, ApplicationRef>([
    [PLAN_A, { applicationId: APP_A, applicationName: 'Canva' }],
    [PLAN_B, { applicationId: APP_B, applicationName: 'Figma' }],
  ]),
  appNames: new Map([
    [APP_A, 'Canva'],
    [APP_B, 'Figma'],
  ]),
  ...overrides,
});

function collectPrimitives(value: unknown): Array<string | number> {
  if (typeof value === 'string' || typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(collectPrimitives);
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectPrimitives);
  return [];
}

describe('summarizeSavings (SPEC R1)', () => {
  it('VD-R1f: aggregates KPI-3 across applications (6/8 + 2/12 = 40%, per-app 75% and 16.7%)', () => {
    const result = summarizeSavings(
      baseInput({
        usageRates: [
          { planId: PLAN_A, activeSeats: 6, purchasedSeats: 8, assessedOn: '2026-08-30' },
          { planId: PLAN_B, activeSeats: 2, purchasedSeats: 12, assessedOn: '2026-08-31' },
        ],
      }),
    );

    expect(result.kpi3).toEqual({ percent: 40, activeSeats: 8, purchasedSeats: 20, assessedOn: '2026-08-31' });
    expect(result.byApplication.find((a) => a.applicationId === APP_A)?.kpi3).toEqual({
      percent: 75,
      activeSeats: 6,
      purchasedSeats: 8,
      assessedOn: '2026-08-30',
    });
    expect(result.byApplication.find((a) => a.applicationId === APP_B)?.kpi3).toEqual({
      percent: 16.7,
      activeSeats: 2,
      purchasedSeats: 12,
      assessedOn: '2026-08-31',
    });
  });

  it('VD-R1j: filters MONITOR, NEVER, G2; counts unpriced ACTION; ignores past earliestOn', () => {
    const recs: UnclosedRecommendationFact[] = [
      {
        group: 'G4',
        tier: 'MONITOR',
        applicationId: APP_A,
        planId: PLAN_A,
        evidence: usageEvidence('G4', PLAN_A, {
          monthlyAmountMinor: '200000',
          amountAtPointMinor: '200000',
          currency: 'VND',
          realisableOn: '2026-09-15',
          realisableAt: 'NEXT_BILLING',
        }),
      },
      {
        group: 'G3',
        tier: 'ACTION',
        applicationId: APP_A,
        planId: PLAN_A,
        evidence: usageEvidence('G3', PLAN_A, {
          monthlyAmountMinor: '300000',
          amountAtPointMinor: '300000',
          currency: 'VND',
          realisableOn: '2026-08-01',
          realisableAt: 'NEXT_BILLING',
        }),
      },
      {
        group: 'G3',
        tier: 'ACTION',
        applicationId: APP_B,
        planId: PLAN_B,
        evidence: usageEvidence('G3', PLAN_B, {
          monthlyAmountMinor: null,
          amountAtPointMinor: null,
          currency: null,
          realisableOn: null,
          realisableAt: 'NEVER',
        }),
      },
      {
        group: 'G4',
        tier: 'ACTION',
        applicationId: APP_B,
        planId: PLAN_B,
        evidence: usageEvidence('G4', PLAN_B, null),
      },
      {
        group: 'G2',
        tier: 'ACTION',
        applicationId: APP_A,
        planId: PLAN_A,
        evidence: {
          group: 'G2',
          employeeId: EMP_1,
          leftOn: '2026-08-01',
          planId: PLAN_A,
          provisioningType: 'K2',
          terminatingAccess: null,
        },
      },
    ];

    const result = summarizeSavings(baseInput({ recommendations: recs }));
    expect(result.potential).toEqual({
      amountMinor: '300000',
      recommendationCount: 1,
      unpricedCount: 1,
      earliestOn: null,
    });
  });

  it('VD-R1k: splits multi-line cancelled subscription across applications with cancellationCount summing to top-level', () => {
    const result = summarizeSavings(
      baseInput({
        licensing: {
          ...emptyLicensing(),
          cancelled: [
            { planId: PLAN_A, amountMinor: 1_000_000n, currency: 'VND', count: 1 },
            { planId: PLAN_B, amountMinor: 1_000_000n, currency: 'VND', count: 1 },
          ],
        },
      }),
    );

    expect(result.realised).toEqual({
      amountMinor: '2000000',
      renewalCount: 0,
      cancellationCount: 2,
      unpricedCount: 0,
    });
    expect(result.byApplication).toHaveLength(2);
    for (const app of result.byApplication) {
      expect(app.realised).toEqual({
        amountMinor: '1000000',
        renewalCount: 0,
        cancellationCount: 1,
        unpricedCount: 0,
      });
    }
  });

  it('routes cross-currency amounts to unpricedCount, includes single-metric apps, and never exposes any 2- or 3-bucket sum', () => {
    const result = summarizeSavings(
      baseInput({
        recommendations: [
          {
            group: 'G4',
            tier: 'REVIEW',
            applicationId: APP_A,
            planId: PLAN_A,
            evidence: usageEvidence('G4', PLAN_A, {
              monthlyAmountMinor: '22500000',
              amountAtPointMinor: '22500000',
              currency: 'VND',
              realisableOn: '2026-10-01',
              realisableAt: 'RENEWAL',
            }),
          },
          {
            group: 'G4',
            tier: 'REVIEW',
            applicationId: APP_A,
            planId: PLAN_A,
            evidence: usageEvidence('G4', PLAN_A, {
              monthlyAmountMinor: '100',
              amountAtPointMinor: '1200',
              currency: 'USD',
              realisableOn: '2026-10-01',
              realisableAt: 'RENEWAL',
            }),
          },
        ],
        licensing: {
          ...emptyLicensing(),
          avoided: [
            { planId: PLAN_A, amountMinor: 4_500_000n, currency: 'VND', count: 2 },
            { planId: PLAN_A, amountMinor: 500n, currency: 'USD', count: 1 },
          ],
          reduced: [
            { planId: PLAN_A, amountMinor: 61_500_000n, currency: 'VND', count: 3 },
            { planId: PLAN_B, amountMinor: 100n, currency: 'USD', count: 1 },
          ],
        },
      }),
    );

    expect(result.potential).toEqual({
      amountMinor: '22500000',
      recommendationCount: 1,
      unpricedCount: 1,
      earliestOn: '2026-10-01',
    });
    expect(result.avoided).toEqual({ amountMinor: '4500000', grantCount: 2, unpricedCount: 1 });
    expect(result.realised).toEqual({
      amountMinor: '61500000',
      renewalCount: 3,
      cancellationCount: 0,
      unpricedCount: 1,
    });
    expect(result.kpi3).toBeNull();
    // Single-metric app B still appears in byApplication.
    expect(result.byApplication.find((a) => a.applicationId === APP_B)?.realised.unpricedCount).toBe(1);

    // No field anywhere (top-level or byApplication) may equal any 2-way or 3-way sum of potential/avoided/realised.
    const forbidden = new Set(['88500000', '84000000', '66000000', '27000000', 88500000, 84000000, 66000000, 27000000]);
    for (const val of collectPrimitives(result)) {
      expect(forbidden.has(val)).toBe(false);
    }
  });

  it('MUT-R1b guards: earliestOn takes min date >= asOf, propagates unpriced/reclaimedSeats per app, sorts ascending, caps at 200, filters 0-denominator KPI-3', () => {
    const result = summarizeSavings(
      baseInput({
        asOf: '2026-09-01',
        recommendations: [
          {
            group: 'G4',
            tier: 'ACTION',
            applicationId: APP_B,
            planId: PLAN_B,
            evidence: usageEvidence('G4', PLAN_B, {
              monthlyAmountMinor: '100000',
              amountAtPointMinor: '100000',
              currency: 'VND',
              realisableOn: '2026-11-15',
              realisableAt: 'RENEWAL',
            }),
          },
          {
            group: 'G4',
            tier: 'ACTION',
            applicationId: APP_B,
            planId: PLAN_B,
            evidence: usageEvidence('G4', PLAN_B, {
              monthlyAmountMinor: '100000',
              amountAtPointMinor: '100000',
              currency: 'VND',
              realisableOn: '2026-09-20',
              realisableAt: 'RENEWAL',
            }),
          },
          {
            group: 'G3',
            tier: 'REVIEW',
            applicationId: APP_A,
            planId: PLAN_A,
            evidence: usageEvidence('G3', PLAN_A, {
              monthlyAmountMinor: '100000',
              amountAtPointMinor: '100000',
              currency: 'VND',
              realisableOn: '2026-09-01',
              realisableAt: 'NEXT_BILLING',
            }),
          },
        ],
        licensing: {
          ...emptyLicensing(),
          unpriced: {
            avoided: [{ planId: PLAN_A, count: 2 }],
            realised: [{ planId: PLAN_B, count: 3 }],
          },
          reclaimedSeats: [
            { planId: PLAN_B, count: 4 },
            { planId: PLAN_A, count: 1 },
          ],
          cancelledPersonalPlans: [{ planId: PLAN_B, count: 2 }],
        },
        usageRates: [
          { planId: PLAN_A, activeSeats: 0, purchasedSeats: 10, assessedOn: '2026-08-30' },
          { planId: PLAN_B, activeSeats: 5, purchasedSeats: 0, assessedOn: '2026-09-01' },
        ],
      }),
    );

    // earliestOn includes today (2026-09-01) and takes min (2026-09-20 over 2026-11-15 for APP_B)
    expect(result.potential.earliestOn).toBe('2026-09-01');
    // Ascending sort by applicationName: Canva before Figma
    expect(result.byApplication.map((a) => a.applicationName)).toEqual(['Canva', 'Figma']);
    const [canva, figma] = result.byApplication;
    expect(canva.potential.earliestOn).toBe('2026-09-01');
    expect(figma.potential.earliestOn).toBe('2026-09-20');

    // unpriced.avoided, unpriced.realised, reclaimedSeats, cancelledPersonalPlans on both top-level and byApplication
    expect(result.avoided.unpricedCount).toBe(2);
    expect(canva.avoided.unpricedCount).toBe(2);
    expect(result.realised.unpricedCount).toBe(3);
    expect(figma.realised.unpricedCount).toBe(3);
    expect(result.reclaimedSeats).toBe(5);
    expect(canva.reclaimedSeats).toBe(1);
    expect(figma.reclaimedSeats).toBe(4);
    expect(result.cancelledPersonalPlans).toBe(2);
    expect(figma.cancelledPersonalPlans).toBe(2);

    // Zero-denominator PLAN_B is skipped; 0/10 on PLAN_A yields 0% (not null) and assessedOn stays 2026-08-30
    expect(result.kpi3).toEqual({ percent: 0, activeSeats: 0, purchasedSeats: 10, assessedOn: '2026-08-30' });
    expect(canva.kpi3).toEqual({ percent: 0, activeSeats: 0, purchasedSeats: 10, assessedOn: '2026-08-30' });
    expect(figma.kpi3).toBeNull();
  });

  it('caps byApplication at 200 (not smaller) while preserving top-level totals', () => {
    const planToApp = new Map<string, ApplicationRef>();
    const appNames = new Map<string, string>();
    const reclaimedSeats: Array<{ planId: string; count: number }> = [];
    for (let i = 1; i <= 205; i += 1) {
      const appId = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
      const planId = `00000000-0000-4000-9000-${String(i).padStart(12, '0')}`;
      const name = `App-${String(i).padStart(3, '0')}`;
      planToApp.set(planId, { applicationId: appId, applicationName: name });
      appNames.set(appId, name);
      reclaimedSeats.push({ planId, count: 1 });
    }
    const result = summarizeSavings(
      baseInput({
        licensing: { ...emptyLicensing(), reclaimedSeats },
        planToApp,
        appNames,
      }),
    );

    expect(result.reclaimedSeats).toBe(205);
    expect(result.byApplication).toHaveLength(200);
    expect(result.byApplication[0].applicationName).toBe('App-001');
    expect(result.byApplication[199].applicationName).toBe('App-200');
  });
});
