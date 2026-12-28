import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { RequestsDashboardApi } from '../../requests/public/requests-dashboard.api';
import { assertHoldsRole, atSource, counted, type DashboardSection } from '../section/dashboard-section.policy';
import type { SpendingApproverDashboardWire } from './spending-approver-dashboard.dto';

export const SPENDING_APPROVER_LIST_LIMIT = 5;

export interface SpendingApproverDashboard {
  asOf: BusinessDate;
  sections: {
    spendApprovals: DashboardSection;
    spendApprovalsOverdue: DashboardSection;
    budgetVersionsAwaitingDecision: DashboardSection;
    budgetSummary: DashboardSection;
    budgetTable: DashboardSection;
    budgetReviewPeriodList: DashboardSection;
  };
  spendApprovalsThisYear: { amountMinor: string; currency: string };
  spendApprovalsFirst: SpendingApproverDashboardWire['spendApprovalsFirst'];
  budgetVersionsFirst: SpendingApproverDashboardWire['budgetVersionsFirst'];
}

/** Read-only overview for `SPENDING_APPROVER` (`QĐ-121k`, `D25-45`). */
@Injectable()
export class SpendingApproverDashboardService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly requests: RequestsDashboardApi,
    private readonly budgets: BudgetsReadApi,
  ) {}

  async overview(actor: AuthenticatedPrincipal): Promise<SpendingApproverDashboard> {
    assertHoldsRole(actor.roles, 'SPENDING_APPROVER');
    const [today, spend, versions] = await Promise.all([
      this.organizationReads.businessToday(),
      this.requests.spendApprovals(actor.employeeId, SPENDING_APPROVER_LIST_LIMIT),
      this.budgets.versionsAwaitingDecision(SPENDING_APPROVER_LIST_LIMIT),
    ]);
    const costCenterIds = [...new Set(versions.first.map((item) => item.costCenterId))];
    const costCenters = costCenterIds.length > 0 ? await this.organizationReads.costCentersByIds(costCenterIds) : [];
    const byCostCenter = new Map(costCenters.map((cc) => [cc.id, cc]));

    return {
      asOf: today,
      sections: {
        spendApprovals: counted(spend.waiting, 'spendApprovalList'),
        spendApprovalsOverdue: counted(spend.overdue, 'spendApprovalList'),
        budgetVersionsAwaitingDecision: counted(versions.waiting, 'budgetVersionList'),
        budgetSummary: atSource('budgetSummary'),
        budgetTable: atSource('budgetTable'),
        budgetReviewPeriodList: atSource('budgetReviewPeriodList'),
      },
      spendApprovalsThisYear: {
        amountMinor: spend.thisYear.amountMinor.toString(),
        currency: spend.thisYear.currency,
      },
      spendApprovalsFirst: spend.first.map((item) => ({
        ...item,
        amountMinor: item.amountMinor !== null ? item.amountMinor.toString() : null,
      })),
      budgetVersionsFirst: versions.first.map((item) => {
        const cc = byCostCenter.get(item.costCenterId);
        return {
          ...item,
          costCenterCode: cc?.code ?? '',
          costCenterName: cc?.name ?? '',
          totalMinor: item.totalMinor.toString(),
        };
      }),
    };
  }
}
