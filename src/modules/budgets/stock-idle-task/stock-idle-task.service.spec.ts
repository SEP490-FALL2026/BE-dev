import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import {
  StockIdleTaskAlreadyDoneError,
  StockIdleTaskNotAssigneeError,
  StockIdleTaskNotFoundError,
} from './stock-idle-task.errors';
import { toStockIdleTaskApiException } from './stock-idle-task.http-errors';
import type { StockIdleTaskRecord, StockIdleTaskRepo } from './stock-idle-task.repo';
import { StockIdleTaskService } from './stock-idle-task.service';
import type { StockSubjectService } from './stock-subject.service';

const actor = {
  employeeId: 'it-1',
  appUserId: 'u-1',
  roles: ['IT_ADMIN'],
  sessionId: 's-1',
} as unknown as AuthenticatedPrincipal;

const task: StockIdleTaskRecord = {
  id: 'task-1',
  organizationId: 'org-1',
  subjectKind: 'SUBSCRIPTION',
  subjectId: 'sub-1',
  month: '2026-04-01',
  ratioPercent: '25.00',
  assigneeEmployeeId: 'it-1',
  dueOn: '2026-05-11',
  state: 'OPEN',
  outcome: null,
  note: null,
  doneByEmployeeId: null,
  doneAt: null,
  createdAt: new Date('2026-05-04T01:00:00Z'),
};

const build = (found: StockIdleTaskRecord | null) => {
  const repo = {
    lockById: jest.fn().mockResolvedValue(found),
    markDone: jest.fn((_tx: DbTx, _id: string, done: object) => Promise.resolve({ ...found, ...done, state: 'DONE' })),
    page: jest.fn().mockResolvedValue({ rows: [task], total: 1 }),
  };
  const audit = { record: jest.fn() };
  const facts = {
    organizationId: jest.fn().mockResolvedValue('org-1'),
    today: jest.fn().mockResolvedValue('2026-05-12'),
    people: jest.fn().mockResolvedValue(new Map()),
  };
  const subjects = {
    namesOf: jest.fn().mockResolvedValue(new Map([['sub-1', { applicationName: 'Claude', planName: 'Team' }]])),
  };
  const runner = { run: jest.fn((fn: (t: DbTx) => Promise<unknown>) => fn({} as DbTx)) };
  const service = new StockIdleTaskService(
    repo as unknown as StockIdleTaskRepo,
    facts as unknown as BudgetFactsService,
    subjects as unknown as StockSubjectService,
    audit as unknown as AuditApi,
    runner as unknown as TransactionRunner,
  );

  return { service, repo, audit };
};

const body = { outcome: 'REASSIGN' as const, note: 'given to a new hire' };

describe('StockIdleTaskService (budget-lite H5, AC-16)', () => {
  it('lets the assignee record the outcome', async () => {
    const { service, repo, audit } = build(task);

    const done = await service.recordOutcome(actor, 'task-1', body);

    expect(done).toMatchObject({
      state: 'DONE',
      outcome: 'REASSIGN',
      note: body.note,
      overdue: false,
      month: '2026-04',
    });
    expect(repo.markDone).toHaveBeenCalledWith(
      expect.anything(),
      'task-1',
      expect.objectContaining({ doneByEmployeeId: 'it-1' }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'STOCK_IDLE_TASK.DONE' }),
    );
  });

  it.each([
    ['no such task', null, StockIdleTaskNotFoundError, 'STOCK_IDLE_TASK.NOT_FOUND'],
    [
      'someone else',
      { ...task, assigneeEmployeeId: 'it-2' },
      StockIdleTaskNotAssigneeError,
      'STOCK_IDLE_TASK.NOT_ASSIGNEE',
    ],
    [
      'already done',
      { ...task, state: 'DONE' as const },
      StockIdleTaskAlreadyDoneError,
      'STOCK_IDLE_TASK.ALREADY_DONE',
    ],
  ])('refuses %s with its code and writes nothing', async (_name, found, errorClass, code) => {
    const { service, repo, audit } = build(found);

    const refusal: unknown = await service.recordOutcome(actor, 'task-1', body).catch((error: unknown) => error);

    expect(refusal).toBeInstanceOf(errorClass);
    expect(toStockIdleTaskApiException(refusal)).toMatchObject({ response: { code } });
    expect(repo.markDone).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('marks an open task past its due day as overdue and narrows mine to the caller', async () => {
    const { service, repo } = build(task);

    const page = await service.list(actor, { mine: true, page: 1, pageSize: 20 });

    expect(repo.page).toHaveBeenCalledWith(expect.objectContaining({ assigneeEmployeeId: 'it-1' }));
    expect(page.items[0]).toMatchObject({
      overdue: true,
      subject: { kind: 'SUBSCRIPTION', id: 'sub-1', applicationName: 'Claude', planName: 'Team' },
    });
  });
});
