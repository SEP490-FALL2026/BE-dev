import { Injectable, Logger } from '@nestjs/common';
import { monthBoundsOf } from '../../../../core/business-date';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../../infrastructure/observability/operator-error';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { SharedPoolLineAlertService } from '../../shared-pool-line/shared-pool-line-alert.service';
import { BudgetReviewExplanationReminderService } from '../budget-review-explanation-reminder.service';
import { BudgetReviewPoolWatchService } from '../budget-review-pool-watch.service';
import { reviewReminderFor } from '../budget-review.policy';
import { BudgetReviewQuarterAskService } from './budget-review-quarter-ask.service';

/**
 * What the hourly pass of the review does (`RV-1`, `QĐ-111ae`, R-47, `QĐ-104i`): on the fifth working day after a quarter it asks Finance to close it
 * and the heads to review it (budget-review-v2 R1); at every pass, month by month, it warns Finance when cumulative shared-pool unallocated spend exceeds
 * reserve, reminds heads about overdue explanations, and warns subscription IT Admins when ended-month excess idle seat cost exceeds 10% of paid cost.
 * Each notice carries an idempotent event key.
 */
@Injectable()
export class BudgetReviewReminderService {
  private readonly logger = new Logger(BudgetReviewReminderService.name);

  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly quarterAsk: BudgetReviewQuarterAskService,
    private readonly parameters: OperatingParametersApi,
    private readonly poolWatch: BudgetReviewPoolWatchService,
    private readonly explanations: BudgetReviewExplanationReminderService,
    private readonly poolLineAlert: SharedPoolLineAlertService,
  ) {}

  /** One pass for the day `now` is in the calendar of the organization; the number of notices written. `now` is a parameter for tests. */
  async noticeDue(now: Date = new Date()): Promise<{ notices: number }> {
    const today = await this.facts.today(now);
    const { start, nextStart } = monthBoundsOf(today);
    const due = reviewReminderFor(today, await this.parameters.getNonWorkingDates(start, nextStart));
    let notices = 0;
    if (due !== null) notices += await this.quarterAsk.ask(due, today);
    notices += await this.warnAboutPool(today);
    notices += await this.warnIdleRatio(today);
    notices += await this.explanations.remind(today);

    return { notices };
  }

  /** Warns Finance when the line of the pool of the year, up to the month that ended last, is above the reserve of the cycle. */
  private async warnAboutPool(today: string): Promise<number> {
    const [lastYear, lastMonth] = lastEndedMonthParts(today);
    try {
      const organizationId = await this.facts.organizationId();
      const figures = await this.poolWatch.figuresOf(organizationId, lastYear, lastMonth);
      if (figures.overReserve !== true) return 0;

      return await this.runner.run(async (tx) =>
        (await this.poolWatch.tellFinance(tx, organizationId, lastYear, lastMonth, figures)) ? 1 : 0,
      );
    } catch (error) {
      this.logger.error(`Shared pool reserve check failed: ${describeForOperator(error)}`, traceForOperator(error));

      return 0;
    }
  }

  /** Warns subscription IT Admins (or Super Admin fallback) when last ended month's idle ratio exceeds 10%. */
  private async warnIdleRatio(today: string): Promise<number> {
    const [lastYear, lastMonth] = lastEndedMonthParts(today);
    const endedMonth = `${lastYear}-${String(lastMonth).padStart(2, '0')}-01`;
    try {
      return await this.poolLineAlert.warnIdleRatioForMonth(endedMonth);
    } catch (error) {
      this.logger.error(`Idle seat ratio check failed: ${describeForOperator(error)}`, traceForOperator(error));

      return 0;
    }
  }
}

function lastEndedMonthParts(today: string): [number, number] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));

  return month === 1 ? [year - 1, 12] : [year, month - 1];
}
