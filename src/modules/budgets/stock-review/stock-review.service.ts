import { Injectable } from '@nestjs/common';
import { pageOf, type Page } from '../../../core/application/pagination';
import { addDays, monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { LicenseLotStockApi } from '../../catalog/public/license-lot-stock.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { SeatMonthRepo } from '../seat-month/seat-month.repo';
import { LicenseLotCostService } from '../shared-pool-line/license-lot-cost.service';
import {
  SharedPoolLineFactsService,
  type SharedPoolReviewLine,
} from '../shared-pool-line/shared-pool-line-facts.service';
import { StockReviewMonthNotEndedError } from './stock-review.errors';
import { MAX_VACATED_SOURCES, type StockReviewItemWire } from './stock-review.dto';

const MAX_LINES = 500;

export interface StockReviewFilter {
  year: number;
  month: number;
  page: number;
  pageSize: number;
}

/** One reviewed subject before its names and money are written. */
interface Row {
  kind: 'SUBSCRIPTION' | 'LICENSE_LOT';
  id: string;
  planId: string | null;
  applicationName: string | null;
  planName: string | null;
  responsibleItAdminEmployeeId: string | null;
  vacantSeats: number;
  vendorMinimumSeats: number | null;
  vacantDays: number | null;
  idleCostMinor: bigint | null;
  paidMinor: bigint | null;
  ratioPercent: string | null;
  exceedsIdleRatio: boolean;
  labels: SharedPoolReviewLine['idleCostByLabel'] | null;
  nextAdjustmentOn: BusinessDate | null;
  vacated: { assignmentId: string; endedOn: BusinessDate }[];
}

/** The free seats the ends within the vacant days left behind, latest first; with no vacant day, the ends of the whole month. */
function vacatedOf(line: SharedPoolReviewLine, lastDay: BusinessDate): Row['vacated'] {
  const from = line.trailingVacantDays === 0 ? null : addDays(lastDay, -line.trailingVacantDays);

  return line.endedSeats
    .filter((seat) => from === null || seat.endedOn >= from)
    .sort((a, b) => b.endedOn.localeCompare(a.endedOn) || a.assignmentId.localeCompare(b.assignmentId))
    .slice(0, Math.min(line.vacantSeatsAtMonthEnd, MAX_VACATED_SOURCES));
}

function subscriptionRow(line: SharedPoolReviewLine, lastDay: BusinessDate): Row {
  return {
    kind: 'SUBSCRIPTION',
    id: line.subscriptionId,
    planId: line.planId,
    applicationName: null,
    planName: null,
    responsibleItAdminEmployeeId: line.responsibleItAdminEmployeeId,
    vacantSeats: line.vacantSeatsAtMonthEnd,
    vendorMinimumSeats: line.vendorMinimumSeats,
    vacantDays: line.trailingVacantDays,
    idleCostMinor: line.idleCostMinor,
    paidMinor: line.paidMinor,
    ratioPercent: line.ratioPercent,
    exceedsIdleRatio: line.exceedsIdleRatioThreshold,
    labels: line.idleCostByLabel,
    nextAdjustmentOn: line.nextAdjustmentOn,
    vacated: vacatedOf(line, lastDay),
  };
}

/** Over the threshold first, then the costlier idle, then by id so a page is the same each time. */
function byAttention(a: Row, b: Row): number {
  if (a.exceedsIdleRatio !== b.exceedsIdleRatio) return a.exceedsIdleRatio ? -1 : 1;
  const [left, right] = [a.idleCostMinor ?? 0n, b.idleCostMinor ?? 0n];
  if (left !== right) return left > right ? -1 : 1;

  return a.id.localeCompare(b.id);
}

/**
 * What the shared pool and the account lots left unused in a month that has ended (budget-lite H4), read when asked: one row for each
 * subscription with a pool line and each account lot with a free key on the last day. No name of a seat holder.
 */
@Injectable()
export class StockReviewService {
  constructor(
    private readonly facts: BudgetFactsService,
    private readonly pool: SharedPoolLineFactsService,
    private readonly seatMonths: SeatMonthRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly lotStock: LicenseLotStockApi,
    private readonly lots: LicenseLotApi,
    private readonly lotCosts: LicenseLotCostService,
    private readonly catalog: CatalogApi,
  ) {}

  async list(filter: StockReviewFilter): Promise<Page<StockReviewItemWire>> {
    const month = `${filter.year}-${String(filter.month).padStart(2, '0')}-01`;
    if (month >= monthBoundsOf(await this.facts.today(new Date())).start) throw new StockReviewMonthNotEndedError();
    const lastDay = addDays(monthBoundsOf(month).nextStart, -1);
    const subscriptions = (await this.pool.reviewLinesOfMonth(month, undefined, MAX_LINES)).map((line) =>
      subscriptionRow(line, lastDay),
    );
    const rows = [...subscriptions, ...(await this.lotRows(month, lastDay))].sort(byAttention);
    const start = (filter.page - 1) * filter.pageSize;
    const items = await this.wires(rows.slice(start, start + filter.pageSize), month);

    return pageOf(items, rows.length, filter.page, filter.pageSize);
  }

  private async lotRows(month: BusinessDate, lastDay: BusinessDate): Promise<Row[]> {
    const free = (await this.lotStock.listAccountVacancies(lastDay)).filter((lot) => lot.free > 0);
    if (free.length === 0) return [];
    const organizationId = await this.facts.organizationId();
    const found = await this.lots.findLotsByIds(free.map((lot) => lot.lotId));
    const ratios = new Map(
      (await this.lotCosts.idleRatiosForMonth(organizationId, month)).map((ratio) => [ratio.lotId, ratio]),
    );

    return free.flatMap((vacancy) => {
      const lot = found.get(vacancy.lotId);
      // The vacancies read every account lot there is: one bought after the month had no key to leave free in it.
      if (!lot || lot.organizationId !== organizationId || lot.purchasedOn > lastDay) return [];
      const ratio = ratios.get(lot.id);

      return [
        {
          kind: 'LICENSE_LOT' as const,
          id: lot.id,
          planId: null,
          applicationName: lot.applicationName,
          planName: lot.planName,
          responsibleItAdminEmployeeId: lot.responsibleItAdminEmployeeId,
          vacantSeats: vacancy.free,
          vendorMinimumSeats: null,
          vacantDays: null,
          idleCostMinor: BigInt(vacancy.free) * lot.unitPriceMinor,
          paidMinor: null,
          ratioPercent: ratio?.ratioPercent ?? null,
          exceedsIdleRatio: ratio?.exceedsThreshold ?? false,
          labels: null,
          nextAdjustmentOn: null,
          vacated: [],
        },
      ];
    });
  }

  private async wires(rows: readonly Row[], month: BusinessDate): Promise<StockReviewItemWire[]> {
    const assignmentIds = rows.flatMap((row) => row.vacated.map((seat) => seat.assignmentId));
    const departmentOf = await this.seatMonths.lastDepartmentOfAssignments(assignmentIds, month);
    const departments = await this.organizationReads.getDepartmentBriefs([...new Set(departmentOf.values())]);
    const names = new Map(departments.map((department) => [department.id, department.name]));
    const plans = await this.catalog.getPlanSummaries(rows.flatMap((row) => (row.planId ? [row.planId] : [])));
    const planOf = new Map(plans.map((plan) => [plan.planId, plan]));
    const people = await this.facts.people(rows.map((row) => row.responsibleItAdminEmployeeId));
    const money = await this.facts.formatter(await this.facts.reportingCurrency());
    const moneyOrNull = (minor: bigint | null) => (minor === null ? null : money(minor));

    return rows.map((row) => ({
      subject: {
        kind: row.kind,
        id: row.id,
        applicationName: row.applicationName ?? planOf.get(row.planId ?? '')?.applicationName ?? null,
        planName: row.planName ?? planOf.get(row.planId ?? '')?.planName ?? null,
      },
      responsibleItAdmin: row.responsibleItAdminEmployeeId
        ? (people.get(row.responsibleItAdminEmployeeId) ?? null)
        : null,
      vacantSeats: row.vacantSeats,
      vendorMinimumSeats: row.vendorMinimumSeats,
      vacantDays: row.vacantDays,
      idleCost: moneyOrNull(row.idleCostMinor),
      paid: moneyOrNull(row.paidMinor),
      ratioPercent: row.ratioPercent,
      exceedsIdleRatio: row.exceedsIdleRatio,
      labels: row.labels && {
        missedAdjustment: money(row.labels.missedAdjustmentMinor),
        reducible: money(row.labels.reducibleMinor),
        lockedUntil: Object.fromEntries(
          Object.entries(row.labels.lockedUntil).map(([date, minor]) => [date, money(minor)]),
        ),
      },
      nextAdjustmentOn: row.nextAdjustmentOn,
      vacatedFrom: row.vacated.map((seat) => {
        const departmentId = departmentOf.get(seat.assignmentId) ?? null;

        return {
          assignmentId: seat.assignmentId,
          departmentId,
          departmentName: departmentId === null ? null : (names.get(departmentId) ?? null),
          endedOn: seat.endedOn,
        };
      }),
      task: null,
    }));
  }
}
