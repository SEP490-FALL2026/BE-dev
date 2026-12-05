import { submitLinkOf, toInvoiceTaskWire } from './invoice-task.mapper';
import type { InvoiceTaskRow } from '../invoice-task/invoice-task.types';

const baseRow: InvoiceTaskRow = {
  id: '00000000-0000-4000-8000-000000000100',
  organizationId: '00000000-0000-4000-8000-000000000001',
  subjectKind: 'SUBSCRIPTION',
  subjectId: '00000000-0000-4000-8000-000000000010',
  paymentDate: '2026-12-01',
  dueOn: '2026-12-08',
  state: 'OPEN',
  closedReason: null,
  closedAt: null,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
};

describe('invoice-task.mapper', () => {
  it('builds submitHint.link matching POST /purchase-invoices for all 3 subject kinds', () => {
    expect(submitLinkOf('SUBSCRIPTION', 's-1')).toEqual({ subscriptionId: 's-1' });
    expect(submitLinkOf('REQUEST', 'r-1')).toEqual({ requestId: 'r-1' });
    expect(submitLinkOf('LICENSE_LOT', 'l-1')).toEqual({ licenseLotId: 'l-1' });
  });

  it('maps task row with subject info, assignee, overdue flag, and submitHint', () => {
    const wire = toInvoiceTaskWire(baseRow, {
      today: '2026-12-09',
      subject: {
        planId: 'p-1',
        planName: 'Business',
        applicationName: 'Slack',
        logoUrl: 'https://cdn.example/slack.png',
      },
      assignee: { employeeId: 'emp-1', fullName: 'Nguyen Van A' },
    });

    expect(wire).toEqual({
      id: baseRow.id,
      source: 'SUBSCRIPTION',
      subject: {
        kind: 'SUBSCRIPTION',
        id: baseRow.subjectId,
        planId: 'p-1',
        planName: 'Business',
        applicationName: 'Slack',
        logoUrl: 'https://cdn.example/slack.png',
      },
      paymentDate: '2026-12-01',
      servicePeriodMonth: '2026-12',
      dueOn: '2026-12-08',
      overdue: true,
      state: 'OPEN',
      closedReason: null,
      closedAt: null,
      assignee: { employeeId: 'emp-1', fullName: 'Nguyen Van A' },
      submitHint: { link: { subscriptionId: baseRow.subjectId }, servicePeriodMonth: '2026-12' },
    });
  });

  it('marks DONE tasks as not overdue even when today > dueOn', () => {
    const doneRow: InvoiceTaskRow = {
      ...baseRow,
      state: 'DONE',
      closedReason: 'INVOICED',
      closedAt: new Date('2026-12-07T00:00:00.000Z'),
    };
    const wire = toInvoiceTaskWire(doneRow, { today: '2026-12-15', subject: null, assignee: null });
    expect(wire.overdue).toBe(false);
    expect(wire.closedAt).toBe('2026-12-07T00:00:00.000Z');
  });
});
