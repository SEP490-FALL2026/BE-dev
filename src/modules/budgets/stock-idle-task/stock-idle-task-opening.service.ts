import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import { addWorkingDays } from '../../../core/working-days';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { overdueReminderDue, STOCK_IDLE_TASK_WORKING_DAYS } from './stock-idle-task.policy';
import { StockIdleTaskRepo } from './stock-idle-task.repo';
import type { StockIdleCandidate } from './stock-idle-task.types';

/** The calendar read to count five working days: weekends and holidays never push a due day further than this. */
const CALENDAR_DAYS_AHEAD = 40;

/**
 * Opens the stock idle tasks of a month and reminds the overdue ones (budget-lite H5), run by the hourly pass of the shared pool. Both are
 * idempotent: a subject with a task gets no other, and a reminder carries the key of its day.
 */
@Injectable()
export class StockIdleTaskOpeningService {
  constructor(
    private readonly repo: StockIdleTaskRepo,
    private readonly notifications: NotificationsApi,
    private readonly audit: AuditApi,
    private readonly parameters: OperatingParametersApi,
    private readonly runner: TransactionRunner,
  ) {}

  /** A task for each candidate that has none, due five working days after `today`, in the transaction `tx`; how many were opened. */
  async openFor(
    tx: DbTx,
    organizationId: string,
    month: BusinessDate,
    today: BusinessDate,
    candidates: readonly StockIdleCandidate[],
  ): Promise<number> {
    const dueOn = addWorkingDays(
      today,
      STOCK_IDLE_TASK_WORKING_DAYS,
      await this.parameters.getNonWorkingDates(today, addDays(today, CALENDAR_DAYS_AHEAD)),
    );
    let opened = 0;
    for (const candidate of candidates) {
      const id = await this.repo.insertIfNone(tx, {
        ...candidate,
        organizationId,
        month,
        dueOn,
        createdAt: new Date(),
      });
      if (id === null) continue;
      opened += 1;
      const { subjectKind, subjectId, assigneeEmployeeId, ratioPercent } = candidate;
      await this.notifications.notifyInApp(tx, {
        organizationId,
        recipientEmployeeId: assigneeEmployeeId,
        code: 'STOCK_IDLE_TASK_OPENED',
        subject: { type: 'STOCK_IDLE_TASK', id },
        params: { taskId: id, subjectKind, subjectId, month: month.slice(0, 7), dueOn, ratioPercent },
        eventKey: `stockIdleTaskOpened:${id}`,
      });
      await this.audit.record(tx, {
        organizationId,
        actorKind: 'SYSTEM',
        actorAppUserId: null,
        actorRoles: [],
        action: 'STOCK_IDLE_TASK.OPENED',
        resourceType: 'STOCK_IDLE_TASK',
        resourceId: id,
        before: null,
        after: { subjectKind, subjectId, month, assigneeEmployeeId, dueOn, ratioPercent },
        correlationId: `stock-idle-task:${id}`,
      });
    }

    return opened;
  }

  /** Reminds the assignee of each open task whose reminder day `today` is; how many notices were written. */
  async remindOverdue(organizationId: string, today: BusinessDate): Promise<number> {
    const due = (await this.repo.openPastDue(organizationId, today)).filter((task) =>
      overdueReminderDue(today, task.dueOn),
    );
    if (due.length === 0) return 0;

    return this.runner.run(async (tx) => {
      let written = 0;
      for (const task of due) {
        const told = await this.notifications.notifyInApp(tx, {
          organizationId,
          recipientEmployeeId: task.assigneeEmployeeId,
          code: 'STOCK_IDLE_TASK_OVERDUE',
          subject: { type: 'STOCK_IDLE_TASK', id: task.id },
          params: {
            taskId: task.id,
            subjectKind: task.subjectKind,
            subjectId: task.subjectId,
            month: task.month.slice(0, 7),
            dueOn: task.dueOn,
          },
          eventKey: `stockIdleTaskOverdue:${task.id}:${today}`,
        });
        if (told) written += 1;
      }

      return written;
    });
  }
}
