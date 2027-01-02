import type { BusinessDate } from '../../../core/business-date';
import { kpi3Percent } from '../../catalog/public/kpi3.policy';
import type { PlanUsageRateSnapshot } from '../../catalog/public/catalog.types';
import type { LicensingYearSavings } from '../../licensing/public/licensing-savings.api';
import type { GhostSeatEvidence } from '../ghost-seat/ghost-seat-evidence.json';
import type { GhostSeatGroup, GhostSeatTier } from '../ghost-seat/ghost-seat.types';

export const SAVINGS_BY_APPLICATION_MAX = 200;

export interface PotentialSummary {
  amountMinor: string;
  recommendationCount: number;
  unpricedCount: number;
  earliestOn: BusinessDate | null;
}

export interface AvoidedSummary {
  amountMinor: string;
  grantCount: number;
  unpricedCount: number;
}

export interface RealisedSummary {
  amountMinor: string;
  renewalCount: number;
  cancellationCount: number;
  unpricedCount: number;
}

export interface Kpi3Summary {
  percent: number;
  activeSeats: number;
  purchasedSeats: number;
  assessedOn: BusinessDate;
}

export interface ApplicationSavingsSummary {
  applicationId: string;
  applicationName: string;
  potential: PotentialSummary;
  avoided: AvoidedSummary;
  realised: RealisedSummary;
  reclaimedSeats: number;
  cancelledPersonalPlans: number;
  kpi3: Kpi3Summary | null;
}

export interface SavingsSummary {
  asOf: BusinessDate;
  year: number;
  currency: string;
  potential: PotentialSummary;
  avoided: AvoidedSummary;
  realised: RealisedSummary;
  reclaimedSeats: number;
  cancelledPersonalPlans: number;
  kpi3: Kpi3Summary | null;
  byApplication: ApplicationSavingsSummary[];
}

export interface UnclosedRecommendationFact {
  group: GhostSeatGroup;
  tier: GhostSeatTier | null;
  applicationId: string;
  planId: string;
  evidence: GhostSeatEvidence;
}

export interface ApplicationRef {
  applicationId: string;
  applicationName: string;
}

export interface SummarizeSavingsInput {
  asOf: BusinessDate;
  year: number;
  currency: string;
  recommendations: readonly UnclosedRecommendationFact[];
  licensing: LicensingYearSavings;
  usageRates: readonly PlanUsageRateSnapshot[];
  planToApp: ReadonlyMap<string, ApplicationRef>;
  appNames: ReadonlyMap<string, string>;
}

interface MutableBucket {
  applicationId: string;
  applicationName: string;
  potentialMinor: bigint;
  potentialCount: number;
  potentialUnpriced: number;
  earliestOn: BusinessDate | null;
  avoidedMinor: bigint;
  avoidedCount: number;
  avoidedUnpriced: number;
  realisedMinor: bigint;
  renewalCount: number;
  cancellationCount: number;
  realisedUnpriced: number;
  reclaimedSeats: number;
  cancelledPersonalPlans: number;
  activeSeats: number;
  purchasedSeats: number;
  assessedOn: BusinessDate | null;
}

function emptyBucket(applicationId: string, applicationName: string): MutableBucket {
  return {
    applicationId,
    applicationName,
    potentialMinor: 0n,
    potentialCount: 0,
    potentialUnpriced: 0,
    earliestOn: null,
    avoidedMinor: 0n,
    avoidedCount: 0,
    avoidedUnpriced: 0,
    realisedMinor: 0n,
    renewalCount: 0,
    cancellationCount: 0,
    realisedUnpriced: 0,
    reclaimedSeats: 0,
    cancelledPersonalPlans: 0,
    activeSeats: 0,
    purchasedSeats: 0,
    assessedOn: null,
  };
}

function minDate(a: BusinessDate | null, b: BusinessDate): BusinessDate {
  return a === null || b < a ? b : a;
}

function maxDate(a: BusinessDate | null, b: BusinessDate): BusinessDate {
  return a === null || b > a ? b : a;
}

