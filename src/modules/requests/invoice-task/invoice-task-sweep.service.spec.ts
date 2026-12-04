import type { BusinessDate } from '../../../core/business-date';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { InvoicePeriodKey, InvoicePeriodSource, InvoicePeriodState, UnpaidInvoicePeriod } from './invoice-period-source.types';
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

function createHarness(today: BusinessDate = '2026-12-07') {
  let seq = 0;
  const tasks = new Map<string, InvoiceTaskRow>();
  const sentKeys = new Set<string>();
  const sentNotices: Array<{ recipientEmployeeId: string; code: string; eventKey: string; params: Record<string, unknown> }> = [];
  const auditEvents: Array<{ action: string; actorKind: string; resourceType: string; resourceId: string; after?: unknown }> = [];

  let unpaidList: UnpaidInvoicePeriod[] = [];
  let lotList: Array<{
    id: string;
    planId: string;
    purpose: string;
    requestId: string | null;
    responsibleItAdminEmployeeId: string | null;
    purchasedOn: BusinessDate;
  }> = [];
  const periodStateMap = new Map<string, InvoicePeriodState>();
  const recipientBySubject = new Map<string, string | null>();
  let nonWorkingDates = new Set<BusinessDate>();
  let lateInvoiceDays = 95;

  const source: jest.Mocked<InvoicePeriodSource> = {
    unpaidPeriods: jest.fn(async () => unpaidList),
    periodStates: jest.fn(async (keys: readonly InvoicePeriodKey[]) => {
      const res = new Map<string, InvoicePeriodState>();
      for (const k of keys) {
        const key = keyOf(k);
        res.set(key, periodStateMap.get(key) ?? 'UNPAID');
      }
      return res;
    }),
    listLotsPurchasedSince: jest.fn(async () => lotList),
  };

  const repo = {
    insertIfNone: jest.fn(async (_tx: DbTx, input: InvoiceTaskInsertInput) => {
      const dup = [...tasks.values()].find(
        (t) =>
          t.subjectKind === input.subjectKind &&
          t.subjectId === input.subjectId &&
          t.paymentDate === input.paymentDate,
      );
      if (dup) return null;
      seq += 1;
      const id = `00000000-0000-4000-8000-00000000100${seq}`;
      tasks.set(id, {
        id,
        organizationId: input.organizationId,
        subjectKind: input.subjectKind,
        subjectId: input.subjectId,
        paymentDate: input.paymentDate,
        dueOn: input.dueOn,
        state: 'OPEN',
        closedReason: null,
        closedAt: null,
        createdAt: input.createdAt,
      });
      return id;
    }),
    markDone: jest.fn(async (_tx: DbTx, id: string, reason: 'INVOICED' | 'ENDED', at: Date) => {
      const row = tasks.get(id);
      if (!row || row.state !== 'OPEN') return false;
      tasks.set(id, { ...row, state: 'DONE', closedReason: reason, closedAt: at });
      return true;
    }),
    reopen: jest.fn(async (_tx: DbTx, id: string) => {
      const row = tasks.get(id);
      if (!row || row.state !== 'DONE' || row.closedReason !== 'INVOICED') return false;
      tasks.set(id, { ...row, state: 'OPEN', closedReason: null, closedAt: null });
      return true;
    }),
    listToReconcile: jest.fn(async () =>
      [...tasks.values()].filter((t) => t.state === 'OPEN' || (t.state === 'DONE' && t.closedReason === 'INVOICED')),
    ),
  };

  const recipients = {
    recipientsOf: jest.fn(async (rows: readonly InvoiceTaskRow[]) => {
      const out = new Map<string, string | null>();
      for (const r of rows) {
        out.set(r.id, recipientBySubject.has(r.subjectId) ? (recipientBySubject.get(r.subjectId) ?? null) : IT_A);
      }
      return out;
    }),
  };

  const catalog = {
    findPlanSeatTargets: jest.fn(async (planIds: readonly string[]) =>
      planIds.map((planId) => ({
        planId,
        provisioningType: planId === PLAN_K5 ? 'K5' : 'K2',
      })),
    ),
  };

  const organization = {
    getOrganization: jest.fn(async () => ({ id: ORG_ID, timeZone: 'Asia/Ho_Chi_Minh' })),
    businessToday: jest.fn(async () => today),
  };

  const operatingParameters = {
    getValue: jest.fn(async () => lateInvoiceDays),
    getNonWorkingDates: jest.fn(async () => nonWorkingDates),
  };

  const identity = {
    findUsableSuperAdminEmployeeId: jest.fn(async () => SUPER_ADMIN),
  };

  const notifications = {
    notifyInApp: jest.fn(async (_tx: DbTx, input: { recipientEmployeeId: string; code: string; eventKey: string; params: Record<string, unknown> }) => {
      const dedup = `${input.recipientEmployeeId}:${input.eventKey}`;
      if (sentKeys.has(dedup)) return false;
      sentKeys.add(dedup);
      sentNotices.push(input);
      return true;
    }),
  };

  const audit = {
    record: jest.fn(async (_tx: DbTx, event: { action: string; actorKind: string; resourceType: string; resourceId: string; after?: unknown }) => {
      auditEvents.push(event);
    }),
  };

  const runner: TransactionRunner = {
    run: jest.fn(async <T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx)),
  } as unknown as TransactionRunner;

  const service = new InvoiceTaskSweepService(
    source,
    repo as unknown as InvoiceTaskRepo,
    recipients as unknown as InvoiceTaskRecipientService,
    catalog as unknown as CatalogApi,
    organization as unknown as OrganizationReadApi,
    operatingParameters as unknown as OperatingParametersApi,
    identity as unknown as IdentityAccessApi,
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
    recipients,
    operatingParameters,
    setUnpaid: (list: UnpaidInvoicePeriod[]) => {
      unpaidList = list;
    },
    setLots: (list: typeof lotList) => {
      lotList = list;
    },
    setPeriodState: (key: InvoicePeriodKey, state: InvoicePeriodState) => {
      periodStateMap.set(keyOf(key), state);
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
    h.setUnpaid([
      {
        kind: 'SUBSCRIPTION',
        subjectId: 'sub-1',
        paymentDate: '2026-12-07',
        planId: PLAN_K2,
        departmentId: null,
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-11',
      },
    ]);

    const r1 = await h.service.sweep(new Date('2026-12-07T03:00:00Z'));
    expect(r1).toEqual({ opened: 1, closed: 0, reopened: 0, told: 1 });
    expect(h.tasks.size).toBe(1);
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
    h.setUnpaid([
      {
        kind: 'SUBSCRIPTION',
        subjectId: 'sub-unassigned',
        paymentDate: '2026-12-07',
        planId: PLAN_K2,
        departmentId: null,
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-11',
      },
    ]);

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
    h.setUnpaid([
      { ...key, kind: 'SUBSCRIPTION', planId: PLAN_K2, departmentId: null, serviceMonth: '2026-12-01', months: 1, dueDate: '2026-12-11' },
    ]);

    await h.service.sweep();
    const taskId = [...h.tasks.keys()][0];

    // Now COVERED -> closes DONE INVOICED
    h.setUnpaid([]);
    h.setPeriodState(key, 'COVERED');
    const rClose = await h.service.sweep();
    expect(rClose).toEqual({ opened: 0, closed: 1, reopened: 0, told: 0 });
    expect(h.tasks.get(taskId)?.state).toBe('DONE');
    expect(h.tasks.get(taskId)?.closedReason).toBe('INVOICED');
    expect(h.auditEvents.some((e) => e.action === 'INVOICE_TASK.CLOSED' && e.actorKind === 'SYSTEM')).toBe(true);

    // Invoice returned -> UNPAID -> reopens, OPENED is NOT resent to IT_A
    h.setPeriodState(key, 'UNPAID');
    const rReopen = await h.service.sweep();
    expect(rReopen).toEqual({ opened: 0, closed: 0, reopened: 1, told: 0 });
    expect(h.tasks.get(taskId)?.state).toBe('OPEN');
    expect(h.auditEvents.some((e) => e.action === 'INVOICE_TASK.REOPENED' && e.actorKind === 'SYSTEM')).toBe(true);
    expect(h.sentNotices).toHaveLength(1);
  });

  it('(vi) closes task as DONE ENDED when periodState is NOT_OWED', async () => {
    const h = createHarness('2026-12-07');
    const key: InvoicePeriodKey = { kind: 'SUBSCRIPTION', subjectId: 'sub-ended', paymentDate: '2026-12-07' };
    h.setUnpaid([
      { ...key, kind: 'SUBSCRIPTION', planId: PLAN_K2, departmentId: null, serviceMonth: '2026-12-01', months: 1, dueDate: '2026-12-11' },
    ]);
    await h.service.sweep();
    const taskId = [...h.tasks.keys()][0];

    h.setUnpaid([]);
    h.setPeriodState(key, 'NOT_OWED');
    const res = await h.service.sweep();
    expect(res).toEqual({ opened: 0, closed: 1, reopened: 0, told: 0 });
    expect(h.tasks.get(taskId)?.closedReason).toBe('ENDED');
  });

  it('(vii)(viii) sends INVOICE_TASK_OVERDUE once per recipient, and notifies new recipient after reassignment', async () => {
    const h = createHarness('2026-12-15');
    h.setUnpaid([
      {
        kind: 'SUBSCRIPTION',
        subjectId: 'sub-late',
        paymentDate: '2026-12-01',
        planId: PLAN_K2,
        departmentId: null,
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-08',
      },
    ]);

    const r1 = await h.service.sweep();
    expect(r1).toEqual({ opened: 1, closed: 0, reopened: 0, told: 1 });
    const taskId = [...h.tasks.keys()][0];
    expect(h.sentNotices[0]).toEqual(
      expect.objectContaining({
        recipientEmployeeId: IT_A,
        code: 'INVOICE_TASK_OVERDUE',
        eventKey: `invoiceTaskOverdue:${taskId}`,
      }),
    );

    // Same recipient on next sweep -> no duplicate
    const r2 = await h.service.sweep();
    expect(r2.told).toBe(0);

    // Reassigned to IT_B -> IT_B receives OVERDUE
    h.setRecipient('sub-late', IT_B);
    const r3 = await h.service.sweep();
    expect(r3.told).toBe(1);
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
      {
        kind: 'SUBSCRIPTION',
        subjectId: 'sub-k5',
        paymentDate: '2026-12-07',
        planId: PLAN_K5,
        departmentId: null,
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-11',
      },
      {
        kind: 'REQUEST',
        subjectId: 'req-k1',
        paymentDate: '2026-12-07',
        planId: 'plan-k1',
        departmentId: 'dept-1',
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-11',
      },
    ]);

    const res = await h.service.sweep();
    expect(res.opened).toBe(1);
    expect([...h.tasks.values()][0].subjectKind).toBe('REQUEST');
  });

  it('(x) opens one task for UNPAID K4 lot with dueOn computed using non-working dates past today', async () => {
    const h = createHarness('2026-12-07');
    h.setLateInvoiceDays(95);
    // 2026-12-09 (Wed) is a holiday after today 2026-12-07 -> 5th working day from Mon 2026-12-07 is Mon 2026-12-14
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

    const res = await h.service.sweep();
    expect(res.opened).toBe(1);
    const task = [...h.tasks.values()][0];
    expect(task.subjectKind).toBe('LICENSE_LOT');
    expect(task.dueOn).toBe('2026-12-14');
    // Window extends past today: addDays('2026-12-07', max(95, 92) + 40) = addDays('2026-12-07', 135) = '2027-04-21'
    expect(h.operatingParameters.getNonWorkingDates).toHaveBeenCalledWith('2026-12-07', '2027-04-21');
  });

  it('(xi) does not open task if period became COVERED inside the opening transaction (R-18)', async () => {
    const h = createHarness('2026-12-07');
    const key: InvoicePeriodKey = { kind: 'SUBSCRIPTION', subjectId: 'sub-race', paymentDate: '2026-12-07' };
    h.setUnpaid([
      { ...key, kind: 'SUBSCRIPTION', planId: PLAN_K2, departmentId: null, serviceMonth: '2026-12-01', months: 1, dueDate: '2026-12-11' },
    ]);
    h.source.periodStates.mockImplementation(async (keys, tx) => {
      const res = new Map<string, InvoicePeriodState>();
      for (const k of keys) {
        // Inside transaction (tx defined), invoice just committed -> COVERED
        res.set(keyOf(k), tx !== undefined ? 'COVERED' : 'UNPAID');
      }
      return res;
    });

    const res = await h.service.sweep();
    expect(res.opened).toBe(0);
    expect(h.tasks.size).toBe(0);
  });

  it('(xii) isolates per-task errors and continues processing remaining tasks', async () => {
    const h = createHarness('2026-12-07');
    h.setUnpaid([
      {
        kind: 'SUBSCRIPTION',
        subjectId: 'sub-fail',
        paymentDate: '2026-12-07',
        planId: PLAN_K2,
        departmentId: null,
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-11',
      },
      {
        kind: 'SUBSCRIPTION',
        subjectId: 'sub-ok',
        paymentDate: '2026-12-07',
        planId: PLAN_K2,
        departmentId: null,
        serviceMonth: '2026-12-01',
        months: 1,
        dueDate: '2026-12-11',
      },
    ]);
    const origInsert = h.repo.insertIfNone.getMockImplementation()!;
    h.repo.insertIfNone.mockImplementation(async (tx, input) => {
      if (input.subjectId === 'sub-fail') throw new Error('simulated db error');
      return origInsert(tx, input);
    });

    const res = await h.service.sweep();
    expect(res.opened).toBe(1);
    expect([...h.tasks.values()].map((t) => t.subjectId)).toEqual(['sub-ok']);
  });
});
