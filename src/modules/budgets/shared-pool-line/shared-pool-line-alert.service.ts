import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { StockIdleTaskOpeningService } from '../stock-idle-task/stock-idle-task-opening.service';
import type { StockIdleCandidate } from '../stock-idle-task/stock-idle-task.types';
import { LicenseLotCostService } from './license-lot-cost.service';
import { SharedPoolLineFactsService } from './shared-pool-line-facts.service';

const MAX_ALERT_SUBSCRIPTIONS = 500;

/**
 * What the hourly pass does about idle cost over 10 percent of an ended month (budget-lite H5): a stock idle task for each subscription and
 * license lot, in place of the former IT notices `IDLE_SEAT_COST_RATIO_HIGH` / `LICENSE_LOT_IDLE_COST_HIGH`, and the reminder of the open
 * tasks that are overdue. Idempotent once per subject and month.
 */
@Injectable()
export class SharedPoolLineAlertService {
  constructor(
    private readonly facts: SharedPoolLineFactsService,
    private readonly identity: IdentityAccessApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly opening: StockIdleTaskOpeningService,
    private readonly runner: TransactionRunner,
    private readonly lotCosts: LicenseLotCostService,
  ) {}

  /** Reminds the overdue tasks, then opens those of `month` (`YYYY-MM-01`); returns the notices written and the tasks opened. */
  async warnIdleRatioForMonth(month: BusinessDate): Promise<number> {
    const org = await this.organizationReads.getOrganization();
    if (!org) return 0;
    const today = await this.organizationReads.businessToday(new Date());
    const reminded = await this.opening.remindOverdue(org.id, today);

    const exceeding = (await this.facts.linesOfMonth(month, undefined, MAX_ALERT_SUBSCRIPTIONS)).filter(
      (line) => line.exceedsIdleRatioThreshold,
    );
    const exceedingLots = await this.lotCosts.idleAlertsForMonth(org.id, month);
    const candidates = await this.candidatesOf(exceeding, exceedingLots);
    if (candidates.length === 0) return reminded;

    return reminded + (await this.runner.run((tx) => this.opening.openFor(tx, org.id, month, today, candidates)));
  }

  /** Each subject over the threshold with who is to act: the responsible IT Admin while usable, else the Super Admin (R1), else nobody. */
  private async candidatesOf(
    exceeding: readonly { subscriptionId: string; responsibleItAdminEmployeeId: string | null; ratioPercent: string }[],
    exceedingLots: readonly { lotId: string; responsibleItAdminEmployeeId: string | null; ratioPercent: string }[],
  ): Promise<StockIdleCandidate[]> {
    const subjects = [
      ...exceeding.map((line) => ({ ...line, subjectKind: 'SUBSCRIPTION' as const, subjectId: line.subscriptionId })),
      ...exceedingLots.map((lot) => ({ ...lot, subjectKind: 'LICENSE_LOT' as const, subjectId: lot.lotId })),
    ];
    if (subjects.length === 0) return [];
    const responsibleIds = [
      ...new Set(subjects.map((one) => one.responsibleItAdminEmployeeId).filter((id): id is string => id !== null)),
    ];
    const usableItAdmins = await this.identity.findUsableItAdminEmployeeIds(responsibleIds);
    let superAdmin: Promise<string | null> | undefined;
    const candidates: StockIdleCandidate[] = [];
    for (const { subjectKind, subjectId, responsibleItAdminEmployeeId, ratioPercent } of subjects) {
      const assigneeEmployeeId =
        responsibleItAdminEmployeeId !== null && usableItAdmins.has(responsibleItAdminEmployeeId)
          ? responsibleItAdminEmployeeId
          : await (superAdmin ??= this.identity.findUsableSuperAdminEmployeeId());
      if (assigneeEmployeeId !== null) candidates.push({ subjectKind, subjectId, assigneeEmployeeId, ratioPercent });
    }

    return candidates;
  }
}
