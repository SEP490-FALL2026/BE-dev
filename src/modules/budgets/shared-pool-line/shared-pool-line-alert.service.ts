import { Injectable, Logger } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { StockIdleTaskOpeningService } from '../stock-idle-task/stock-idle-task-opening.service';
import type { StockIdleCandidate } from '../stock-idle-task/stock-idle-task.types';
import { LicenseLotCostService } from './license-lot-cost.service';
import { SharedPoolLineFactsService } from './shared-pool-line-facts.service';

const MAX_ALERT_SUBSCRIPTIONS = 500;

/**
 * What the hourly pass does about idle cost over 10 percent of an ended month (budget-lite H5): a stock idle task for each subscription and
 * license lot, and the reminder of the open tasks that are overdue. Idempotent once per subject and month.
 */
@Injectable()
export class SharedPoolLineAlertService {
  private readonly logger = new Logger(SharedPoolLineAlertService.name);

  constructor(
    private readonly facts: SharedPoolLineFactsService,
    private readonly identity: IdentityAccessApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly opening: StockIdleTaskOpeningService,
    private readonly runner: TransactionRunner,
    private readonly lotCosts: LicenseLotCostService,
    private readonly periods: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
  ) {}

  /** Reviews open tasks before sending overdue reminders, then opens tasks for `month` (`YYYY-MM-01`); counts reminders and new tasks. */
  async warnIdleRatioForMonth(month: BusinessDate): Promise<number> {
    const org = await this.organizationReads.getOrganization();
    if (!org) return 0;
    const today = await this.organizationReads.businessToday(new Date());
    const failedReassignments = await this.reassignOpenTasks(org.id, today);
    const reminded = await this.opening.remindOverdue(org.id, today, failedReassignments);

    const exceeding = (await this.facts.linesOfMonth(month, undefined, MAX_ALERT_SUBSCRIPTIONS)).filter(
      (line) => line.exceedsIdleRatioThreshold,
    );
    const exceedingLots = await this.lotCosts.idleAlertsForMonth(org.id, month);
    const candidates = await this.candidatesOf(exceeding, exceedingLots, today);
    if (candidates.length === 0) return reminded;

    return reminded + (await this.runner.run((tx) => this.opening.openFor(tx, org.id, month, today, candidates)));
  }

  /** Each subject over the threshold with who is to act: the responsible IT Admin while usable, else the Super Admin (R1), else nobody. */
  private async candidatesOf(
    exceeding: readonly { subscriptionId: string; responsibleItAdminEmployeeId: string | null; ratioPercent: string }[],
    exceedingLots: readonly { lotId: string; responsibleItAdminEmployeeId: string | null; ratioPercent: string }[],
    today: BusinessDate,
  ): Promise<StockIdleCandidate[]> {
    const periodOwners = await this.currentPeriodOwners(
      exceeding.map((line) => line.subscriptionId),
      today,
    );
    const subjects = [
      ...exceeding.map((line) => {
        const owner = periodOwners.get(line.subscriptionId);
        return {
          subjectKind: 'SUBSCRIPTION' as const,
          subjectId: line.subscriptionId,
          ratioPercent: line.ratioPercent,
          responsibleItAdminEmployeeId: owner === undefined ? line.responsibleItAdminEmployeeId : owner,
        };
      }),
      ...exceedingLots.map((lot) => ({ ...lot, subjectKind: 'LICENSE_LOT' as const, subjectId: lot.lotId })),
    ];
    const assignees = await this.assigneesOf(subjects.map((one) => one.responsibleItAdminEmployeeId));
    const candidates: StockIdleCandidate[] = [];
    for (const { subjectKind, subjectId, responsibleItAdminEmployeeId, ratioPercent } of subjects) {
      const assigneeEmployeeId = assignees.get(responsibleItAdminEmployeeId);
      if (assigneeEmployeeId) candidates.push({ subjectKind, subjectId, assigneeEmployeeId, ratioPercent });
    }

    return candidates;
  }

  /** Follow active renewals that have started, reading all successors at each depth together. */
  private async currentPeriodOwners(subscriptionIds: readonly string[], today: BusinessDate) {
    if (subscriptionIds.length === 0) return new Map<string, string | null>();
    const periods = await this.periods.getPeriods([...new Set(subscriptionIds)]);
    let frontier = new Map(periods.map((period) => [period.subscriptionId, period]));
    const owners = new Map(periods.map((period) => [period.subscriptionId, period.responsibleItAdminEmployeeId]));
    while (frontier.size > 0) {
      const successorIds = [...new Set([...frontier.values()].flatMap(({ renewedById }) => renewedById ?? []))];
      if (successorIds.length === 0) break;

      const successors = new Map(
        (await this.periods.getPeriods(successorIds)).map((period) => [period.subscriptionId, period]),
      );
      const started = new Map<string, (typeof periods)[number]>();
      for (const [subjectId, previous] of frontier) {
        const successor = previous.renewedById === null ? undefined : successors.get(previous.renewedById);
        if (!successor || successor.status !== 'ACTIVE' || successor.startDate === null || successor.startDate > today)
          continue;
        if (previous.startDate !== null && successor.startDate <= previous.startDate) continue;

        owners.set(subjectId, successor.responsibleItAdminEmployeeId);
        started.set(subjectId, successor);
      }
      frontier = started;
    }
    return owners;
  }

  private async assigneesOf(responsibleEmployeeIds: readonly (string | null)[]) {
    const ids = [...new Set(responsibleEmployeeIds)];
    if (ids.length === 0) return new Map<string | null, string | null>();
    const usableItAdmins = await this.identity.findUsableItAdminEmployeeIds(ids.filter((id) => id !== null));
    const needsFallback = ids.some((id) => id === null || !usableItAdmins.has(id));
    const fallback = needsFallback ? await this.identity.findUsableSuperAdminEmployeeId() : null;

    return new Map(ids.map((id) => [id, id !== null && usableItAdmins.has(id) ? id : fallback]));
  }

  private async reassignOpenTasks(organizationId: string, today: BusinessDate): Promise<Set<string>> {
    const failed = new Set<string>();
    const tasks = await this.opening.openTasks(organizationId);
    if (tasks.length === 0) return failed;
    const idsOf = (kind: StockIdleCandidate['subjectKind']) => [
      ...new Set(tasks.filter((task) => task.subjectKind === kind).map((task) => task.subjectId)),
    ];
    const subscriptionIds = idsOf('SUBSCRIPTION');
    const lotIds = idsOf('LICENSE_LOT');
    const [periodOwners, lots] = await Promise.all([
      this.currentPeriodOwners(subscriptionIds, today),
      this.lots.findLotsByIds(lotIds),
    ]);
    const existingSubjects = tasks.flatMap((task) => {
      const owner =
        task.subjectKind === 'SUBSCRIPTION'
          ? periodOwners.get(task.subjectId)
          : lots.get(task.subjectId)?.responsibleItAdminEmployeeId;

      return owner === undefined ? [] : [{ task, owner }];
    });
    const assignees = await this.assigneesOf(existingSubjects.map(({ owner }) => owner));
    for (const { task, owner } of existingSubjects) {
      const assignee = assignees.get(owner);
      if (!assignee || assignee === task.assigneeEmployeeId) continue;
      try {
        await this.runner.run((tx) => this.opening.reassign(tx, task, assignee));
      } catch (error) {
        failed.add(task.id);
        this.logger.error(
          `Stock idle task ${task.id} reassignment failed: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
      }
    }

    return failed;
  }
}
