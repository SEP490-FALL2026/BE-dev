import { Injectable } from '@nestjs/common';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { DONG } from '../../../core/money/money';
import { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { SpendWireViewService } from '../spend/spend-wire-view.service';
import {
  YearStartCarriedOverService,
  type KeptOfRequests,
} from '../year-start-commitments/year-start-carried-over.service';
import type { NextYearBudgetWire } from './spend-approval.dto';
import { nextYearBudgetOf } from './next-year-budget.policy';

/** What of a request the budget of the year after is read against: where it is charged and what it kept of that year at its approval. */
export interface NextYearBudgetSubject {
  requestId: string;
  costCenterId: string | null;
  /** The year the amount of the request was worked out for; what it kept is for the year after it. */
  budgetYear: number | null;
  nextYearAmountMinor: bigint | null;
  currency: string | null;
}

/**
 * The budget of the year after as the spending approver reads it on a request that goes into it (`QĐ-111al`, R-15, R-46, S-3): the approved
 * budget (base and reserve) of the Cost Center, what is left of it after the other approved requests, and what is left once this one is
 * approved, with a warning when it takes more than what is left. The warning is soft: nothing here stops an approval. Only the person who
 * holds the spend step reads it (the routes decide that); the sender and the head never see a figure of the budget, only the part of the
 * year after of their own request (`cost.nextYear`). It reads and writes nothing else; one statement for the budgets and one for the
 * sums, whatever the number of requests.
 */
@Injectable()
export class NextYearBudgetService {
  constructor(
    private readonly carried: YearStartCarriedOverService,
    private readonly budgets: BudgetsReadApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly wireView: SpendWireViewService,
  ) {}

  /** The figures of each request, by request id; a request that keeps nothing of the year after has none (null). */
  async of(
    subjects: readonly NextYearBudgetSubject[],
    now: Date = new Date(),
  ): Promise<Map<string, NextYearBudgetWire | null>> {
    const year = fiscalYearOf(await this.organizationReads.businessToday(now)) + 1;
    // Only a part kept in dong is read against the budget: a request approved before the prices were all in dong may have kept it in another
    // currency, which is neither added nor converted (`QĐ-111an`), so it has no figure of its own.
    const keeping = subjects.filter(
      (subject): subject is NextYearBudgetSubject & { costCenterId: string } =>
        subject.costCenterId !== null &&
        subject.budgetYear === year - 1 &&
        subject.currency === DONG &&
        (subject.nextYearAmountMinor ?? 0n) > 0n,
    );
    const result = new Map<string, NextYearBudgetWire | null>(subjects.map((subject) => [subject.requestId, null]));
    if (keeping.length === 0) return result;
    const costCenterIds = keeping.map((subject) => subject.costCenterId);
    const [approved, held, runningUncommitted] = await Promise.all([
      this.budgets.approvedBudgetsOfYear(costCenterIds, year),
      // What every request approved as spend and not ended holds, by the rule of the pass of 01/01 (one reading of the requests of these Cost Centers).
      this.carried.keptOfRequests(costCenterIds, year),
      // The seats of requests are in the reading above, so the running cost is only what nobody asked for (baseline, imported, a contractor's), up to the last
      // day of each seat.
      this.budgets.runningUncommittedOfYear(costCenterIds, year, { withoutRequestOnly: true }),
    ]);
    // The requests read here are their own part, not what the others hold: another request on the same page that keeps nothing of the year after has no
    // figure and is one of the others.
    const keptByOthers = othersHold(held, new Set(keeping.map((subject) => subject.requestId)));
    const formatters = new Map<string, Awaited<ReturnType<SpendWireViewService['formatter']>>>();
    for (const subject of keeping) {
      const budget = approved.get(subject.costCenterId);
      const figures = nextYearBudgetOf({
        year,
        approvedMinor: budget ? budget.baseMinor + budget.reserveMinor : null,
        keptByOthersMinor: keptByOthers.get(subject.costCenterId) ?? 0n,
        runningUncommittedMinor: runningUncommitted.get(subject.costCenterId) ?? 0n,
        thisMinor: ownShareOf(subject, held),
      });
      if (figures === null) continue;
      const currency = budget?.currency ?? DONG;
      const money = formatters.get(currency) ?? (await this.wireView.formatter(currency));
      formatters.set(currency, money);
      const optional = (minor: bigint | null) => (minor === null ? null : money(minor));
      result.set(subject.requestId, {
        year: figures.year,
        approved: optional(figures.approvedMinor),
        remaining: optional(figures.remainingMinor),
        remainingAfter: optional(figures.remainingAfterMinor),
        warning: figures.warning,
      });
    }

    return result;
  }
}

/** What the requests other than those read hold of the year after, by Cost Center. */
function othersHold(held: KeptOfRequests, readIds: ReadonlySet<string>): Map<string, bigint> {
  const byCostCenter = new Map<string, bigint>();
  for (const [requestId, one] of held.amounts) {
    if (readIds.has(requestId)) continue;
    byCostCenter.set(one.costCenterId, (byCostCenter.get(one.costCenterId) ?? 0n) + one.amountMinor);
  }

  return byCostCenter;
}

/**
 * What the request that is read takes of the year after: its own share as the pass of 01/01 counts it when it is approved as spend and not ended (a person whose
 * grant failed, a seat that closes or was revoked holds less, redesign W8 B1-R2), else what its approval is asked to keep.
 */
function ownShareOf(subject: NextYearBudgetSubject, held: KeptOfRequests): bigint {
  return held.considered.has(subject.requestId)
    ? (held.amounts.get(subject.requestId)?.amountMinor ?? 0n)
    : (subject.nextYearAmountMinor ?? 0n);
}
