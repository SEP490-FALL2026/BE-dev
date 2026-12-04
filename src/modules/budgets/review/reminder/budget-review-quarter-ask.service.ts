import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { VersionRepo } from '../../budget/version.repo';
import { BudgetReviewRepo } from '../budget-review.repo';

type Quarter = { year: number; month: number };
const monthOf = (due: Quarter): string => `${due.year}-${String(due.month).padStart(2, '0')}`;

/** What is asked on the fifth working day after a quarter (`R-47`, budget-review-v2 R1): Finance closes it, the heads review the budget of their unit. */
@Injectable()
export class BudgetReviewQuarterAskService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly repo: BudgetReviewRepo,
    private readonly versions: VersionRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly notifications: NotificationsApi,
  ) {}

  /** The number of notices written for the quarter that ended, named by its last month. */
  async ask(due: Quarter, today: BusinessDate): Promise<number> {
    return (await this.askToClose(due)) + (await this.askHeadsToReview(due, today));
  }

  /** Asks Finance to close the quarter, when it is not closed and Finance is there to be asked. */
  private async askToClose(due: Quarter): Promise<number> {
    const organizationId = await this.facts.organizationId();
    if (await this.repo.findByMonth(organizationId, due.year, due.month)) return 0;
    const finance = await this.facts.financeEmployeeId();
    if (finance === null) return 0;

    return this.runner.run(async (tx) =>
      (await this.notifications.notifyInApp(tx, {
        organizationId,
        recipientEmployeeId: finance,
        code: 'BUDGET_REVIEW_DUE',
        subject: null,
        params: { year: due.year, month: due.month },
        eventKey: `budgetReviewDue:${monthOf(due)}`,
      }))
        ? 1
        : 0,
    );
  }

  /**
   * Asks the head of the department of every Cost Center that has a budget of the year to review it, whatever Finance has closed. The head is the one of
   * `today` only: a department nobody heads today is not told, even when somebody is to head it from a later day (D-17). Once a Cost Center and quarter:
   * the event key.
   */
  private async askHeadsToReview(due: Quarter, today: BusinessDate): Promise<number> {
    const organizationId = await this.facts.organizationId();
    const budgets = await this.versions.referenceFiguresOfYear(due.year);

    return this.runner.run(async (tx) => {
      const departments = await this.facts.departmentsOf(
        budgets.map((budget) => budget.costCenterId),
        tx,
      );
      const heads = await this.organizationReads.getDepartmentHeads([...new Set(departments.values())], today, tx);
      let written = 0;
      for (const [costCenterId, departmentId] of departments) {
        const head = heads.get(departmentId)?.employeeId;
        if (head === undefined) continue;
        const told = await this.notifications.notifyInApp(tx, {
          organizationId,
          recipientEmployeeId: head,
          code: 'BUDGET_QUARTER_REVIEW_HEAD',
          subject: null,
          params: { costCenterId, year: due.year, month: due.month },
          eventKey: `budgetQuarterReviewHead:${costCenterId}:${monthOf(due)}`,
        });
        if (told) written += 1;
      }

      return written;
    });
  }
}
