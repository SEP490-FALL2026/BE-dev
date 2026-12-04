import type { BusinessDate } from '../../../core/business-date';

export type InvoiceTaskSubjectKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
export type InvoiceTaskState = 'OPEN' | 'DONE';
export type InvoiceTaskClosedReason = 'INVOICED' | 'ENDED';

export interface InvoiceTaskSubjectRef {
  kind: InvoiceTaskSubjectKind;
  id: string;
}

export interface InvoiceTaskRow {
  id: string;
  organizationId: string;
  subjectKind: InvoiceTaskSubjectKind;
  subjectId: string;
  paymentDate: BusinessDate;
  dueOn: BusinessDate;
  state: InvoiceTaskState;
  closedReason: InvoiceTaskClosedReason | null;
  closedAt: Date | null;
  createdAt: Date;
}

export interface InvoiceTaskInsertInput {
  organizationId: string;
  subjectKind: InvoiceTaskSubjectKind;
  subjectId: string;
  paymentDate: BusinessDate;
  dueOn: BusinessDate;
  createdAt: Date;
}

export interface InvoiceTaskPageFilter {
  subjects: readonly InvoiceTaskSubjectRef[] | null;
  state?: InvoiceTaskState;
  overdueOn?: BusinessDate;
  overdue?: boolean;
  source?: InvoiceTaskSubjectKind;
}

export interface InvoiceTaskCounts {
  open: number;
  overdue: number;
}