function toKpi3(activeSeats: number, purchasedSeats: number, assessedOn: BusinessDate | null): Kpi3Summary | null {
  if (assessedOn === null) return null;
  const percent = kpi3Percent(activeSeats, purchasedSeats);
  if (percent === null) return null;

  return { percent, activeSeats, purchasedSeats, assessedOn };
}

function freezeBucket(bucket: MutableBucket): ApplicationSavingsSummary {
  return {
    applicationId: bucket.applicationId,
    applicationName: bucket.applicationName,
    potential: {
      amountMinor: bucket.potentialMinor.toString(),
      recommendationCount: bucket.potentialCount,
      unpricedCount: bucket.potentialUnpriced,
      earliestOn: bucket.earliestOn,
    },
    avoided: {
      amountMinor: bucket.avoidedMinor.toString(),
      grantCount: bucket.avoidedCount,
      unpricedCount: bucket.avoidedUnpriced,
    },
    realised: {
      amountMinor: bucket.realisedMinor.toString(),
      renewalCount: bucket.renewalCount,
      cancellationCount: bucket.cancellationCount,
      unpricedCount: bucket.realisedUnpriced,
    },
    reclaimedSeats: bucket.reclaimedSeats,
    cancelledPersonalPlans: bucket.cancelledPersonalPlans,
    kpi3: toKpi3(bucket.activeSeats, bucket.purchasedSeats, bucket.assessedOn),
  };
}

function isEligiblePotential(rec: UnclosedRecommendationFact): boolean {
  if (rec.group !== 'G3' && rec.group !== 'G4') return false;
  if (rec.tier !== 'REVIEW' && rec.tier !== 'ACTION') return false;

  return rec.evidence.group === 'G3' || rec.evidence.group === 'G4';
}

function recordPotential(
  bucket: MutableBucket,
  minor: bigint,
  realisableOn: BusinessDate | null,
  asOf: BusinessDate,
): void {
  bucket.potentialMinor += minor;
  bucket.potentialCount += 1;
  if (realisableOn !== null && realisableOn >= asOf) {
    bucket.earliestOn = minDate(bucket.earliestOn, realisableOn);
  }
}

function applyPotential(
  recs: readonly UnclosedRecommendationFact[],
  asOf: BusinessDate,
  currency: string,
  total: MutableBucket,
  bucketForApp: (appId: string) => MutableBucket,
): void {
  for (const rec of recs) {
    if (!isEligiblePotential(rec)) continue;
    if (rec.evidence.group !== 'G3' && rec.evidence.group !== 'G4') continue;
    const saving = rec.evidence.potentialSaving;
    if (saving?.realisableAt === 'NEVER') continue;

    const app = bucketForApp(rec.applicationId);
    if (saving === null || saving.amountAtPointMinor === null || saving.currency !== currency) {
      total.potentialUnpriced += 1;
      app.potentialUnpriced += 1;
      continue;
    }
    const minor = BigInt(saving.amountAtPointMinor);
    recordPotential(total, minor, saving.realisableOn, asOf);
    recordPotential(app, minor, saving.realisableOn, asOf);
  }
}

function applyToPair(total: MutableBucket, app: MutableBucket | null, fn: (bucket: MutableBucket) => void): void {
  fn(total);
  if (app) fn(app);
}

function applyAvoided(
  licensing: LicensingYearSavings,
  currency: string,
  total: MutableBucket,
  bucketForPlan: (planId: string) => MutableBucket | null,
): void {
  for (const row of licensing.avoided) {
    const app = bucketForPlan(row.planId);
    applyToPair(total, app, (bucket) => {
      if (row.currency !== currency) {
        bucket.avoidedUnpriced += row.count;
      } else {
        bucket.avoidedMinor += row.amountMinor;
        bucket.avoidedCount += row.count;
      }
    });
  }
  for (const row of licensing.unpriced.avoided) {
    applyToPair(total, bucketForPlan(row.planId), (bucket) => {
      bucket.avoidedUnpriced += row.count;
    });
  }
}

