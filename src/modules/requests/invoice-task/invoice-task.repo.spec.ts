import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { InvoiceTaskRepo } from './invoice-task.repo';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const SUB_ID = '00000000-0000-4000-8000-000000000010';
const TASK_ID = '00000000-0000-4000-8000-000000000100';

const rawDbRow = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: TASK_ID,
  organizationId: ORG_ID,
  subjectKind: 'SUBSCRIPTION',
  subjectId: SUB_ID,
  paymentDate: new Date('2026-12-01T00:00:00.000Z'),
  dueOn: new Date('2026-12-08T00:00:00.000Z'),
  state: 'OPEN',
  closedReason: null,
  closedAt: null,
  createdAt: new Date('2026-12-01T02:00:00.000Z'),
  updatedAt: new Date('2026-12-01T02:00:00.000Z'),
  ...overrides,
});

function makePrisma() {
  const invoiceTask = {
    updateMany: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
  };
  const prisma = {
    invoiceTask,
    $queryRaw: jest.fn(),
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  return { prisma, invoiceTask };
}

describe('InvoiceTaskRepo', () => {
  it('insertIfNone returns id on first insert and null on duplicate conflict', async () => {
    const { prisma } = makePrisma();
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: TASK_ID }])
        .mockResolvedValueOnce([]),
    } as unknown as DbTx;
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);
    const input = {
      organizationId: ORG_ID,
      subjectKind: 'SUBSCRIPTION' as const,
      subjectId: SUB_ID,
      paymentDate: '2026-12-01',
      dueOn: '2026-12-08',
      createdAt: new Date('2026-12-01T02:00:00.000Z'),
    };

    await expect(repo.insertIfNone(tx, input)).resolves.toBe(TASK_ID);
    await expect(repo.insertIfNone(tx, input)).resolves.toBeNull();
  });

  it('markDone transitions only OPEN tasks and returns false when already DONE', async () => {
    const { prisma, invoiceTask } = makePrisma();
    invoiceTask.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);
    const at = new Date('2026-12-04T09:00:00.000Z');

    await expect(repo.markDone(prisma as unknown as DbTx, TASK_ID, 'INVOICED', at)).resolves.toBe(true);
    await expect(repo.markDone(prisma as unknown as DbTx, TASK_ID, 'INVOICED', at)).resolves.toBe(false);
    expect(invoiceTask.updateMany).toHaveBeenCalledWith({
      where: { id: TASK_ID, state: 'OPEN' },
      data: { state: 'DONE', closedReason: 'INVOICED', closedAt: at, updatedAt: at },
    });
  });

  it('reopen transitions matching DONE closedReason and rejects mismatches (including LICENSE_LOT ENDED)', async () => {
    const { prisma, invoiceTask } = makePrisma();
    invoiceTask.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);

    await expect(repo.reopen(prisma as unknown as DbTx, TASK_ID)).resolves.toBe(true);
    await expect(repo.reopen(prisma as unknown as DbTx, TASK_ID, 'ENDED')).resolves.toBe(true);
    await expect(repo.reopen(prisma as unknown as DbTx, TASK_ID)).resolves.toBe(false);
    expect(invoiceTask.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: TASK_ID, state: 'DONE', closedReason: 'INVOICED' },
      data: { state: 'OPEN', closedReason: null, closedAt: null, updatedAt: expect.any(Date) as unknown },
    });
    expect(invoiceTask.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: TASK_ID, state: 'DONE', closedReason: 'ENDED' },
      data: { state: 'OPEN', closedReason: null, closedAt: null, updatedAt: expect.any(Date) as unknown },
    });
  });

  it('page orders OPEN before DONE, then dueOn asc, then id asc', async () => {
    const { prisma, invoiceTask } = makePrisma();
    const rowOpen = rawDbRow({ id: '00000000-0000-4000-8000-000000000101', state: 'OPEN' });
    const rowDone = rawDbRow({
      id: '00000000-0000-4000-8000-000000000102',
      state: 'DONE',
      closedReason: 'INVOICED',
      closedAt: new Date('2026-12-03T00:00:00.000Z'),
    });
    invoiceTask.findMany.mockResolvedValue([rowOpen, rowDone]);
    invoiceTask.count.mockResolvedValue(2);
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);

    const result = await repo.page({ subjects: null, overdue: true, overdueOn: '2026-12-10' }, 2, 20);

    expect(result.total).toBe(2);
    expect(result.rows.map((r) => r.id)).toEqual([rowOpen.id, rowDone.id]);
    expect(invoiceTask.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ state: 'desc' }, { dueOn: 'asc' }, { id: 'asc' }],
        skip: 20,
        take: 20,
      }),
    );
  });

  it('page filters overdue=true with strict dueOn < overdueOn (today not overdue, yesterday overdue) and overdue=false with gte (M46)', async () => {
    const { prisma, invoiceTask } = makePrisma();
    invoiceTask.findMany.mockResolvedValue([]);
    invoiceTask.count.mockResolvedValue(0);
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);

    await repo.page({ subjects: null, overdue: true, overdueOn: '2026-12-05' }, 1, 20);
    expect(invoiceTask.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ state: 'OPEN', dueOn: { lt: new Date('2026-12-05T00:00:00.000Z') } }],
        },
      }),
    );

    await repo.page({ subjects: null, overdue: false, overdueOn: '2026-12-05' }, 1, 20);
    expect(invoiceTask.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ OR: [{ state: { not: 'OPEN' } }, { dueOn: { gte: new Date('2026-12-05T00:00:00.000Z') } }] }],
        },
      }),
    );
  });

  it('page scopes query to provided subjects grouped by subjectKind with IN (H5 #12, M45)', async () => {
    const { prisma, invoiceTask } = makePrisma();
    invoiceTask.findMany.mockResolvedValue([]);
    invoiceTask.count.mockResolvedValue(0);
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);

    await repo.page({ subjects: [{ kind: 'SUBSCRIPTION', id: SUB_ID }] }, 1, 20);
    expect(invoiceTask.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ subjectKind: 'SUBSCRIPTION', subjectId: { in: [SUB_ID] } }],
        },
      }),
    );

    await repo.listOfSubjects([
      { kind: 'SUBSCRIPTION', id: SUB_ID },
      { kind: 'SUBSCRIPTION', id: 's-2' },
      { kind: 'REQUEST', id: 'r-1' },
      { kind: 'LICENSE_LOT', id: 'l-1' },
    ]);
    expect(invoiceTask.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { subjectKind: 'SUBSCRIPTION', subjectId: { in: [SUB_ID, 's-2'] } },
            { subjectKind: 'REQUEST', subjectId: { in: ['r-1'] } },
            { subjectKind: 'LICENSE_LOT', subjectId: { in: ['l-1'] } },
          ],
        },
      }),
    );
  });

  it('returns empty results without hitting DB when subjects filter is empty array', async () => {
    const { prisma, invoiceTask } = makePrisma();
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);

    await expect(repo.page({ subjects: [] }, 1, 20)).resolves.toEqual({ rows: [], total: 0 });
    await expect(repo.countsForSubjects([], '2026-12-10')).resolves.toEqual({ open: 0, overdue: 0 });
    await expect(repo.listOfSubjects([])).resolves.toEqual([]);
    expect(invoiceTask.findMany).not.toHaveBeenCalled();
    expect(invoiceTask.count).not.toHaveBeenCalled();
  });

  it('countsForSubjects counts open and overdue (dueOn < today) tasks', async () => {
    const { prisma, invoiceTask } = makePrisma();
    invoiceTask.count.mockResolvedValueOnce(5).mockResolvedValueOnce(2);
    const repo = new InvoiceTaskRepo(prisma as unknown as PrismaService);

    const counts = await repo.countsForSubjects([{ kind: 'SUBSCRIPTION', id: SUB_ID }], '2026-12-10');

    expect(counts).toEqual({ open: 5, overdue: 2 });
    expect(invoiceTask.count).toHaveBeenCalledTimes(2);
  });
});
