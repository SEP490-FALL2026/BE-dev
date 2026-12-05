import type { BusinessDate } from '../../../core/business-date';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type {
  InvoicePeriodKey,
  InvoicePeriodLotSummary,
  InvoicePeriodSource,
  InvoicePeriodState,
  UnpaidInvoicePeriod,
} from './invoice-period-source.types';
import type { InvoiceTaskRecipientService } from './invoice-task-recipient.service';
import type { InvoiceTaskRepo } from './invoice-task.repo';
import { InvoiceTaskSweepService } from './invoice-task-sweep.service';
import type { InvoiceTaskInsertInput, InvoiceTaskRow } from './invoice-task.types';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const IT_A = '00000000-0000-4000-8000-0000000000a1';
const IT_B = '00000000-0000-4000-8000-0000000000a2';
const SUPER_ADMIN = '00000000-0000-4000-8000-000000000099';
const PLAN_K2 = '00000000-0000-4000-8000-000000000201';
const PLAN_K5 = '00000000-0000-4000-8000-000000000205';

const keyOf = (k: InvoicePeriodKey) => `${k.kind}:${k.subjectId}:${k.paymentDate}`;

const subPeriod = (subjectId: string, overrides: Partial<UnpaidInvoicePeriod> = {}): UnpaidInvoicePeriod => ({
  kind: 'SUBSCRIPTION',
  subjectId,
  paymentDate: '2026-12-07',
  planId: PLAN_K2,
  departmentId: null,
  serviceMonth: '2026-12-01',
  months: 1,
  dueDate: '2026-12-11',
  ...overrides,
});

