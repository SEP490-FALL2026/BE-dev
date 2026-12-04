import type { BusinessDate } from '../../../core/business-date';
import { isOverdue } from '../invoice-task/invoice-task.policy';
import type { InvoiceTaskRow, InvoiceTaskSubjectKind } from '../invoice-task/invoice-task.types';

export interface InvoiceTaskSubjectMeta {
  planId: string | null;
  planName: string | null;
  applicationName: string | null;
  logoUrl: string | null;
}

export interface InvoiceTaskAssigneeWire {
  employeeId: string;
  fullName: string;
}

export interface InvoiceTaskSubmitLink {
  subscriptionId?: string;
  requestId?: string;
  licenseLotId?: string;
}

export interface InvoiceTaskWire {
  id: string;
  source: InvoiceTaskSubjectKind;
  subject: {
    kind: InvoiceTaskSubjectKind;
    id: string;
    planId: string | null;
    planName: string | null;
    applicationName: string | null;
    logoUrl: string | null;
  };
  paymentDate: BusinessDate;
  servicePeriodMonth: string;
  dueOn: BusinessDate;
  overdue: boolean;
  state: 'OPEN' | 'DONE';
  closedReason: 'INVOICED' | 'ENDED' | null;
  closedAt: string | null;
  assignee: InvoiceTaskAssigneeWire | null;
  submitHint: {
    link: InvoiceTaskSubmitLink;
    servicePeriodMonth: string;
  };
}

export interface InvoiceTaskDetailWire extends InvoiceTaskWire {
  createdAt: string;
}

export function submitLinkOf(kind: InvoiceTaskSubjectKind, id: string): InvoiceTaskSubmitLink {
  if (kind === 'SUBSCRIPTION') return { subscriptionId: id };
  if (kind === 'REQUEST') return { requestId: id };
  return { licenseLotId: id };
}

export function toInvoiceTaskWire(
  row: InvoiceTaskRow,
  context: {
    today: BusinessDate;
    subject: InvoiceTaskSubjectMeta | null;
    assignee: InvoiceTaskAssigneeWire | null;
  },
): InvoiceTaskWire {
  const servicePeriodMonth = row.paymentDate.slice(0, 7);
  return {
    id: row.id,
    source: row.subjectKind,
    subject: {
      kind: row.subjectKind,
      id: row.subjectId,
      planId: context.subject?.planId ?? null,
      planName: context.subject?.planName ?? null,
      applicationName: context.subject?.applicationName ?? null,
      logoUrl: context.subject?.logoUrl ?? null,
    },
    paymentDate: row.paymentDate,
    servicePeriodMonth,
    dueOn: row.dueOn,
    overdue: row.state === 'OPEN' && isOverdue(row.dueOn, context.today),
    state: row.state,
    closedReason: row.closedReason,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    assignee: context.assignee,
    submitHint: {
      link: submitLinkOf(row.subjectKind, row.subjectId),
      servicePeriodMonth,
    },
  };
}
