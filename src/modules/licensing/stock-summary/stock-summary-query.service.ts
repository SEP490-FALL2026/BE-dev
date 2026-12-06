import { Injectable } from '@nestjs/common';
import { Page, pageOf } from '../../../core/application/pagination';
import { CatalogApi } from '../../catalog/public/catalog.api';
import type { StockPlan } from '../../catalog/public/catalog.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { LicenseKeyRepo } from '../license-key/license-key.repo';
import { SharedPoolCapacityRepo } from '../shared-pool/shared-pool-capacity.repo';
import { stockOfPlan } from './stock-summary.policy';
import type { StockSummaryRow } from './stock-summary.types';

const subscriptionIdsOf = (
  plans: readonly StockPlan[],
  type: StockPlan['provisioningType'],
  /** For a K4 plan: whether its key goes on a machine (counted by licenses) or not (counted by keys). */
  onMachine = false,
): string[] =>
  plans
    .filter(
      (plan) => plan.provisioningType === type && (type !== 'K4' || (plan.keyBinding === 'DEVICE_KEY') === onMachine),
    )
    .flatMap((plan) => plan.subscriptions.map((subscription) => subscription.subscriptionId));

/**
 * What the plans hold, by what they give out (`QĐ-111n`): seats of a K2 plan, keys or licenses of a K4 plan (counted over its lots), one row for
 * each plan and never one for each subscription record; a plan of personal accounts (K1) has no subscription and no row. A page of plans is cut and counted in one snapshot of the catalog; what is held of the whole
 * page is then read with one statement for each kind, so the number of statements does not grow with the number of plans.
 */
@Injectable()
export class StockSummaryQueryService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly seats: SharedPoolCapacityRepo,
    private readonly keys: LicenseKeyRepo,
  ) {}

  /** One page of plans by application then plan; `callerEmployeeId` with `mine` keeps the plans (and the subscriptions) the caller answers for. */
  async list(
    query: { mine?: boolean; planId?: string; page: number; pageSize: number },
    callerEmployeeId: string,
  ): Promise<Page<StockSummaryRow>> {
    const today = await this.organizationReads.businessToday();
    const { items: plans, total } = await this.catalog.getStockPlans({
      today,
      ...(query.mine ? { responsibleItAdminEmployeeId: callerEmployeeId } : {}),
      ...(query.planId ? { planId: query.planId } : {}),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });
    const k2Pairs = plans
      .filter((plan) => plan.provisioningType === 'K2')
      .flatMap((plan) =>
        plan.subscriptions.map((sub) => ({ subscriptionId: sub.subscriptionId, planId: plan.planId })),
      );
    const [seats, keys, deviceOccupied] = await Promise.all([
      this.seats.occupancyOfPlanPairs(k2Pairs, today),
      this.keys.countsOfSubscriptions(subscriptionIdsOf(plans, 'K4')),
      this.keys.deviceOccupiedOfMany(subscriptionIdsOf(plans, 'K4', true)),
    ]);

    return pageOf(
      plans.map((plan) => ({
        plan: {
          planId: plan.planId,
          planName: plan.planName,
          provisioningType: plan.provisioningType,
          applicationId: plan.applicationId,
          applicationName: plan.applicationName,
          logoUrl: plan.applicationLogoUrl,
        },
        stock: stockOfPlan(plan, { seats, keys, deviceOccupied }),
      })),
      total,
      query.page,
      query.pageSize,
    );
  }
}
