import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { InvoiceTaskRepo } from '../invoice-task/invoice-task.repo';
import type { InvoiceTaskSubjectKind } from '../invoice-task/invoice-task.types';

export interface LocalDemoInvoiceTaskInput {
  subjectKind: InvoiceTaskSubjectKind;
  subjectId: string;
  paymentDate: string;
  dueOn: string;
}

/**
 * Local demo seed facade to open a periodic invoice task idempotently without notifications or audit (SPEC S1.4, HĐ-3).
 * Exported only by `RequestsLocalSeedFacadeModule` (never mounted in API or worker).
 */
@Injectable()
export class LocalDemoInvoiceTaskApi {
  constructor(
    private readonly repo: InvoiceTaskRepo,
    private readonly runner: TransactionRunner,
  ) {}

  async open(organizationId: string, task: LocalDemoInvoiceTaskInput): Promise<boolean> {
    const id = await this.runner.run((tx) =>
      this.repo.insertIfNone(tx, {
        organizationId,
        subjectKind: task.subjectKind,
        subjectId: task.subjectId,
        paymentDate: task.paymentDate,
        dueOn: task.dueOn,
        createdAt: new Date(),
      }),
    );

    return id !== null;
  }
}
