import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import {
  INVOICE_PERIOD_SOURCE,
  type InvoicePeriodKey,
  type InvoicePeriodSource,
} from './invoice-period-source.types';
import { nextState } from './invoice-task.policy';
import { InvoiceTaskRepo } from './invoice-task.repo';
import type { InvoiceTaskRow, InvoiceTaskSubjectRef } from './invoice-task.types';

/** Structural subset of PurchaseInvoiceRow so invoice-task stays L0 without importing L3 purchase-invoice. */
export interface ReconcileInvoiceRow {
  id: string;
  linkKind: string;
  subscriptionId: string | null;
  requestId: string | null;
  licenseLotId: string | null;
  seatPurchaseId: string | null;
}

const periodKeyOf = (key: InvoicePeriodKey): string => `${key.kind}:${key.subjectId}:${key.paymentDate}`;

/**
 * Reconciles invoice tasks in the same transaction when a purchase invoice is submitted or returned (SPEC S1.4, HĐ-2).
 * Errors propagate so the enclosing invoice transaction rolls back.
 */
@Injectable()
export class InvoiceTaskReconcileService {
  constructor(
    @Inject(INVOICE_PERIOD_SOURCE) private readonly source: InvoicePeriodSource,
    private readonly repo: InvoiceTaskRepo,
    private readonly lots: LicenseLotApi,
    private readonly audit: AuditApi,
  ) {}

  async afterInvoiceChanged(tx: DbTx, row: ReconcileInvoiceRow, actor: AuthenticatedPrincipal): Promise<void> {
    if (row.seatPurchaseId !== null) return;

    const subjects = await this.subjectsOf(tx, row);
    if (subjects.length === 0) return;

    const tasks = (await this.repo.listOfSubjects(subjects, tx)).filter(
      (t) => t.state === 'OPEN' || (t.state === 'DONE' && t.closedReason === 'INVOICED'),
    );
    if (tasks.length === 0) return;

    const keys: InvoicePeriodKey[] = tasks.map((t) => ({
      kind: t.subjectKind,
      subjectId: t.subjectId,
      paymentDate: t.paymentDate,
    }));
    const states = await this.source.periodStates(keys, tx);
    const now = new Date();

    for (const task of tasks) {
      const periodState = states.get(
        periodKeyOf({ kind: task.subjectKind, subjectId: task.subjectId, paymentDate: task.paymentDate }),
      );
      if (periodState === undefined) continue;
      await this.applyOne(tx, task, periodState, row.id, actor, now);
    }
  }

  private async subjectsOf(tx: DbTx, row: ReconcileInvoiceRow): Promise<InvoiceTaskSubjectRef[]> {
    const subjects: InvoiceTaskSubjectRef[] = [];
    if (row.linkKind === 'SUBSCRIPTION' && row.subscriptionId !== null) {
      subjects.push({ kind: 'SUBSCRIPTION', id: row.subscriptionId });
    } else if (row.linkKind === 'REQUEST' && row.requestId !== null) {
      subjects.push({ kind: 'REQUEST', id: row.requestId });
      const lot = await this.lots.findLotOfRequest(row.requestId, tx);
      if (lot !== null) subjects.push({ kind: 'LICENSE_LOT', id: lot.id });
    } else if (row.linkKind === 'LICENSE_LOT' && row.licenseLotId !== null) {
      subjects.push({ kind: 'LICENSE_LOT', id: row.licenseLotId });
    }
    return subjects;
  }

  private async applyOne(
    tx: DbTx,
    task: InvoiceTaskRow,
    periodState: 'COVERED' | 'UNPAID' | 'NOT_OWED',
    purchaseInvoiceId: string,
    actor: AuthenticatedPrincipal,
    now: Date,
  ): Promise<void> {
    const transition = nextState(task, periodState);
    if (transition === 'KEEP') return;

    if (transition === 'REOPEN') {
      if (await this.repo.reopen(tx, task.id)) {
        await this.audit.record(tx, {
          organizationId: task.organizationId,
          actorKind: 'USER',
          actorAppUserId: actor.appUserId,
          actorRoles: actor.roles,
          action: 'INVOICE_TASK.REOPENED',
          resourceType: 'INVOICE_TASK',
          resourceId: task.id,
          before: { state: 'DONE', closedReason: 'INVOICED' },
          after: { state: 'OPEN', purchaseInvoiceId },
          correlationId: randomUUID(),
          occurredAt: now,
        });
      }
      return;
    }

    const reason = transition === 'CLOSE_INVOICED' ? 'INVOICED' : 'ENDED';
    if (await this.repo.markDone(tx, task.id, reason, now)) {
      await this.audit.record(tx, {
        organizationId: task.organizationId,
        actorKind: 'USER',
        actorAppUserId: actor.appUserId,
        actorRoles: actor.roles,
        action: 'INVOICE_TASK.CLOSED',
        resourceType: 'INVOICE_TASK',
        resourceId: task.id,
        before: { state: 'OPEN' },
        after: { state: 'DONE', closedReason: reason, purchaseInvoiceId },
        correlationId: randomUUID(),
        occurredAt: now,
      });
    }
  }
}
