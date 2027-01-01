import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { RequestsDashboardApi } from '../../requests/public/requests-dashboard.api';
import { DashboardRefusedError } from '../section/dashboard-section.errors';
import { SpendingApproverDashboardService } from './spending-approver-dashboard.service';

const actor = (roles: string[]): AuthenticatedPrincipal => ({
  subject: 'u-sa-1',
  appUserId: 'u-sa-1',
  sessionId: 'sess-1',
  employeeId: 'e-sa-1',
  directRoles: roles,
  roles,
});

describe('SpendingApproverDashboardService (J2)', () => {
  it('VD-J2: returns caller spend approvals, this-year total, SENT budget versions, and AT_SOURCE budget links', async () => {
    const spendApprovals = jest.fn().mockResolvedValue({
      waiting: 3,
      overdue: 1,
      thisYear: { amountMinor: 2_000_000n, currency: 'VND' },
      first: [
        {
          stepId: 's-1',
          requestId: 'r-1',
          type: 'GRANT',
          assignedAt: '2026-10-01T00:00:00.000Z',
          dueOn: '2026-10-05',
          overdue: true,
          amountMinor: 1_200_000n,
          currency: 'VND',
        },
        {
          stepId: 's-2',
          requestId: 'r-2',
          type: 'GRANT',
          assignedAt: '2026-10-10T00:00:00.000Z',
          dueOn: '2026-10-25',
          overdue: false,
          amountMinor: 800_000n,
          currency: 'VND',
        },
        {
          stepId: 's-3',
          requestId: 'r-3',
          type: 'GRANT',
          assignedAt: '2026-10-11T00:00:00.000Z',
          dueOn: '2026-10-26',
          overdue: false,
          amountMinor: null,
          currency: null,
        },
      ],
    });
    const versionsAwaitingDecision = jest.fn().mockResolvedValue({
      waiting: 2,
      first: [
        {
          versionId: 'v-1',
          year: 2026,
          number: 1,
          kind: 'INITIAL',
          costCenterId: 'cc-1',
          totalMinor: 10_000_000n,
          currency: 'VND',
          sentAt: '2026-10-01T00:00:00.000Z',
        },
      ],
    });

    const service = new SpendingApproverDashboardService(
      {
        businessToday: () => Promise.resolve('2026-10-23'),
        costCentersByIds: jest.fn().mockResolvedValue([{ id: 'cc-1', code: 'CC-1', name: 'Design' }]),
      } as unknown as OrganizationReadApi,
      { spendApprovals } as unknown as RequestsDashboardApi,
      { versionsAwaitingDecision } as unknown as BudgetsReadApi,
    );

    const res = await service.overview(actor(['SPENDING_APPROVER']));

    expect(spendApprovals).toHaveBeenCalledWith('e-sa-1', 5);
    expect(versionsAwaitingDecision).toHaveBeenCalledWith(5);
    expect(res.sections).toEqual({
      spendApprovals: { state: 'COUNTED', count: 3, sourceOperationId: 'spendApprovalList', reason: null },
      spendApprovalsOverdue: { state: 'COUNTED', count: 1, sourceOperationId: 'spendApprovalList', reason: null },
      budgetVersionsAwaitingDecision: {
        state: 'COUNTED',
        count: 2,
        sourceOperationId: 'budgetVersionList',
        reason: null,
      },
      budgetSummary: { state: 'AT_SOURCE', count: null, sourceOperationId: 'budgetSummary', reason: null },
      budgetTable: { state: 'AT_SOURCE', count: null, sourceOperationId: 'budgetTable', reason: null },
      budgetReviewPeriodList: {
        state: 'AT_SOURCE',
        count: null,
        sourceOperationId: 'budgetReviewPeriodList',
        reason: null,
      },
    });
    expect(res.spendApprovalsThisYear).toEqual({ amountMinor: '2000000', currency: 'VND' });
    expect(res.spendApprovalsFirst).toHaveLength(3);
    expect(res.budgetVersionsFirst).toHaveLength(1);
  });

  it('refuses callers without SPENDING_APPROVER role', async () => {
    const service = new SpendingApproverDashboardService(
      {} as unknown as OrganizationReadApi,
      {} as unknown as RequestsDashboardApi,
      {} as unknown as BudgetsReadApi,
    );

    await expect(service.overview(actor(['FINANCE']))).rejects.toBeInstanceOf(DashboardRefusedError);
  });
});
