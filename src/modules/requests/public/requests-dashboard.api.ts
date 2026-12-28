import { Injectable } from '@nestjs/common';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { statesOf } from '../my-requests/my-requests.policy';
import { MyRequestsRepo } from '../my-requests/my-requests.repo';
import { PurchaseInvoiceMissingPeriodsQueryService } from '../purchase-invoice/purchase-invoice-missing-periods-query.service';
import { NeedDecisionQueueRepo } from '../need-decision-queue/need-decision-queue.repo';
import { InvoiceTaskRecipientService } from '../invoice-task/invoice-task-recipient.service';
import { InvoiceTaskRepo } from '../invoice-task/invoice-task.repo';
import { StepDueOnService } from '../spend-approval-view/step-due-on.service';
import { SpendStepRepo } from '../spend/spend-step.repo';
import type { SpendApprovalBrief } from './requests.types';

/** Counts the caller's own requests for every signed-in account, using the same scope as the list. */
@Injectable()
export class RequestsDashboardApi {
  constructor(
    private readonly myRequests: MyRequestsRepo,
    private readonly needQueue: NeedDecisionQueueRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly missingInvoices: PurchaseInvoiceMissingPeriodsQueryService,
    private readonly invoiceTasks: InvoiceTaskRepo,
    private readonly invoiceTaskRecipients: InvoiceTaskRecipientService,
    private readonly spendSteps: SpendStepRepo,
    private readonly deadlines: StepDueOnService,
  ) {}

  /** The open requests this person sent, whatever their role, including requests sent before their current role. */
  async openRequestsSentBy(employeeId: string): Promise<number> {
    return this.myRequests.countOf({
      scope: { kind: 'SENT_BY', employeeId },
      states: statesOf('open', undefined),
    });
  }

  /** The need steps that wait for the person now, as the need-decision queue counts them. */
  async needDecisionsHeldBy(employeeId: string): Promise<number> {
    return this.needQueue.countOpenOf(employeeId);
  }

  /**
   * How many periods of a right paid by the month or the year have no invoice five working days after their payment day, in the requests of
   * these departments and in the subscriptions this IT Admin answers for (`PI-2`): the number `GET /purchase-invoices/missing-periods` answers as its total for them.
   */
  async missingInvoicePeriods(departmentIds: readonly string[], responsibleItAdminEmployeeId: string): Promise<number> {
    return this.missingInvoices.countOf({ kind: 'DEPARTMENTS', departmentIds, responsibleItAdminEmployeeId });
  }

  /** Open and overdue periodic invoice submission tasks whose current T-4 recipient is `employeeId`. */
  async invoiceTaskCounts(employeeId: string): Promise<{ open: number; overdue: number }> {
    const today = await this.organizationReads.businessToday();
    const subjects = await this.invoiceTaskRecipients.subjectsOf(employeeId);
    return this.invoiceTasks.countsForSubjects(subjects, today);
  }

  /** Open spend-approval queue summary for `employeeId` (waiting, overdue, this-year total, first `limit`). */
  async spendApprovals(
    employeeId: string,
    limit: number,
  ): Promise<{
    waiting: number;
    overdue: number;
    thisYear: { amountMinor: bigint; currency: string };
    first: SpendApprovalBrief[];
  }> {
    const [today, organization, rows] = await Promise.all([
      this.organizationReads.businessToday(),
      this.organizationReads.getOrganization(),
      this.spendSteps.openSpendOverview(employeeId),
    ]);
    const currentYear = Number(today.slice(0, 4));
    const dueMap = await this.deadlines.dueOn(
      rows.map((row) => ({ id: row.id, createdAt: row.createdAt, slaWorkingDays: row.slaWorkingDays })),
    );

    let overdue = 0;
    let thisYearMinor = 0n;
    let currency = organization?.reportingCurrency ?? 'VND';
    const first: SpendApprovalBrief[] = [];

    for (const row of rows) {
      const dueOn = dueMap.get(row.id) ?? null;
      const isOverdue = dueOn !== null && dueOn < today;
      if (isOverdue) overdue += 1;
      if (row.request.budgetYear === currentYear && row.request.amountMinor !== null) {
        thisYearMinor += row.request.amountMinor;
        if (row.request.amountCurrency) currency = row.request.amountCurrency;
      }
      if (first.length < limit) {
        first.push({
          stepId: row.id,
          requestId: row.requestId,
          type: row.request.type,
          assignedAt: row.assignedAt ? row.assignedAt.toISOString() : null,
          dueOn,
          overdue: isOverdue,
          amountMinor: row.request.amountMinor,
          currency: row.request.amountCurrency,
        });
      }
    }

    return {
      waiting: rows.length,
      overdue,
      thisYear: { amountMinor: thisYearMinor, currency },
      first,
    };
  }
}