function applyRealised(
  licensing: LicensingYearSavings,
  currency: string,
  total: MutableBucket,
  bucketForPlan: (planId: string) => MutableBucket | null,
): void {
  const applyRows = (rows: LicensingYearSavings['reduced'], kind: 'renewal' | 'cancellation'): void => {
    for (const row of rows) {
      applyToPair(total, bucketForPlan(row.planId), (bucket) => {
        if (row.currency !== currency) {
          bucket.realisedUnpriced += row.count;
        } else {
          bucket.realisedMinor += row.amountMinor;
          if (kind === 'renewal') bucket.renewalCount += row.count;
          else bucket.cancellationCount += row.count;
        }
      });
    }
  };
  applyRows(licensing.reduced, 'renewal');
  applyRows(licensing.cancelled, 'cancellation');
  for (const row of licensing.unpriced.realised) {
    applyToPair(total, bucketForPlan(row.planId), (bucket) => {
      bucket.realisedUnpriced += row.count;
    });
  }
}

function applyLicensing(
  licensing: LicensingYearSavings,
  currency: string,
  total: MutableBucket,
  bucketForPlan: (planId: string) => MutableBucket | null,
): void {
  applyAvoided(licensing, currency, total, bucketForPlan);
  applyRealised(licensing, currency, total, bucketForPlan);
  for (const row of licensing.reclaimedSeats) {
    applyToPair(total, bucketForPlan(row.planId), (bucket) => {
      bucket.reclaimedSeats += row.count;
    });
  }
  for (const row of licensing.cancelledPersonalPlans) {
    applyToPair(total, bucketForPlan(row.planId), (bucket) => {
      bucket.cancelledPersonalPlans += row.count;
    });
  }
}

function applyUsageRates(
  rates: readonly PlanUsageRateSnapshot[],
  total: MutableBucket,
  bucketForPlan: (planId: string) => MutableBucket | null,
): void {
  for (const rate of rates) {
    if (rate.purchasedSeats <= 0) continue;
    total.activeSeats += rate.activeSeats;
    total.purchasedSeats += rate.purchasedSeats;
    total.assessedOn = maxDate(total.assessedOn, rate.assessedOn);
    const app = bucketForPlan(rate.planId);
    if (app) {
      app.activeSeats += rate.activeSeats;
      app.purchasedSeats += rate.purchasedSeats;
      app.assessedOn = maxDate(app.assessedOn, rate.assessedOn);
    }
  }
}

/**
 * Pure aggregation for the annual savings summary (SPEC R1).
 * Never computes or exposes any sum of 2 or 3 savings buckets (potential, avoided, realised) at top level or per application.
 */
export function summarizeSavings(input: SummarizeSavingsInput): SavingsSummary {
  const total = emptyBucket('', '');
  const byApp = new Map<string, MutableBucket>();

  const bucketForApp = (applicationId: string): MutableBucket => {
    let bucket = byApp.get(applicationId);
    if (!bucket) {
      bucket = emptyBucket(applicationId, input.appNames.get(applicationId) ?? applicationId);
      byApp.set(applicationId, bucket);
    }
    return bucket;
  };
  const bucketForPlan = (planId: string): MutableBucket | null => {
    const ref = input.planToApp.get(planId);
    if (!ref) return null;
    let bucket = byApp.get(ref.applicationId);
    if (!bucket) {
      bucket = emptyBucket(ref.applicationId, ref.applicationName);
      byApp.set(ref.applicationId, bucket);
    }
    return bucket;
  };

  applyPotential(input.recommendations, input.asOf, input.currency, total, bucketForApp);
  applyLicensing(input.licensing, input.currency, total, bucketForPlan);
  applyUsageRates(input.usageRates, total, bucketForPlan);

  const summary = freezeBucket(total);
  const byApplication = [...byApp.values()]
    .map(freezeBucket)
    .sort(
      (a, b) => a.applicationName.localeCompare(b.applicationName) || a.applicationId.localeCompare(b.applicationId),
    )
    .slice(0, SAVINGS_BY_APPLICATION_MAX);

  return {
    asOf: input.asOf,
    year: input.year,
    currency: input.currency,
    potential: summary.potential,
    avoided: summary.avoided,
    realised: summary.realised,
    reclaimedSeats: summary.reclaimedSeats,
    cancelledPersonalPlans: summary.cancelledPersonalPlans,
    kpi3: summary.kpi3,
    byApplication,
  };
}
