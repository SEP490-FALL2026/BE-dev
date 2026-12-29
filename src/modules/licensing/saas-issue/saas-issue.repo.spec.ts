import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { SaasIssueActingService } from './acting/saas-issue-acting.service';
import type { SaasIssueFactsRepo } from './saas-issue-facts.repo';
import { SaasIssueNotifier } from './saas-issue-notifier.service';
import { type EntryRecord, type SaasIssueRecord, SaasIssueRepo } from './saas-issue.repo';
import { SaasIssueSweepService } from './saas-issue-sweep.service';

describe('SaasIssueRepo', () => {
  it('lists unassigned NEW issues with composite cursor pagination ordered by createdAt asc, id asc', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { saasIssue: { findMany } } as unknown as PrismaService;
    const repo = new SaasIssueRepo(prisma);

    await repo.listUnassigned(200);
    expect(findMany).toHaveBeenNthCalledWith(1, {
      where: { state: 'NEW', assignedItAdminEmployeeId: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 200,
    });

    const cursorDate = new Date('2026-11-02T08:00:00Z');
    await repo.listUnassigned(200, { createdAt: cursorDate, id: 'issue-200' });
    expect(findMany).toHaveBeenNthCalledWith(2, {
      where: {
        state: 'NEW',
        assignedItAdminEmployeeId: null,
        OR: [{ createdAt: { gt: cursorDate } }, { createdAt: cursorDate, id: { gt: 'issue-200' } }],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 200,
    });
  });
});

const baseIssue = (overrides: Partial<SaasIssueRecord> = {}): SaasIssueRecord => ({
  id: 'issue-1',
  code: 'BM11-2026-000001',
  organizationId: 'org-1',
  reporterEmployeeId: 'emp-1',
  assignmentId: 'assign-1',
  grantTaskId: null,
  category: 'NO_ACCESS',
  impact: 'UNUSABLE',
  description: 'Cannot sign in',
  occurredAt: new Date('2026-11-02T07:00:00Z'),
  state: 'NEW',
  assignedItAdminEmployeeId: null,
  assignedByFallback: false,
  responseDueOn: '2026-11-03',
  responseOverdueNoticedAt: null,
  resolution: null,
  vendorTicketRef: null,
  duplicateOfId: null,
  duplicateReason: null,
  linkedWork: null,
  resolvedAt: null,
  reopenUntil: null,
  closedAt: null,
  reopenCount: 0,
  createdAt: new Date('2026-11-02T08:00:00Z'),
  updatedAt: new Date('2026-11-02T08:00:00Z'),
  ...overrides,
});

function createAutoCloseHarness(opts: {
  today?: string;
  openIssues: SaasIssueRecord[];
  employees: Record<string, { id: string; status: 'ACTIVE' | 'TERMINATED' }>;
  assignments: Record<string, { validUntil: string | null; cancelledAt: Date | null }>;
}) {
  const tx = {} as DbTx;
  const runner = { run: jest.fn((fn: (t: DbTx) => Promise<unknown>) => fn(tx)) } as unknown as TransactionRunner;
  const store = new Map(opts.openIssues.map((i) => [i.id, { ...i }]));
  const entries: EntryRecord[] = [];
  let entrySeq = 0;
  const notifyInApp = jest.fn<Promise<void>, [DbTx, Record<string, unknown>]>().mockResolvedValue(undefined);
  const notifier = new SaasIssueNotifier(
    { notifyInApp } as unknown as NotificationsApi,
    { getPlanSummaries: jest.fn().mockResolvedValue([]) } as unknown as CatalogApi,
  );
  const auditRecord = jest.fn().mockResolvedValue(undefined);
  const today = opts.today ?? '2026-12-06';

  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue(today),
    workDepartmentsOf: jest.fn().mockResolvedValue(new Map()),
    itAdminsActingFor: jest.fn().mockResolvedValue(new Map()),
    getEmployees: jest.fn((ids: string[]) => Promise.resolve(ids.flatMap((id) => opts.employees[id] ?? []))),
    getEmployee: jest.fn((id: string) => Promise.resolve(opts.employees[id] ?? null)),
  } as unknown as OrganizationReadApi;
  const identity = {
    findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set()),
    findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue(null),
  } as unknown as IdentityAccessApi;
  const service = new SaasIssueSweepService(
    runner,
    organizationReads,
    identity,
    new SaasIssueActingService(organizationReads, identity),
    {
      listUnassigned: jest.fn().mockResolvedValue([]),
      assignUnassigned: jest.fn(),
      listLapsed: jest.fn().mockResolvedValue([]),
      listOverdueUnnoticed: jest.fn().mockResolvedValue([]),
      listOpen: jest.fn((_limit: number, after?: { createdAt: Date; id: string } | null) =>
        Promise.resolve(after ? [] : [...store.values()].filter((i) => !['CLOSED', 'DUPLICATE'].includes(i.state))),
      ),
      lock: jest.fn((_tx: unknown, id: string) => Promise.resolve(store.get(id) ?? null)),
      update: jest.fn((_tx: unknown, id: string, patch: Partial<SaasIssueRecord>) => {
        const next = { ...store.get(id)!, ...patch };
        store.set(id, next);
        return Promise.resolve(next);
      }),
      insertEntry: jest.fn((_tx: unknown, input: Omit<EntryRecord, 'id' | 'createdAt'>) => {
        entrySeq += 1;
        const entry: EntryRecord = { id: `entry-${entrySeq}`, createdAt: new Date(), ...input };
        entries.push(entry);
        return Promise.resolve(entry);
      }),
      markOverdueNoticed: jest.fn().mockResolvedValue(false),
    } as unknown as SaasIssueRepo,
    {
      planIdsOf: jest.fn().mockResolvedValue(new Map()),
      assignmentEndingsOf: jest.fn((ids: string[]) =>
        Promise.resolve(new Map(ids.flatMap((id) => (opts.assignments[id] ? [[id, opts.assignments[id]]] : [])))),
      ),
      assignmentFacts: jest.fn((_tx: unknown, id: string) => {
        const a = opts.assignments[id];
        return Promise.resolve(
          a
            ? {
                assignment: {
                  employeeId: 'emp-1',
                  kind: 'PERSONAL',
                  failedAt: null,
                  cancelledAt: a.cancelledAt,
                  validUntil: a.validUntil,
                },
                planId: 'plan-1',
                grantTaskId: null,
              }
            : null,
        );
      }),
    } as unknown as SaasIssueFactsRepo,
    { record: auditRecord } as unknown as AuditApi,
    notifier,
  );

  return { service, store, entries, notifyInApp, auditRecord };
}

