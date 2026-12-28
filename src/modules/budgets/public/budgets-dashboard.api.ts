import { Injectable } from '@nestjs/common';
import { BudgetTableViewService } from '../budget-view/budget-table-view.service';

/** Read-only budget dashboard summary figures shared with API dashboards (`SPEC-D6-I` I6 KPI-1). */
@Injectable()
export class BudgetsDashboardApi {
  constructor(private readonly tableView: BudgetTableViewService) {}

  /** Software spend split (P, C, K) of `year`, using the exact same source as Finance annual budget summary. */
  softwareSpendSplitOf(
    year: number,
  ): Promise<{ departmentMinor: bigint; withoutCostCenterMinor: bigint; poolMinor: bigint }> {
    return this.tableView.softwareSpendSplitOf(year);
  }
}