function createHarness(today: BusinessDate = '2026-12-07') {
  let seq = 0;
  const tasks = new Map<string, InvoiceTaskRow>();
  const sentKeys = new Set<string>();
  const sentNotices: Array<{
    recipientEmployeeId: string;
    code: string;
    eventKey: string;
    params: Record<string, unknown>;
  }> = [];
  const auditEvents: Array<{ action: string; actorKind: string; resourceType: string; resourceId: string }> = [];
  let unpaidList: UnpaidInvoicePeriod[] = [];
  let lotList: InvoicePeriodLotSummary[] = [];
  const periodStateMap = new Map<string, InvoicePeriodState>();
  const recipientBySubject = new Map<string, string | null>();
  const planIdBySubject = new Map<string, string | null>();
  let nonWorkingDates = new Set<BusinessDate>();
  let lateInvoiceDays = 95;

  const source: jest.Mocked<InvoicePeriodSource> = {
    unpaidPeriods: jest.fn(() => Promise.resolve(unpaidList)),
    periodStates: jest.fn((keys: readonly InvoicePeriodKey[]) => {
      const res = new Map<string, InvoicePeriodState>();
      for (const k of keys) res.set(keyOf(k), periodStateMap.get(keyOf(k)) ?? 'UNPAID');
      return Promise.resolve(res);
    }),
    listLotsPurchasedSince: jest.fn<Promise<InvoicePeriodLotSummary[]>, [BusinessDate, DbTx?]>(() =>
      Promise.resolve(lotList),
    ),
  };

  const repo = {
    insertIfNone: jest.fn((_tx: DbTx, input: InvoiceTaskInsertInput): Promise<string | null> => {
      const dup = [...tasks.values()].find(
        (t) =>
          t.subjectKind === input.subjectKind && t.subjectId === input.subjectId && t.paymentDate === input.paymentDate,
      );
      if (dup) return Promise.resolve(null);
      seq += 1;
      const id = `00000000-0000-4000-8000-00000000100${seq}`;
      tasks.set(id, { id, ...input, state: 'OPEN', closedReason: null, closedAt: null });
      return Promise.resolve(id);
    }),
    markDone: jest.fn((_tx: DbTx, id: string, reason: 'INVOICED' | 'ENDED', at: Date) => {
      const row = tasks.get(id);
      if (!row || row.state !== 'OPEN') return Promise.resolve(false);
      tasks.set(id, { ...row, state: 'DONE', closedReason: reason, closedAt: at });
      return Promise.resolve(true);
    }),
    reopen: jest.fn((_tx: DbTx, id: string) => {
      const row = tasks.get(id);
      if (!row || row.state !== 'DONE' || row.closedReason !== 'INVOICED') return Promise.resolve(false);
      tasks.set(id, { ...row, state: 'OPEN', closedReason: null, closedAt: null });
      return Promise.resolve(true);
    }),
    listToReconcile: jest.fn(() =>
      Promise.resolve(
        [...tasks.values()].filter((t) => t.state === 'OPEN' || (t.state === 'DONE' && t.closedReason === 'INVOICED')),
      ),
    ),
  };

  const recipients = {
    organizationToday: jest.fn(() => Promise.resolve({ organizationId: ORG_ID, today })),
    superAdminId: jest.fn(() => Promise.resolve(SUPER_ADMIN)),
    recipientsOf: jest.fn((rows: readonly InvoiceTaskRow[]) => {
      const out = new Map<string, string | null>();
      for (const r of rows) {
        out.set(r.id, recipientBySubject.has(r.subjectId) ? (recipientBySubject.get(r.subjectId) ?? null) : IT_A);
      }
      return Promise.resolve(out);
    }),
    planIdsOf: jest.fn((rows: readonly InvoiceTaskRow[]) => {
      const out = new Map<string, string | null>();
      for (const r of rows) out.set(r.id, planIdBySubject.get(r.subjectId) ?? null);
      return Promise.resolve(out);
    }),
  };

  const catalog = {
    findPlanSeatTargets: jest.fn((planIds: readonly string[]) =>
      Promise.resolve(planIds.map((planId) => ({ planId, provisioningType: planId === PLAN_K5 ? 'K5' : 'K2' }))),
    ),
  };
  const operatingParameters = {
    getValue: jest.fn(() => Promise.resolve(lateInvoiceDays)),
    getNonWorkingDates: jest.fn(() => Promise.resolve(nonWorkingDates)),
  };
  const notifications = {
    notifyInApp: jest.fn(
      (
        _tx: DbTx,
        input: { recipientEmployeeId: string; code: string; eventKey: string; params: Record<string, unknown> },
      ) => {
        const dedup = `${input.recipientEmployeeId}:${input.eventKey}`;
        if (sentKeys.has(dedup)) return Promise.resolve(false);
        sentKeys.add(dedup);
        sentNotices.push(input);
        return Promise.resolve(true);
      },
    ),
  };
  const audit = {
    record: jest.fn(
      (_tx: DbTx, event: { action: string; actorKind: string; resourceType: string; resourceId: string }) => {
        auditEvents.push(event);
        return Promise.resolve();
      },
    ),
  };
  const runner: TransactionRunner = {
    run: jest.fn(<T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx)),
  } as unknown as TransactionRunner;

  const service = new InvoiceTaskSweepService(
    source,
    repo as unknown as InvoiceTaskRepo,
    recipients as unknown as InvoiceTaskRecipientService,
    catalog as unknown as CatalogApi,
    operatingParameters as unknown as OperatingParametersApi,
    notifications as unknown as NotificationsApi,
    audit as unknown as AuditApi,
    runner,
  );

  return {
    service,
    tasks,
    sentNotices,
    auditEvents,
    source,
    repo,
    operatingParameters,
    setUnpaid: (list: UnpaidInvoicePeriod[]) => {
      unpaidList = list;
    },
    setLots: (list: InvoicePeriodLotSummary[]) => {
      lotList = list;
    },
    setPeriodState: (key: InvoicePeriodKey, state: InvoicePeriodState) => {
      periodStateMap.set(keyOf(key), state);
    },
    setPlanId: (subjectId: string, planId: string | null) => {
      planIdBySubject.set(subjectId, planId);
    },
    setRecipient: (subjectId: string, employeeId: string | null) => {
      recipientBySubject.set(subjectId, employeeId);
    },
    setNonWorkingDates: (dates: Set<BusinessDate>) => {
      nonWorkingDates = dates;
    },
    setLateInvoiceDays: (days: number) => {
      lateInvoiceDays = days;
    },
  };
}

