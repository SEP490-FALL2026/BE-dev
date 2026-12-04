import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import { addMonths } from '../../../core/fiscal-year';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { AuditApi } from '../../audit/public/audit.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  INVOICE_PERIOD_SOURCE,
  type InvoicePeriodKey,
  type InvoicePeriodSource,
} from './invoice-period-source.types';
import { invoiceTaskDueDate, isOverdue, nextState } from './invoice-task.policy';
import { InvoiceTaskRecipientService } from './invoice-task-recipient.service';
import { InvoiceTaskRepo } from './invoice-task.repo';
import type { InvoiceTaskRow, InvoiceTaskSubjectKind } from './invoice-task.types';

const DEFAULT_LATE_INVOICE_DAYS = 95;
const LOT_LOOKBACK_MONTHS = 12;
const RECONCILE_LOOKBACK_MONTHS = 13;

export interface InvoiceTaskSweepResult {
  opened: number;
  closed: number;
  reopened: number;
  told: number;
}

interface OpenCandidate {
  subjectKind: InvoiceTaskSubjectKind;
  subjectId: string;
  paymentDate: BusinessDate;
  dueOn: BusinessDate;
}

const periodKeyOf = (key: InvoicePeriodKey): string => `${key.kind}:${key.subjectId}:${key.paymentDate}`;

/**
 * Periodic sweeper for invoice submission tasks (SPEC S1.4):
 * (1) opens tasks for UNPAID K2 subscriptions, K1 requests, and K4 lots purchased within 12 months (re-checking state inside tx);
 * (2) reconciles existing OPEN and recent DONE INVOICED tasks against current period states;
 * (3) notifies current recipients (OPENED / OVERDUE) or Super Admin (UNASSIGNED).
 */
@Injectable()
export class InvoiceTaskSweepService {
  private readonly logger = new Logger(InvoiceTaskSweepService.name);

