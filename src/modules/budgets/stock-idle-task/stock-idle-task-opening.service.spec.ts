import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { StockIdleTaskOpeningService } from './stock-idle-task-opening.service';
import type { StockIdleTaskRepo } from './stock-idle-task.repo';

const tx = {} as DbTx;

const build = () => {
  const repo = { insertIfNone: jest.fn().mockResolvedValue('task-1'), openPastDue: jest.fn().mockResolvedValue([]) };
  const notifications = { notifyInApp: jest.fn().mockResolvedValue(true) };
  const audit = { record: jest.fn() };
  const parameters = { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) };
  const runner = { run: jest.fn((fn: (t: DbTx) => Promise<unknown>) => fn(tx)) };
  const service = new StockIdleTaskOpeningService(
    repo as unknown as StockIdleTaskRepo,
    notifications as unknown as NotificationsApi,
    audit as unknown as AuditApi,
    parameters as unknown as OperatingParametersApi,
    runner as unknown as TransactionRunner,
  );

  return { service, repo, notifications, audit };
};

const candidate = {
  subjectKind: 'SUBSCRIPTION' as const,
  subjectId: 'sub-1',
  assigneeEmployeeId: 'it-1',
  ratioPercent: '25.00',
};

const open = (id: string, dueOn: string, subjectKind: 'SUBSCRIPTION' | 'LICENSE_LOT') => ({
  id,
  dueOn,
  subjectKind,
  subjectId: `${id}-subject`,
  month: '2026-04-01',
  assigneeEmployeeId: 'it-1',
});

describe('StockIdleTaskOpeningService (budget-lite H5, AC-15, AC-16)', () => {
  it('opens a task due five working days later, tells the assignee and records it', async () => {
    const { service, repo, notifications, audit } = build();

    // 04/05/2026 is a Monday: five working days later is Monday 11/05.
    expect(await service.openFor(tx, 'org-1', '2026-04-01', '2026-05-04', [candidate])).toBe(1);

    expect(repo.insertIfNone).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ subjectId: 'sub-1', month: '2026-04-01', dueOn: '2026-05-11', ratioPercent: '25.00' }),
    );
    expect(notifications.notifyInApp).toHaveBeenCalledWith(tx, {
      organizationId: 'org-1',
      recipientEmployeeId: 'it-1',
      code: 'STOCK_IDLE_TASK_OPENED',
      subject: { type: 'STOCK_IDLE_TASK', id: 'task-1' },
      params: {
        taskId: 'task-1',
        subjectKind: 'SUBSCRIPTION',
        subjectId: 'sub-1',
        month: '2026-04',
        dueOn: '2026-05-11',
        ratioPercent: '25.00',
      },
      eventKey: 'stockIdleTaskOpened:task-1',
    });
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'STOCK_IDLE_TASK.OPENED', actorKind: 'SYSTEM', resourceId: 'task-1' }),
    );
  });

  it('writes nothing for a subject that has a task already, and still opens the others', async () => {
    const { service, repo, notifications, audit } = build();
    repo.insertIfNone.mockResolvedValueOnce(null).mockResolvedValueOnce('task-2');

    const candidates = [candidate, { ...candidate, subjectId: 'sub-2' }];

    expect(await service.openFor(tx, 'org-1', '2026-04-01', '2026-05-04', candidates)).toBe(1);
    expect(notifications.notifyInApp).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledTimes(1);
  });

  it('reminds only the tasks whose reminder day today is, with the key of the day', async () => {
    const { service, repo, notifications } = build();
    // 12/05/2026 is a Tuesday: the task due 11/05 is on its first day overdue, the one due 04/05 waits for Monday.
    repo.openPastDue.mockResolvedValue([
      open('first', '2026-05-11', 'LICENSE_LOT'),
      open('waiting', '2026-05-04', 'SUBSCRIPTION'),
    ]);

    expect(await service.remindOverdue('org-1', '2026-05-12')).toBe(1);
    expect(notifications.notifyInApp).toHaveBeenCalledTimes(1);
    expect(notifications.notifyInApp).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        code: 'STOCK_IDLE_TASK_OVERDUE',
        params: {
          taskId: 'first',
          subjectKind: 'LICENSE_LOT',
          subjectId: 'first-subject',
          month: '2026-04',
          dueOn: '2026-05-11',
        },
        eventKey: 'stockIdleTaskOverdue:first:2026-05-12',
      }),
    );
  });
});