describe('InvoiceTaskSweepService', () => {
  it('(i)(ii) opens UNPAID K2 period once, sends INVOICE_TASK_OPENED with SYSTEM audit, second sweep is idempotent', async () => {
    const h = createHarness('2026-12-07');
    h.setUnpaid([subPeriod('sub-1')]);

    const r1 = await h.service.sweep(new Date('2026-12-07T03:00:00Z'));
    expect(r1).toEqual({ opened: 1, closed: 0, reopened: 0, told: 1 });
    const task = [...h.tasks.values()][0];
    expect(h.sentNotices).toEqual([
      expect.objectContaining({
        recipientEmployeeId: IT_A,
        code: 'INVOICE_TASK_OPENED',
        eventKey: `invoiceTaskOpened:${task.id}`,
      }),
    ]);
    expect(h.auditEvents).toEqual([
      expect.objectContaining({
        action: 'INVOICE_TASK.OPENED',
        actorKind: 'SYSTEM',
        resourceType: 'INVOICE_TASK',
        resourceId: task.id,
      }),
    ]);

    const r2 = await h.service.sweep(new Date('2026-12-07T04:00:00Z'));
    expect(r2).toEqual({ opened: 0, closed: 0, reopened: 0, told: 0 });
    expect(h.tasks.size).toBe(1);
  });

  it('(iii) sends INVOICE_TASK_UNASSIGNED to Super Admin when no usable recipient exists and keeps task OPEN', async () => {
    const h = createHarness('2026-12-07');
    h.setRecipient('sub-unassigned', null);
    h.setUnpaid([subPeriod('sub-unassigned')]);

    const res = await h.service.sweep();
    expect(res).toEqual({ opened: 1, closed: 0, reopened: 0, told: 1 });
    const task = [...h.tasks.values()][0];
    expect(task.state).toBe('OPEN');
    expect(h.sentNotices).toEqual([
      expect.objectContaining({
        recipientEmployeeId: SUPER_ADMIN,
        code: 'INVOICE_TASK_UNASSIGNED',
        eventKey: `invoiceTaskUnassigned:${task.id}`,
      }),
    ]);
  });

  it('(iv)(v) closes task as DONE INVOICED when COVERED, reopens when UNPAID without resending OPENED to same recipient', async () => {
    const h = createHarness('2026-12-07');
    const key: InvoicePeriodKey = { kind: 'SUBSCRIPTION', subjectId: 'sub-1', paymentDate: '2026-12-07' };
    h.setUnpaid([subPeriod('sub-1')]);
    await h.service.sweep();
    const taskId = [...h.tasks.keys()][0];

    h.setUnpaid([]);
    h.setPeriodState(key, 'COVERED');
    expect(await h.service.sweep()).toEqual({ opened: 0, closed: 1, reopened: 0, told: 0 });
    expect(h.tasks.get(taskId)).toMatchObject({ state: 'DONE', closedReason: 'INVOICED' });
    expect(h.auditEvents.some((e) => e.action === 'INVOICE_TASK.CLOSED' && e.actorKind === 'SYSTEM')).toBe(true);

    h.setPeriodState(key, 'UNPAID');
    expect(await h.service.sweep()).toEqual({ opened: 0, closed: 0, reopened: 1, told: 0 });
    expect(h.tasks.get(taskId)?.state).toBe('OPEN');
    expect(h.auditEvents.some((e) => e.action === 'INVOICE_TASK.REOPENED' && e.actorKind === 'SYSTEM')).toBe(true);
    expect(h.sentNotices).toHaveLength(1);
  });

  it('(vi) closes task as DONE ENDED when periodState is NOT_OWED', async () => {
    const h = createHarness('2026-12-07');
    const key: InvoicePeriodKey = { kind: 'SUBSCRIPTION', subjectId: 'sub-ended', paymentDate: '2026-12-07' };
    h.setUnpaid([subPeriod('sub-ended')]);
    await h.service.sweep();
    const taskId = [...h.tasks.keys()][0];

    h.setUnpaid([]);
    h.setPeriodState(key, 'NOT_OWED');
    expect(await h.service.sweep()).toEqual({ opened: 0, closed: 1, reopened: 0, told: 0 });
    expect(h.tasks.get(taskId)?.closedReason).toBe('ENDED');
  });

  it('(vii)(viii) sends INVOICE_TASK_OVERDUE once per recipient, and notifies new recipient after reassignment', async () => {
    const h = createHarness('2026-12-15');
    h.setUnpaid([subPeriod('sub-late', { paymentDate: '2026-12-01', dueDate: '2026-12-08' })]);

    expect(await h.service.sweep()).toEqual({ opened: 1, closed: 0, reopened: 0, told: 1 });
    const taskId = [...h.tasks.keys()][0];
    expect(h.sentNotices[0]).toEqual(
      expect.objectContaining({
        recipientEmployeeId: IT_A,
        code: 'INVOICE_TASK_OVERDUE',
        eventKey: `invoiceTaskOverdue:${taskId}`,
      }),
    );

    expect((await h.service.sweep()).told).toBe(0);

    h.setRecipient('sub-late', IT_B);
    expect((await h.service.sweep()).told).toBe(1);
    expect(h.sentNotices[1]).toEqual(
      expect.objectContaining({
        recipientEmployeeId: IT_B,
        code: 'INVOICE_TASK_OVERDUE',
        eventKey: `invoiceTaskOverdue:${taskId}`,
      }),
    );
  });

  it('(ix) skips K5 subscriptions while opening K1 requests', async () => {
    const h = createHarness('2026-12-07');
    h.setUnpaid([
      subPeriod('sub-k5', { planId: PLAN_K5 }),
      subPeriod('req-k1', { kind: 'REQUEST', planId: 'plan-k1', departmentId: 'dept-1' }),
    ]);

    expect((await h.service.sweep()).opened).toBe(1);
    expect([...h.tasks.values()][0].subjectKind).toBe('REQUEST');
  });

  it('(x) opens one task for UNPAID K4 lot with dueOn computed using non-working dates past today', async () => {
    const h = createHarness('2026-12-07');
    h.setLateInvoiceDays(95);
    h.setNonWorkingDates(new Set(['2026-12-09']));
    h.setLots([
      {
        id: 'lot-1',
        planId: 'plan-k4',
        purpose: 'STOCK',
        requestId: null,
        responsibleItAdminEmployeeId: IT_A,
        purchasedOn: '2026-12-07',
      },
    ]);

    expect((await h.service.sweep()).opened).toBe(1);
    expect([...h.tasks.values()][0]).toMatchObject({ subjectKind: 'LICENSE_LOT', dueOn: '2026-12-14' });
    expect(h.operatingParameters.getNonWorkingDates).toHaveBeenCalledWith('2026-12-07', '2027-04-21');
  });

  it('(xi) does not open task if period became COVERED inside the opening transaction (R-18)', async () => {
    const h = createHarness('2026-12-07');
    h.setUnpaid([subPeriod('sub-race')]);
    h.source.periodStates.mockImplementation((keys, tx) => {
      const res = new Map<string, InvoicePeriodState>();
      for (const k of keys) res.set(keyOf(k), tx !== undefined ? 'COVERED' : 'UNPAID');
      return Promise.resolve(res);
    });

    expect((await h.service.sweep()).opened).toBe(0);
    expect(h.tasks.size).toBe(0);
  });

  it('(xii) isolates per-task errors and continues processing remaining tasks', async () => {
    const h = createHarness('2026-12-07');
    h.setUnpaid([subPeriod('sub-fail'), subPeriod('sub-ok')]);
    const origInsert = h.repo.insertIfNone.getMockImplementation()!;
    h.repo.insertIfNone.mockImplementation((tx, input) => {
      if (input.subjectId === 'sub-fail') return Promise.reject(new Error('simulated db error'));
      return origInsert(tx, input);
    });

    expect((await h.service.sweep()).opened).toBe(1);
    expect([...h.tasks.values()].map((t) => t.subjectId)).toEqual(['sub-ok']);
  });

  it('(xiii) includes planId in notice params when resolved and omits it when null (F-13)', async () => {
    const h = createHarness('2026-12-07');
    h.setUnpaid([subPeriod('sub-with-plan'), subPeriod('sub-multi-plan')]);
    h.setPlanId('sub-with-plan', PLAN_K2);
    h.setPlanId('sub-multi-plan', null);

    await h.service.sweep();

    const withPlan = h.sentNotices.find((n) => n.params.subjectId === 'sub-with-plan');
    const withoutPlan = h.sentNotices.find((n) => n.params.subjectId === 'sub-multi-plan');
    expect(withPlan?.params.planId).toBe(PLAN_K2);
    expect(withoutPlan?.params).not.toHaveProperty('planId');
  });
});
