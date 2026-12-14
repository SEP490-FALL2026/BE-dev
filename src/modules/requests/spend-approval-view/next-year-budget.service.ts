import { Injectable } from '@nestjs/common';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { DONG } from '../../../core/money/money';
import type { CarriedOverRow } from '../../budgets/public/budgets.extension-points';
import { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { SpendWireViewService } from '../spend/spend-wire-view.service';
import {
  YearStartCarriedOverService,
  type CarriedOverSnapshot,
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
    const [approved, snapshot, runningUncommitted, cycleCeiling] = await Promise.all([
      this.budgets.approvedBudgetsOfYear(costCenterIds, year),
      // Single-source carried-over rows (`SPEC §4.2.1, §4.2.5`): APPROVED + PENDING_SPEND across the organization.
      this.carried.carriedOverSnapshotOf(year),
      // The seats of requests are in the reading above, so the running cost is only what nobody asked for (baseline, imported, a contractor's), up to the last
      // day of each seat.
      this.budgets.runningUncommittedOfYear(costCenterIds, year, { withoutRequestOnly: true }),
      this.budgets.cycleCeilingOf(year),
    ]);
    // The requests read here are their own part, not what the others hold: another request on the same page that keeps nothing of the year after has no
    // figure and is one of the others.
    const readIds = new Set(keeping.map((subject) => subject.requestId));
    const totals = summarizeCarriedOverRows(snapshot.rows, readIds);
    const formatters = new Map<string, Awaited<ReturnType<SpendWireViewService['formatter']>>>();
    for (const subject of keeping) {
      const budget = approved.get(subject.costCenterId);
      const figures = nextYearBudgetOf({
        year,
        approvedMinor: budget ? budget.baseMinor + budget.reserveMinor : null,
        keptByOthersMinor: totals.approvedOthersByCostCenter.get(subject.costCenterId) ?? 0n,
        runningUncommittedMinor: runningUncommitted.get(subject.costCenterId) ?? 0n,
        thisMinor: ownShareOf(subject, snapshot, totals.approvedByRequest),
        ceiling: ceilingFor(cycleCeiling, totals, subject.requestId),
      });
      if (figures === null) continue;
      const currency = budget?.currency ?? DONG;
      const money = formatters.get(currency) ?? (await this.wireView.formatter(currency));
      formatters.set(currency, money);
      result.set(subject.requestId, toWire(figures, money));
    }

    return result;
  }
}

function ceilingFor(
  cycleCeiling: { annualCeilingMinor: bigint; sharedPoolReserveMinor: bigint } | null,
  totals: ReturnType<typeof summarizeCarriedOverRows>,
  requestId: string,
) {
  if (!cycleCeiling) return null;

  return {
    annualCeilingMinor: cycleCeiling.annualCeilingMinor,
    sharedPoolReserveMinor: cycleCeiling.sharedPoolReserveMinor,
    approvedAllMinor: totals.approvedAllMinor - (totals.approvedByRequest.get(requestId) ?? 0n),
    pendingOtherAllMinor: totals.pendingAllMinor - (totals.pendingByRequest.get(requestId) ?? 0n),
  };
}

function toWire(
  figures: NonNullable<ReturnType<typeof nextYearBudgetOf>>,
  money: (minor: bigint) => { amount: string; currency: string },
): NonNullable<NextYearBudgetWire> {
  const optional = (minor: bigint | null) => (minor === null ? null : money(minor));

  return {
    year: figures.year,
    approved: optional(figures.approvedMinor),
    remaining: optional(figures.remainingMinor),
    remainingAfter: optional(figures.remainingAfterMinor),
    warning: figures.warning,
    ceilingRemainingAfter: optional(figures.ceilingRemainingAfterMinor),
    ceilingWarning: figures.ceilingWarning,
  };
}

function summarizeCarriedOverRows(rows: readonly CarriedOverRow[], readIds: ReadonlySet<string>) {
  const approvedOthersByCostCenter = new Map<string, bigint>();
  const approvedByRequest = new Map<string, bigint>();
  const pendingByRequest = new Map<string, bigint>();
  let approvedAllMinor = 0n;
  let pendingAllMinor = 0n;
  for (const row of rows) {
    if (row.group === 'APPROVED') {
      approvedAllMinor += row.amountMinor;
      approvedByRequest.set(row.requestId, (approvedByRequest.get(row.requestId) ?? 0n) + row.amountMinor);
      if (!readIds.has(row.requestId)) {
        approvedOthersByCostCenter.set(
          row.costCenterId,
          (approvedOthersByCostCenter.get(row.costCenterId) ?? 0n) + row.amountMinor,
        );
      }
    } else {
      pendingAllMinor += row.amountMinor;
      pendingByRequest.set(row.requestId, (pendingByRequest.get(row.requestId) ?? 0n) + row.amountMinor);
    }
  }

  return { approvedOthersByCostCenter, approvedByRequest, pendingByRequest, approvedAllMinor, pendingAllMinor };
}

/**
 * What the request that is read takes of the year after: its own share as the pass of 01/01 counts it when it is approved as spend and not ended (a person whose
 * grant failed, a seat that closes or was revoked holds less, redesign W8 B1-R2), else what its approval is asked to keep.
 */
function ownShareOf(
  subject: NextYearBudgetSubject,
  snapshot: CarriedOverSnapshot,
  approvedByRequest: ReadonlyMap<string, bigint>,
): bigint {
  return snapshot.consideredApprovedIds.has(subject.requestId)
    ? (approvedByRequest.get(subject.requestId) ?? 0n)
    : (subject.nextYearAmountMinor ?? 0n);
}
