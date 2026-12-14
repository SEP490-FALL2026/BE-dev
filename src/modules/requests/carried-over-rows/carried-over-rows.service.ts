import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CarriedOverRow } from '../../budgets/public/budgets.extension-points';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { CarriedOverRowsRepo } from './carried-over-rows.repo';

/** One approved request item judged by the 01/01 pass rule, with its 01/01 bearing Cost Center. */
export interface ApprovedCarriedItem {
  requestId: string;
  costCenterId: string;
  amountMinor: bigint;
  departmentId: string;
  state: string;
  planId: string | null;
}

/** Reader passed from `year-start-commitments` so `carried-over-rows` never imports it in a cycle. */
export type ApprovedCarriedReader = (
  tx: DbTx,
  organizationId: string,
  year: number,
  now: Date,
  today: BusinessDate,
) => Promise<readonly ApprovedCarriedItem[]>;

interface RawCarriedRow {
  requestId: string;
  costCenterId: string;
  group: 'APPROVED' | 'PENDING_SPEND';
  amountMinor: bigint;
  departmentId: string;
  state: string;
  planId: string | null;
}

/**
 * Single source of carried-over rows for a year across the organization (`SPEC §4.2.1`):
 * - `APPROVED`: reuses `YearStartCommitmentsBatchService.judgeBatch` (01/01 bearing Cost Center).
 * - `PENDING_SPEND`: requests waiting for the spending approver, mapped to their department's unit Cost Center.
 */
@Injectable()
export class CarriedOverRowsService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: CarriedOverRowsRepo,
    private readonly organization: OrganizationReadApi,
    private readonly catalog: CatalogApi,
  ) {}

  async rowsOf(year: number, readApproved: ApprovedCarriedReader, tx?: DbTx): Promise<CarriedOverRow[]> {
    return tx === undefined
      ? this.runner.run((own) => this.read(own, year, readApproved))
      : this.read(tx, year, readApproved);
  }

  private async read(tx: DbTx, year: number, readApproved: ApprovedCarriedReader): Promise<CarriedOverRow[]> {
    const organization = await this.organization.getOrganization(tx);
    if (organization === null) return [];
    const now = new Date();
    const today = await this.organization.businessToday(now, tx);
    const approvedItems = await readApproved(tx, organization.id, year, now, today);
    const pendingItems = await this.repo.findPendingNextYear(tx, organization.id, year);

    const rawRows: RawCarriedRow[] = [
      ...aggregateApproved(approvedItems),
      ...(await this.resolvePending(tx, pendingItems)),
    ];
    if (rawRows.length === 0) return [];

    return this.attachDisplayNames(tx, rawRows);
  }

  private async resolvePending(
    tx: DbTx,
    pending: readonly Awaited<ReturnType<CarriedOverRowsRepo['findPendingNextYear']>>[number][],
  ): Promise<RawCarriedRow[]> {
    if (pending.length === 0) return [];
    const deptIds = [...new Set(pending.map((row) => row.departmentId))];
    const costCenters = await this.organization.getUnitCostCenterIds(deptIds, tx);
    const resolved: RawCarriedRow[] = [];
    for (const row of pending) {
      const costCenterId = costCenters.get(row.departmentId);
      if (!costCenterId || row.amountMinor <= 0n) continue;
      resolved.push({
        requestId: row.requestId,
        costCenterId,
        group: 'PENDING_SPEND',
        amountMinor: row.amountMinor,
        departmentId: row.departmentId,
        state: row.state,
        planId: row.planId,
      });
    }

    return resolved;
  }

  private async attachDisplayNames(tx: DbTx, rows: readonly RawCarriedRow[]): Promise<CarriedOverRow[]> {
    const planIds = [...new Set(rows.flatMap((row) => (row.planId ? [row.planId] : [])))];
    const withoutPlanIds = [...new Set(rows.filter((row) => row.planId === null).map((row) => row.requestId))];
    const plans = planIds.length > 0 ? await this.catalog.getPlanSummaries(planIds, tx) : [];
    const proposals = await this.repo.proposalNamesOf(tx, withoutPlanIds);
    const planById = new Map(plans.map((plan) => [plan.planId, plan]));

    return rows.map((row) => {
      const plan = row.planId ? planById.get(row.planId) : undefined;
      const proposal = row.planId === null ? proposals.get(row.requestId) : undefined;

      return {
        requestId: row.requestId,
        costCenterId: row.costCenterId,
        group: row.group,
        amountMinor: row.amountMinor,
        applicationName: plan?.applicationName ?? proposal?.applicationName ?? '',
        planName: plan?.planName ?? proposal?.planName ?? null,
        departmentId: row.departmentId,
        state: row.state,
      };
    });
  }
}

/** Merges multiple `judgeBatch` items for the same `(requestId, costCenterId)` into one `APPROVED` row. */
function aggregateApproved(items: readonly ApprovedCarriedItem[]): RawCarriedRow[] {
  const byKey = new Map<string, RawCarriedRow>();
  for (const item of items) {
    if (item.amountMinor <= 0n) continue;
    const key = `${item.requestId}:${item.costCenterId}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.amountMinor += item.amountMinor;
    } else {
      byKey.set(key, {
        requestId: item.requestId,
        costCenterId: item.costCenterId,
        group: 'APPROVED',
        amountMinor: item.amountMinor,
        departmentId: item.departmentId,
        state: item.state,
        planId: item.planId,
      });
    }
  }

  return [...byKey.values()];
}

/** Sums `APPROVED` rows for the requested Cost Centers; omits Cost Centers with zero. */
export function sumApprovedCarriedOver(
  rows: readonly CarriedOverRow[],
  costCenterIds: readonly string[],
): Map<string, bigint> {
  const wanted = new Set(costCenterIds);
  const totals = new Map<string, bigint>();
  for (const row of rows) {
    if (row.group !== 'APPROVED' || !wanted.has(row.costCenterId) || row.amountMinor <= 0n) continue;
    totals.set(row.costCenterId, (totals.get(row.costCenterId) ?? 0n) + row.amountMinor);
  }

  return totals;
}
