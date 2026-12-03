import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { LicenseLotStockApi } from '../../catalog/public/license-lot-stock.api';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { LicenseLotCostService } from '../shared-pool-line/license-lot-cost.service';
import type { StockReviewRow } from './stock-review.types';

/** The rows of the account lots (`K4`) of the stock review: the lot figures in their plain form (budget-lite H4, Q-3). */
@Injectable()
export class StockReviewLotRowsService {
  constructor(
    private readonly facts: BudgetFactsService,
    private readonly lotStock: LicenseLotStockApi,
    private readonly lots: LicenseLotApi,
    private readonly lotCosts: LicenseLotCostService,
  ) {}

  /** The account lots with a free key on `lastDay`, the last day of `month`. */
  async rowsOfMonth(month: BusinessDate, lastDay: BusinessDate): Promise<StockReviewRow[]> {
    const free = (await this.lotStock.listAccountVacancies(lastDay)).filter((lot) => lot.free > 0);
    if (free.length === 0) return [];
    const organizationId = await this.facts.organizationId();
    const found = await this.lots.findLotsByIds(free.map((lot) => lot.lotId));
    const ratios = new Map(
      (await this.lotCosts.idleRatiosForMonth(organizationId, month)).map((ratio) => [ratio.lotId, ratio]),
    );

    return free.flatMap((vacancy) => {
      const lot = found.get(vacancy.lotId);
      // The vacancies read every account lot there is: one bought after the month had no key to leave free in it.
      if (!lot || lot.organizationId !== organizationId || lot.purchasedOn > lastDay) return [];
      const ratio = ratios.get(lot.id);

      return [
        {
          kind: 'LICENSE_LOT' as const,
          id: lot.id,
          planId: null,
          applicationName: lot.applicationName,
          planName: lot.planName,
          responsibleItAdminEmployeeId: lot.responsibleItAdminEmployeeId,
          vacantSeats: vacancy.free,
          vendorMinimumSeats: null,
          vacantDays: null,
          idleCostMinor: BigInt(vacancy.free) * lot.unitPriceMinor,
          paidMinor: null,
          ratioPercent: ratio?.ratioPercent ?? null,
          exceedsIdleRatio: ratio?.exceedsThreshold ?? false,
          labels: null,
          nextAdjustmentOn: null,
          vacated: [],
        },
      ];
    });
  }
}
