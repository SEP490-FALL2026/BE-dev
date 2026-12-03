import { Injectable } from '@nestjs/common';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { StockSubjectKind } from './stock-idle-task.types';

export interface StockSubjectNames {
  applicationName: string | null;
  planName: string | null;
}

/** The application and plan names of the subscriptions and license lots a stock task is about. */
@Injectable()
export class StockSubjectService {
  constructor(
    private readonly periods: SubscriptionPeriodApi,
    private readonly catalog: CatalogApi,
    private readonly lots: LicenseLotApi,
  ) {}

  /** By subject id; a subject the catalog no longer has is absent. */
  async namesOf(
    subjects: readonly { subjectKind: StockSubjectKind; subjectId: string }[],
  ): Promise<Map<string, StockSubjectNames>> {
    const idsOf = (kind: StockSubjectKind) => [
      ...new Set(subjects.filter((one) => one.subjectKind === kind).map((one) => one.subjectId)),
    ];
    const [subscriptionIds, lotIds] = [idsOf('SUBSCRIPTION'), idsOf('LICENSE_LOT')];
    const facts = subscriptionIds.length === 0 ? [] : await this.periods.getPurchaseFacts(subscriptionIds);
    const summaries = await this.catalog.getPlanSummaries([...new Set(facts.map((fact) => fact.planId))]);
    const plans = new Map(summaries.map((plan) => [plan.planId, plan]));
    const lots = lotIds.length === 0 ? [] : [...(await this.lots.findLotsByIds(lotIds)).values()];

    return new Map<string, StockSubjectNames>([
      ...facts.map((fact): [string, StockSubjectNames] => {
        const plan = plans.get(fact.planId);

        return [
          fact.subscriptionId,
          { applicationName: plan?.applicationName ?? null, planName: plan?.planName ?? null },
        ];
      }),
      ...lots.map((lot): [string, StockSubjectNames] => [
        lot.id,
        { applicationName: lot.applicationName, planName: lot.planName },
      ]),
    ]);
  }
}
