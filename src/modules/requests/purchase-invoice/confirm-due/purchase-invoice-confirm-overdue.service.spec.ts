import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { PurchaseInvoiceRepo, PurchaseInvoiceRow } from '../purchase-invoice.repo';
import { PurchaseInvoiceConfirmOverdueService } from './purchase-invoice-confirm-overdue.service';

const makeRow = (id: string, submittedAt: Date): PurchaseInvoiceRow =>
  ({
    id,
    organizationId: 'org-1',
    linkKind: 'SUBSCRIPTION',
    state: 'SUBMITTED',
    serviceMonth: new Date('2026-12-01T00:00:00.000Z'),
    submittedAt,
  }) as PurchaseInvoiceRow;

function setup(opts: { recipients?: string[]; rows?: PurchaseInvoiceRow[] } = {}) {
  const sentKeys = new Set<string>();
  const notifyInApp = jest.fn((_tx: DbTx, input: { recipientEmployeeId: string; eventKey: string }) => {
    const key = `${input.recipientEmployeeId}|${input.eventKey}`;
    if (sentKeys.has(key)) return Promise.resolve(false);
    sentKeys.add(key);
    return Promise.resolve(true);
  });
  const findUsableEmployeeIdsHoldingRoles = jest.fn().mockResolvedValue(opts.recipients ?? ['fin-1']);
  const service = new PurchaseInvoiceConfirmOverdueService(
    { run: (fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx) } as unknown as TransactionRunner,
    {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
    {
      getValue: jest.fn().mockResolvedValue(5),
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set<string>()),
    } as unknown as OperatingParametersApi,
    { findUsableEmployeeIdsHoldingRoles } as unknown as IdentityAccessApi,
    { notifyInApp } as unknown as NotificationsApi,
    { listSubmitted: jest.fn().mockResolvedValue(opts.rows ?? []) } as unknown as PurchaseInvoiceRepo,
  );
  return { service, notifyInApp, findUsableEmployeeIdsHoldingRoles };
}

describe('PurchaseInvoiceConfirmOverdueService (B12)', () => {
  const now = new Date('2026-12-11T03:00:00.000Z'); // Fri 2026-12-11 10:00 VN

  it('notifies once per overdue invoice and returns 0 on repeat sweep', async () => {
    const { service, notifyInApp } = setup({
      rows: [
        makeRow('inv-1', new Date('2026-12-03T03:00:00.000Z')), // overdue
        makeRow('inv-2', new Date('2026-12-02T03:00:00.000Z')), // overdue
        makeRow('inv-3', new Date('2026-12-04T03:00:00.000Z')), // due today, not overdue
      ],
    });
    await expect(service.sweep(now)).resolves.toEqual({ told: 2, failed: 0 });
    await expect(service.sweep(now)).resolves.toEqual({ told: 0, failed: 0 });
    expect(notifyInApp).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        code: 'PURCHASE_INVOICE_CONFIRM_OVERDUE',
        eventKey: 'PURCHASE_INVOICE_CONFIRM_OVERDUE:inv-1',
        params: expect.objectContaining({ dueOn: '2026-12-10' }) as Record<string, unknown>,
      }),
    );
  });

  it('skips when no usable Finance recipient exists and notifies once Finance becomes available', async () => {
    const { service, findUsableEmployeeIdsHoldingRoles } = setup({
      recipients: [],
      rows: [makeRow('inv-1', new Date('2026-12-03T03:00:00.000Z'))],
    });
    await expect(service.sweep(now)).resolves.toEqual({ told: 0, failed: 0 });
    findUsableEmployeeIdsHoldingRoles.mockResolvedValueOnce(['fin-1']);
    await expect(service.sweep(now)).resolves.toEqual({ told: 1, failed: 0 });
  });
});