describe('SaasIssueSweepService — Task 2 (QĐ-108h): auto-close open issues when right ended or reporter left', () => {
  it('VD-5: NEW issue whose K2 assignment ended (valid_until <= today) is auto-closed, records SYSTEM transition, and notifies assigned IT Admin with RIGHT_ENDED (not reporter)', async () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const h = createAutoCloseHarness({
      today: '2026-12-06',
      openIssues: [baseIssue({ id: 'iss-vd5', state: 'NEW', assignedItAdminEmployeeId: 'it-1' })],
      employees: { 'emp-1': { id: 'emp-1', status: 'ACTIVE' } },
      assignments: { 'assign-1': { validUntil: '2026-12-06', cancelledAt: null } },
    });

    const result = await h.service.run(now);

    expect(result.closed).toBe(1);
    expect(h.store.get('iss-vd5')).toMatchObject({ state: 'CLOSED', closedAt: now, resolution: 'Quyền đã kết thúc' });
    expect(h.entries).toEqual([
      expect.objectContaining({
        issueId: 'iss-vd5',
        kind: 'TRANSITION',
        authorEmployeeId: null,
        authorRole: 'SYSTEM',
        fromState: 'NEW',
        toState: 'CLOSED',
      }),
    ]);
    expect(h.notifyInApp).toHaveBeenCalledTimes(1);
    expect(h.notifyInApp.mock.calls[0]?.[1]).toMatchObject({
      recipientEmployeeId: 'it-1',
      code: 'SAAS_ISSUE_STATE_CHANGED',
      eventKey: 'SAAS_ISSUE_STATE_CHANGED:entry-1',
      params: { issueId: 'iss-vd5', fromState: 'NEW', toState: 'CLOSED', trigger: 'RIGHT_ENDED' },
    });
    expect(h.auditRecord).not.toHaveBeenCalled();
  });

  it('VD-6: IN_PROGRESS issue whose reporter is TERMINATED is auto-closed with resolution "Người báo đã nghỉ việc" and trigger REPORTER_LEFT', async () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const h = createAutoCloseHarness({
      today: '2026-12-06',
      openIssues: [baseIssue({ id: 'iss-vd6', state: 'IN_PROGRESS', assignedItAdminEmployeeId: 'it-1' })],
      employees: { 'emp-1': { id: 'emp-1', status: 'TERMINATED' } },
      assignments: { 'assign-1': { validUntil: '2026-12-06', cancelledAt: null } },
    });

    const result = await h.service.run(now);

    expect(result.closed).toBe(1);
    expect(h.store.get('iss-vd6')).toMatchObject({
      state: 'CLOSED',
      closedAt: now,
      resolution: 'Người báo đã nghỉ việc',
    });
    expect(h.notifyInApp).toHaveBeenCalledTimes(1);
    expect(h.notifyInApp.mock.calls[0]?.[1]).toMatchObject({
      recipientEmployeeId: 'it-1',
      code: 'SAAS_ISSUE_STATE_CHANGED',
      params: { fromState: 'IN_PROGRESS', toState: 'CLOSED', trigger: 'REPORTER_LEFT' },
    });
  });

  it('VD-7: WAITING_PROVIDER issue with valid assignment and ACTIVE reporter stays untouched', async () => {
    const h = createAutoCloseHarness({
      today: '2026-12-06',
      openIssues: [baseIssue({ id: 'iss-vd7', state: 'WAITING_PROVIDER', assignedItAdminEmployeeId: 'it-1' })],
      employees: { 'emp-1': { id: 'emp-1', status: 'ACTIVE' } },
      assignments: { 'assign-1': { validUntil: '2026-12-31', cancelledAt: null } },
    });

    const result = await h.service.run(new Date('2026-12-06T10:00:00Z'));

    expect(result.closed).toBe(0);
    expect(h.store.get('iss-vd7')?.state).toBe('WAITING_PROVIDER');
    expect(h.entries).toHaveLength(0);
    expect(h.notifyInApp).not.toHaveBeenCalled();
  });

  it('VD-8: RESOLVED issue whose right ended is not touched by the new pass', async () => {
    const h = createAutoCloseHarness({
      today: '2026-12-06',
      openIssues: [
        baseIssue({
          id: 'iss-vd8',
          state: 'RESOLVED',
          assignedItAdminEmployeeId: 'it-1',
          reopenUntil: '2026-12-12',
          resolution: 'Fixed by IT',
        }),
      ],
      employees: { 'emp-1': { id: 'emp-1', status: 'ACTIVE' } },
      assignments: { 'assign-1': { validUntil: '2026-12-01', cancelledAt: null } },
    });

    const result = await h.service.run(new Date('2026-12-06T10:00:00Z'));

    expect(result.closed).toBe(0);
    expect(h.store.get('iss-vd8')).toMatchObject({ state: 'RESOLVED', resolution: 'Fixed by IT' });
    expect(h.entries).toHaveLength(0);
    expect(h.notifyInApp).not.toHaveBeenCalled();
  });

  it('VD-9: unassigned NEW issue whose right ended is still auto-closed without notification or error', async () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const h = createAutoCloseHarness({
      today: '2026-12-06',
      openIssues: [baseIssue({ id: 'iss-vd9', state: 'NEW', assignedItAdminEmployeeId: null })],
      employees: { 'emp-1': { id: 'emp-1', status: 'ACTIVE' } },
      assignments: { 'assign-1': { validUntil: null, cancelledAt: new Date('2026-12-05T00:00:00Z') } },
    });

    const result = await h.service.run(now);

    expect(result.closed).toBe(1);
    expect(h.store.get('iss-vd9')).toMatchObject({ state: 'CLOSED', closedAt: now, resolution: 'Quyền đã kết thúc' });
    expect(h.notifyInApp).not.toHaveBeenCalled();
  });

  it('VD-10: running sweep twice in a row changes nothing and sends no duplicate notification on second run', async () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const h = createAutoCloseHarness({
      today: '2026-12-06',
      openIssues: [baseIssue({ id: 'iss-vd10', state: 'NEW', assignedItAdminEmployeeId: 'it-1' })],
      employees: { 'emp-1': { id: 'emp-1', status: 'ACTIVE' } },
      assignments: { 'assign-1': { validUntil: '2026-12-06', cancelledAt: null } },
    });

    const first = await h.service.run(now);
    const second = await h.service.run(now);

    expect(first.closed).toBe(1);
    expect(second.closed).toBe(0);
    expect(h.entries).toHaveLength(1);
    expect(h.notifyInApp).toHaveBeenCalledTimes(1);
  });
});
