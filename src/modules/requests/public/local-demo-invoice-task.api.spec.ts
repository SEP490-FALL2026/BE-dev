import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { InvoiceTaskRepo } from '../invoice-task/invoice-task.repo';
import { LocalDemoInvoiceTaskApi } from './local-demo-invoice-task.api';

describe('LocalDemoInvoiceTaskApi', () => {
  it('opens an invoice task on first call and returns false on duplicate key without notifications or audit', async () => {
    const repo = {
      insertIfNone: jest.fn().mockResolvedValueOnce('task-1').mockResolvedValueOnce(null),
    };
    const runner = {
      run: jest.fn(<T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx)),
    } as unknown as TransactionRunner;
    const api = new LocalDemoInvoiceTaskApi(repo as unknown as InvoiceTaskRepo, runner);
    const task = {
      subjectKind: 'SUBSCRIPTION' as const,
      subjectId: 'sub-1',
      paymentDate: '2026-10-20',
      dueOn: '2026-10-26',
    };

    await expect(api.open('org-1', task)).resolves.toBe(true);
    await expect(api.open('org-1', task)).resolves.toBe(false);
    expect(repo.insertIfNone).toHaveBeenCalledTimes(2);
  });
});
