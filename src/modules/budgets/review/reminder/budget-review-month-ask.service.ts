import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { VersionRepo } from '../../budget/version.repo';
import { BudgetReviewRepo } from '../budget-review.repo';

type Month = { year: number; month: number };
const monthOf = (due: Month): string => `${due.year}-${String(due.month).padStart(2, '0')}`;

/** What is asked on the fifth working day of a month (`R-47`, budget-lite H3): Finance closes the month that ended, the heads review it. */
@Injectable()
export class BudgetReviewMonthAskService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly repo: BudgetReviewRepo,
    private readonly notifications: NotificationsApi,
    private readonly versions: VersionRepo,
  ) {}

  /** The number of notices written for the month that ended. */
  async ask(due: Month, today: BusinessDate): Promise<number> {
    return (await this.askToClose(due)) + (await this.askHeadsToReview(due, today));
  }

  /** Asks Finance to close the month, when it is not closed and Finance is there to be asked. */
  private async askToClose(due: Month): Promise<number> {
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
   * Asks the head of the department of every Cost Center that has a budget of the year to review the month, whatever Finance has closed; a
   * department with no head today is not told. Once a Cost Center and month: the event key.
   */
  private async askHeadsToReview(due: Month, today: BusinessDate): Promise<number> {
    const organizationId = await this.facts.organizationId();
    const budgets = await this.versions.referenceFiguresOfYear(due.year);

    return this.runner.run(async (tx) => {
      const departments = await this.facts.departmentsOf(
        budgets.map((budget) => budget.costCenterId),
        tx,
      );
      let written = 0;
      for (const [costCenterId, departmentId] of departments) {
        const head = await this.facts.currentHeadOf(departmentId, today, tx);
        if (head === null) continue;
        const told = await this.notifications.notifyInApp(tx, {
          organizationId,
          recipientEmployeeId: head,
          code: 'BUDGET_MONTHLY_REVIEW_HEAD',
          subject: null,
          params: { costCenterId, year: due.year, month: due.month },
          eventKey: `budgetMonthlyReviewHead:${costCenterId}:${monthOf(due)}`,
        });
        if (told) written += 1;
      }

      return written;
    });
  }
}
