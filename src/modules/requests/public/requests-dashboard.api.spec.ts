import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { InvoiceTaskRecipientService } from '../invoice-task/invoice-task-recipient.service';
import type { InvoiceTaskRepo } from '../invoice-task/invoice-task.repo';
import type { MyRequestsRepo } from '../my-requests/my-requests.repo';
import type { NeedDecisionQueueRepo } from '../need-decision-queue/need-decision-queue.repo';
import { StepDueOnService } from '../spend-approval-view/step-due-on.service';
import type { SpendStepRepo } from '../spend/spend-step.repo';
import { RequestsDashboardApi } from './requests-dashboard.api';

describe('RequestsDashboardApi.spendApprovals (VD-J2, MUT-J2)', () => {
  it('counts waiting, overdue across all steps, and sums this-year amountMinor without adding nextYearAmountMinor', async () => {
    const openSpendOverview = jest.fn().mockResolvedValue([
      {
        id: 'step-a',
        requestId: 'req-a',
        createdAt: new Date('2026-10-01T01:00:00Z'),
        assignedAt: new Date('2026-10-01T01:00:00Z'),
        slaWorkingDays: 2,
        request: { type: 'GRANT', budgetYear: 2026, amountMinor: 1_200_000n, amountCurrency: 'VND' },
      },
      {
        id: 'step-b',
        requestId: 'req-b',
        createdAt: new Date('2026-10-20T01:00:00Z'),
        assignedAt: new Date('2026-10-20T01:00:00Z'),
        slaWorkingDays: 5,
        request: { type: 'GRANT', budgetYear: 2026, amountMinor: 800_000n, amountCurrency: 'VND' },
      },
      {
        id: 'step-c',
        requestId: 'req-c',
        createdAt: new Date('2026-10-21T01:00:00Z'),
        assignedAt: new Date('2026-10-21T01:00:00Z'),
        slaWorkingDays: 5,
        request: { type: 'GRANT', budgetYear: 2026, amountMinor: null, amountCurrency: null },
      },
    ]);

    const organizationReads = {
      businessToday: jest.fn().mockResolvedValue('2026-10-23'),
      getOrganization: jest
        .fn()
        .mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh', reportingCurrency: 'VND' }),
    } as unknown as OrganizationReadApi;
    const parameters = {
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set()),
    } as unknown as OperatingParametersApi;

    const api = new RequestsDashboardApi(
      {} as unknown as MyRequestsRepo,
      {} as unknown as NeedDecisionQueueRepo,
      organizationReads,
      {} as never,
      {} as unknown as InvoiceTaskRepo,
      {} as unknown as InvoiceTaskRecipientService,
      { openSpendOverview } as unknown as SpendStepRepo,
      new StepDueOnService(organizationReads, parameters),
    );

    const res = await api.spendApprovals('e-approver-1', 2);

    expect(openSpendOverview).toHaveBeenCalledWith('e-approver-1');
    expect(res.waiting).toBe(3);
    expect(res.overdue).toBe(1);
    expect(res.thisYear).toEqual({ amountMinor: 2_000_000n, currency: 'VND' });
    expect(res.first).toHaveLength(2);
    expect(res.first[0]).toMatchObject({ stepId: 'step-a', overdue: true, amountMinor: 1_200_000n });
  });
});
