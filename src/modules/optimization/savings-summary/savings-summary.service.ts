import { Injectable } from '@nestjs/common';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicensingSavingsApi } from '../../licensing/public/licensing-savings.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { GhostSeatRepo } from '../ghost-seat/ghost-seat.repo';
import { SavingsYearOutOfRangeError } from './savings-summary.errors';
import { summarizeSavings, type ApplicationRef, type SavingsSummary } from './savings-summary.policy';

/**
 * Orchestrates the annual savings summary read (`GET /api/v1/savings-summary`, SPEC R1).
 * Reads open recommendations, licensing year figures, and latest usage rates, then delegates aggregation to `summarizeSavings`.
 */
@Injectable()
export class SavingsSummaryService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly ghostSeats: GhostSeatRepo,
    private readonly licensing: LicensingSavingsApi,
    private readonly catalog: CatalogApi,
  ) {}

  async read(query: { year?: number }): Promise<SavingsSummary> {
    const asOf = await this.organizationReads.businessToday();
    const currentYear = Number(asOf.slice(0, 4));
    const year = query.year ?? currentYear;
    if (year < 2020 || year > currentYear) {
      throw new SavingsYearOutOfRangeError(year, currentYear);
    }

    const org = await this.organizationReads.getOrganization();
    const currency = org?.reportingCurrency ?? 'VND';
    if (!org) {
      return summarizeSavings({
        asOf,
        year,
        currency,
        recommendations: [],
        licensing: {
          avoided: [],
          reduced: [],
          cancelled: [],
          unpriced: { avoided: [], realised: [] },
          reclaimedSeats: [],
          cancelledPersonalPlans: [],
        },
        usageRates: [],
        planToApp: new Map(),
        appNames: new Map(),
      });
    }

    const [recommendations, licensing, usageRates] = await Promise.all([
      this.ghostSeats.listUnclosedForSavings(org.id),
      this.licensing.yearFigures(year, asOf),
      this.catalog.getUsageRates(),
    ]);
    const { planToApp, appNames } = await this.resolveNames(recommendations, licensing, usageRates);

    return summarizeSavings({ asOf, year, currency, recommendations, licensing, usageRates, planToApp, appNames });
  }

  private async resolveNames(
    recommendations: readonly { planId: string; applicationId: string }[],
    licensing: Awaited<ReturnType<LicensingSavingsApi['yearFigures']>>,
    usageRates: readonly { planId: string }[],
  ): Promise<{ planToApp: Map<string, ApplicationRef>; appNames: Map<string, string> }> {
    const planIds = new Set<string>([
      ...recommendations.map((rec) => rec.planId),
      ...licensing.avoided.map((row) => row.planId),
      ...licensing.reduced.map((row) => row.planId),
      ...licensing.cancelled.map((row) => row.planId),
      ...licensing.unpriced.avoided.map((row) => row.planId),
      ...licensing.unpriced.realised.map((row) => row.planId),
      ...licensing.reclaimedSeats.map((row) => row.planId),
      ...licensing.cancelledPersonalPlans.map((row) => row.planId),
      ...usageRates.map((rate) => rate.planId),
    ]);
    const summaries = planIds.size > 0 ? await this.catalog.getPlanSummaries([...planIds]) : [];
    const planToApp = new Map<string, ApplicationRef>();
    const appNames = new Map<string, string>();
    for (const summary of summaries) {
      planToApp.set(summary.planId, { applicationId: summary.applicationId, applicationName: summary.applicationName });
      appNames.set(summary.applicationId, summary.applicationName);
    }
    const missingAppIds = [...new Set(recommendations.map((rec) => rec.applicationId))].filter(
      (id) => !appNames.has(id),
    );
    if (missingAppIds.length > 0) {
      for (const app of await this.catalog.getCollectorApplications(missingAppIds)) appNames.set(app.id, app.name);
    }

    return { planToApp, appNames };
  }
}
