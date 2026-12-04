import { Injectable } from '@nestjs/common';
import { pageOf } from '../../../../core/application/pagination';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { BudgetReviewFiguresService } from '../budget-review-figures.service';
import type { ReviewFiguresView } from './budget-review-live.dto';
import { BudgetReviewQueryService } from '../budget-review-query.service';
import { asOfMonthOf } from '../budget-review.policy';
import type { ReviewLight } from '../budget-review.types';

/** The Cost Centers that need the eye first, as the lines of a period are ordered. */
const LIGHT_ORDER: Record<ReviewLight, number> = { RED: 0, YELLOW: 1, UNDER: 2, GREEN: 3 };

/** A pace in hundredths of a percent as a percentage with two decimals. */
const percentOf = (basisPoints: bigint): string =>
  `${basisPoints / 100n}.${String(basisPoints % 100n).padStart(2, '0')}`;

/**
 * The figures and the light of every Cost Center at any time (budget-review-v2 ST-1): between two quarterly reviews the same lines a review keeps are worked
 * out when they are asked for, as of the month that ended last, and nothing is written. Finance and the spending approver read every Cost Center, a manager
 * those of the departments they head, as in the periods.
 */
@Injectable()
export class BudgetReviewLiveService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly lines: BudgetReviewFiguresService,
    private readonly query: BudgetReviewQueryService,
  ) {}

  async figures(
    actor: AuthenticatedPrincipal,
    query: { year: number; page: number; pageSize: number },
    now: Date = new Date(),
  ): Promise<ReviewFiguresView> {
    const today = await this.facts.today(now);
    const asOfMonth = asOfMonthOf(query.year, today);
    const scope = await this.query.scopeOf(actor, query.year);
    const currency = await this.facts.reportingCurrency();
    const all =
      scope?.length === 0
        ? []
        : await this.runner.run((tx) => this.lines.linesOf(tx, query.year, asOfMonth, currency, today));
    // The lines come in order of Cost Center, which a stable sort keeps within a light.
    const mine = all
      .filter((line) => scope === null || scope.includes(line.costCenterId))
      .sort((a, b) => LIGHT_ORDER[a.light] - LIGHT_ORDER[b.light]);
    const start = (query.page - 1) * query.pageSize;
    const page = mine.slice(start, start + query.pageSize);
    const costCenters = await this.facts.costCenters(page.map((line) => line.costCenterId));
    const money = await this.facts.formatter(currency);
    const items = page.map((line) => ({
      costCenter: costCenters.get(line.costCenterId) ?? null,
      base: money(line.baseMinor),
      reserve: money(line.reserveMinor),
      spent: money(line.spentMinor),
      committed: money(line.committedMinor),
      pendingSpend: money(line.pendingSpendMinor),
      remaining: money(line.remainingMinor),
      forecast: money(line.forecastMinor),
      pacePercent: line.paceBasisPoints === null ? null : percentOf(line.paceBasisPoints),
      light: line.light,
    }));

    return {
      ...pageOf(items, mine.length, query.page, query.pageSize),
      year: query.year,
      asOfMonth,
      asOf: today,
      currency,
    };
  }
}