  constructor(
    @Inject(INVOICE_PERIOD_SOURCE) private readonly source: InvoicePeriodSource,
    private readonly repo: InvoiceTaskRepo,
    private readonly recipients: InvoiceTaskRecipientService,
    private readonly catalog: CatalogApi,
    private readonly organization: OrganizationReadApi,
    private readonly operatingParameters: OperatingParametersApi,
    private readonly identity: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async sweep(now = new Date()): Promise<InvoiceTaskSweepResult> {
    const org = await this.organization.getOrganization();
    if (org === null) return { opened: 0, closed: 0, reopened: 0, told: 0 };

    const today = await this.organization.businessToday(now);
    const opened = await this.openCandidates(org.id, today, now);
    const { closed, reopened } = await this.reconcileExisting(today, now);
    const told = await this.notifyOpenTasks(today);

    return { opened, closed, reopened, told };
  }

  private async openCandidates(organizationId: string, today: BusinessDate, now: Date): Promise<number> {
    const candidates: OpenCandidate[] = [];

    const unpaid = await this.source.unpaidPeriods();
    const subPlanIds = [...new Set(unpaid.filter((p) => p.kind === 'SUBSCRIPTION').map((p) => p.planId))];
    const k2PlanIds = new Set<string>();
    if (subPlanIds.length > 0) {
      const targets = await this.catalog.findPlanSeatTargets(subPlanIds);
      for (const target of targets) {
        if (target.provisioningType === 'K2') k2PlanIds.add(target.planId);
      }
    }
    for (const period of unpaid) {
      if (period.kind === 'SUBSCRIPTION' && !k2PlanIds.has(period.planId)) continue;
      candidates.push({
        subjectKind: period.kind,
        subjectId: period.subjectId,
        paymentDate: period.paymentDate,
        dueOn: period.dueDate,
      });
    }

    const lots = await this.source.listLotsPurchasedSince(addMonths(today, -LOT_LOOKBACK_MONTHS));
    if (lots.length > 0) {
      const lotKeys: InvoicePeriodKey[] = lots.map((lot) => ({
        kind: 'LICENSE_LOT',
        subjectId: lot.id,
        paymentDate: lot.purchasedOn,
      }));
      const lotStates = await this.source.periodStates(lotKeys);
      const unpaidLots = lots.filter(
        (lot) => lotStates.get(periodKeyOf({ kind: 'LICENSE_LOT', subjectId: lot.id, paymentDate: lot.purchasedOn })) === 'UNPAID',
      );
      if (unpaidLots.length > 0) {
        const lateParam = await this.operatingParameters.getValue('SEAT_PURCHASE_LATE_INVOICE_DAYS');
        const lateDays = typeof lateParam === 'number' ? lateParam : DEFAULT_LATE_INVOICE_DAYS;
        const earliest = unpaidLots.reduce(
          (min, lot) => (lot.purchasedOn < min ? lot.purchasedOn : min),
          unpaidLots[0].purchasedOn,
        );
        const horizon = addDays(today, Math.max(lateDays, 92) + 40);
        const nonWorking = await this.operatingParameters.getNonWorkingDates(earliest, horizon);
        for (const lot of unpaidLots) {
          candidates.push({
            subjectKind: 'LICENSE_LOT',
            subjectId: lot.id,
            paymentDate: lot.purchasedOn,
            dueOn: invoiceTaskDueDate(lot.purchasedOn, nonWorking),
          });
        }
      }
    }

    let opened = 0;
    for (const candidate of candidates) {
      try {
        const key: InvoicePeriodKey = {
          kind: candidate.subjectKind,
          subjectId: candidate.subjectId,
          paymentDate: candidate.paymentDate,
        };
        const insertedId = await this.runner.run(async (tx) => {
          const states = await this.source.periodStates([key], tx);
          if (states.get(periodKeyOf(key)) !== 'UNPAID') return null;
          const id = await this.repo.insertIfNone(tx, {
            organizationId,
            subjectKind: candidate.subjectKind,
            subjectId: candidate.subjectId,
            paymentDate: candidate.paymentDate,
            dueOn: candidate.dueOn,
            createdAt: now,
          });
          if (id !== null) {
            await this.audit.record(tx, {
              organizationId,
              actorKind: 'SYSTEM',
              actorAppUserId: null,
              actorRoles: [],
              action: 'INVOICE_TASK.OPENED',
              resourceType: 'INVOICE_TASK',
              resourceId: id,
              before: null,
              after: {
                subjectKind: candidate.subjectKind,
                subjectId: candidate.subjectId,
                paymentDate: candidate.paymentDate,
                dueOn: candidate.dueOn,
              },
              correlationId: randomUUID(),
              occurredAt: now,
            });
          }
          return id;
        });
        if (insertedId !== null) opened += 1;
      } catch (error) {
        this.logger.error(
          `Failed to open invoice task ${candidate.subjectKind}:${candidate.subjectId}:${candidate.paymentDate}: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
      }
    }

    return opened;
  }

  private async reconcileExisting(today: BusinessDate, now: Date): Promise<{ closed: number; reopened: number }> {
    const tasks = await this.repo.listToReconcile(addMonths(today, -RECONCILE_LOOKBACK_MONTHS));
    if (tasks.length === 0) return { closed: 0, reopened: 0 };

    const keys: InvoicePeriodKey[] = tasks.map((t) => ({
      kind: t.subjectKind,
      subjectId: t.subjectId,
      paymentDate: t.paymentDate,
    }));
    const states = await this.source.periodStates(keys);

    let closed = 0;
    let reopened = 0;
    for (const task of tasks) {
      const periodState = states.get(
        periodKeyOf({ kind: task.subjectKind, subjectId: task.subjectId, paymentDate: task.paymentDate }),
      );
      if (periodState === undefined) continue;
      const transition = nextState(task, periodState);
      if (transition === 'KEEP') continue;

      try {
        if (transition === 'CLOSE_INVOICED' || transition === 'CLOSE_ENDED') {
          const reason = transition === 'CLOSE_INVOICED' ? 'INVOICED' : 'ENDED';
          const changed = await this.runner.run(async (tx) => {
            const ok = await this.repo.markDone(tx, task.id, reason, now);
            if (ok) {
              await this.audit.record(tx, {
                organizationId: task.organizationId,
                actorKind: 'SYSTEM',
                actorAppUserId: null,
                actorRoles: [],
                action: 'INVOICE_TASK.CLOSED',
                resourceType: 'INVOICE_TASK',
                resourceId: task.id,
                before: { state: 'OPEN' },
                after: { state: 'DONE', closedReason: reason },
                correlationId: randomUUID(),
                occurredAt: now,
              });
            }
            return ok;
          });
          if (changed) closed += 1;
        } else {
          const changed = await this.runner.run(async (tx) => {
            const ok = await this.repo.reopen(tx, task.id);
            if (ok) {
              await this.audit.record(tx, {
                organizationId: task.organizationId,
                actorKind: 'SYSTEM',
                actorAppUserId: null,
                actorRoles: [],
                action: 'INVOICE_TASK.REOPENED',
                resourceType: 'INVOICE_TASK',
                resourceId: task.id,
                before: { state: 'DONE', closedReason: 'INVOICED' },
                after: { state: 'OPEN' },
                correlationId: randomUUID(),
                occurredAt: now,
              });
            }
            return ok;
          });
          if (changed) reopened += 1;
        }
      } catch (error) {
        this.logger.error(
          `Failed to reconcile invoice task ${task.id}: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
      }
    }

    return { closed, reopened };
  }

  private async notifyOpenTasks(today: BusinessDate): Promise<number> {
    const tasks = (await this.repo.listToReconcile(addMonths(today, -RECONCILE_LOOKBACK_MONTHS))).filter(
      (t) => t.state === 'OPEN',
    );
    if (tasks.length === 0) return 0;

    const recipientByTask = await this.recipients.recipientsOf(tasks);
    const needsSuperAdmin = tasks.some((t) => (recipientByTask.get(t.id) ?? null) === null);
    const superAdminId = needsSuperAdmin ? await this.identity.findUsableSuperAdminEmployeeId() : null;

    let told = 0;
    for (const task of tasks) {
      try {
        const sent = await this.notifyOne(task, recipientByTask.get(task.id) ?? null, superAdminId, today);
        if (sent) told += 1;
      } catch (error) {
        this.logger.error(
          `Failed to notify for invoice task ${task.id}: ${describeForOperator(error)}`,
          traceForOperator(error),
        );
      }
    }

    return told;
  }

  private async notifyOne(
    task: InvoiceTaskRow,
    recipientId: string | null,
    superAdminId: string | null,
    today: BusinessDate,
  ): Promise<boolean> {
    if (recipientId === null) {
      if (superAdminId === null) return false;
      return this.runner.run((tx) =>
        this.notifications.notifyInApp(tx, {
          organizationId: task.organizationId,
          recipientEmployeeId: superAdminId,
          code: 'INVOICE_TASK_UNASSIGNED',
          subject: { type: 'INVOICE_TASK', id: task.id },
          params: {
            taskId: task.id,
            subjectKind: task.subjectKind,
            subjectId: task.subjectId,
            dueOn: task.dueOn,
          },
          eventKey: `invoiceTaskUnassigned:${task.id}`,
        }),
      );
    }

    if (isOverdue(task.dueOn, today)) {
      return this.runner.run((tx) =>
        this.notifications.notifyInApp(tx, {
          organizationId: task.organizationId,
          recipientEmployeeId: recipientId,
          code: 'INVOICE_TASK_OVERDUE',
          subject: { type: 'INVOICE_TASK', id: task.id },
          params: {
            taskId: task.id,
            subjectKind: task.subjectKind,
            subjectId: task.subjectId,
            paymentDate: task.paymentDate,
            dueOn: task.dueOn,
          },
          eventKey: `invoiceTaskOverdue:${task.id}`,
        }),
      );
    }

    return this.runner.run((tx) =>
      this.notifications.notifyInApp(tx, {
        organizationId: task.organizationId,
        recipientEmployeeId: recipientId,
        code: 'INVOICE_TASK_OPENED',
        subject: { type: 'INVOICE_TASK', id: task.id },
        params: {
          taskId: task.id,
          subjectKind: task.subjectKind,
          subjectId: task.subjectId,
          paymentDate: task.paymentDate,
          dueOn: task.dueOn,
        },
        eventKey: `invoiceTaskOpened:${task.id}`,
      }),
    );
  }
}
