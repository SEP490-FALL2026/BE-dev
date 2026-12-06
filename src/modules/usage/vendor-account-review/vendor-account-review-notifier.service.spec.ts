import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { VendorAccountReviewNotifier } from './vendor-account-review-notifier.service';

interface NoticeCall {
  organizationId: string;
  recipientEmployeeId: string;
  code: string;
  subject: null;
  params: Record<string, unknown>;
  eventKey: string;
}

function harness(options: { responsible?: string | null; usableIds?: string[]; superAdminId?: string | null }) {
  const tx = { tag: 'tx' } as unknown as DbTx;
  const notifyInApp = jest.fn<Promise<boolean>, [DbTx, NoticeCall]>().mockResolvedValue(true);
  const catalog = {
    getApplicationResponsibleItAdminId: jest.fn().mockResolvedValue(options.responsible ?? null),
  };
  const identity = {
    findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(options.usableIds ?? [])),
    findUsableSuperAdminEmployeeId: jest
      .fn()
      .mockResolvedValue(options.superAdminId === undefined ? 'emp-sa' : options.superAdminId),
  };

  const notifier = new VendorAccountReviewNotifier(
    { notifyInApp } as never,
    {} as never,
    identity as never,
    catalog as never,
    {} as never,
  );

  return { tx, notifier, notifyInApp, catalog, identity };
}

describe('VendorAccountReviewNotifier.opened', () => {
  it('notifies only the usable application responsible IT Admin', async () => {
    const { tx, notifier, notifyInApp, identity } = harness({
      responsible: 'emp-it1',
      usableIds: ['emp-it1'],
    });

    await notifier.opened(tx, {
      organizationId: 'org-1',
      applicationId: 'app-1',
      vendorId: 'ven-1',
      source: 'USAGE_IMPORT',
      newCount: 3,
      occasion: 'imp-1',
    });

    expect(identity.findUsableItAdminEmployeeIds).toHaveBeenCalledWith(['emp-it1'], tx);
    expect(identity.findUsableSuperAdminEmployeeId).not.toHaveBeenCalled();
    expect(notifyInApp).toHaveBeenCalledTimes(1);
    expect(notifyInApp).toHaveBeenCalledWith(tx, {
      organizationId: 'org-1',
      recipientEmployeeId: 'emp-it1',
      code: 'VENDOR_ACCOUNT_DISCREPANCY_OPENED',
      subject: null,
      params: { applicationId: 'app-1', vendorId: 'ven-1', source: 'USAGE_IMPORT', newCount: 3 },
      eventKey: 'VENDOR_ACCOUNT_DISCREPANCY_OPENED:USAGE_IMPORT:imp-1',
    });
  });

  it('notifies only Super Admin when responsible IT Admin is locked or unusable', async () => {
    const { tx, notifier, notifyInApp, identity } = harness({
      responsible: 'emp-it1',
      usableIds: [],
      superAdminId: 'emp-sa',
    });

    await notifier.opened(tx, {
      organizationId: 'org-1',
      applicationId: 'app-1',
      vendorId: 'ven-1',
      source: 'USAGE_IMPORT',
      newCount: 2,
      occasion: 'imp-2',
    });

    expect(identity.findUsableSuperAdminEmployeeId).toHaveBeenCalledWith(tx);
    expect(notifyInApp.mock.calls.map((c) => c[1].recipientEmployeeId)).toEqual(['emp-sa']);
  });

  it('notifies only Super Admin when applicationId is null or no responsible IT Admin is assigned', async () => {
    const noApp = harness({ superAdminId: 'emp-sa' });
    await noApp.notifier.opened(noApp.tx, {
      organizationId: 'org-1',
      applicationId: null,
      vendorId: null,
      source: 'COLLECTOR_UNLISTED',
      newCount: 1,
      occasion: '2026-10-20',
    });
    expect(noApp.catalog.getApplicationResponsibleItAdminId).not.toHaveBeenCalled();
    expect(noApp.notifyInApp.mock.calls.map((c) => c[1].recipientEmployeeId)).toEqual(['emp-sa']);

    const noOwner = harness({ responsible: null, superAdminId: 'emp-sa' });
    await noOwner.notifier.opened(noOwner.tx, {
      organizationId: 'org-1',
      applicationId: 'app-1',
      vendorId: 'ven-1',
      source: 'INVOICE_DIFFERENCE',
      newCount: 1,
      occasion: 'case-1',
    });
    expect(noOwner.notifyInApp.mock.calls.map((c) => c[1].recipientEmployeeId)).toEqual(['emp-sa']);
  });

  it('notifies nobody when newCount <= 0 or when Super Admin is unavailable', async () => {
    const zero = harness({ responsible: 'emp-it1', usableIds: ['emp-it1'] });
    await zero.notifier.opened(zero.tx, {
      organizationId: 'org-1',
      applicationId: 'app-1',
      vendorId: 'ven-1',
      source: 'USAGE_IMPORT',
      newCount: 0,
      occasion: 'imp-0',
    });
    expect(zero.notifyInApp).not.toHaveBeenCalled();

    const noSa = harness({ responsible: null, superAdminId: null });
    await noSa.notifier.opened(noSa.tx, {
      organizationId: 'org-1',
      applicationId: null,
      vendorId: null,
      source: 'COLLECTOR_UNLISTED',
      newCount: 1,
      occasion: '2026-10-21',
    });
    expect(noSa.notifyInApp).not.toHaveBeenCalled();
  });
});

describe('VendorAccountReviewNotifier.aboutItAdmin', () => {
  const row = { discrepancyId: 'd-1', employeeId: 'emp-it1', applicationId: 'app-1', source: 'NO_ASSIGNMENT' as const };

  it('tells the usable Super Admin once per newly opened discrepancy, including a reopened row', async () => {
    const h = harness({ usableIds: ['emp-it1'] });
    const notifier = new VendorAccountReviewNotifier(
      { notifyInApp: h.notifyInApp } as never,
      { getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }) } as never,
      h.identity as never,
      h.catalog as never,
      {} as never,
    );
    expect(await notifier.aboutItAdmin(h.tx, [row, { ...row, discrepancyId: 'd-2' }])).toBe(2);
    expect(h.notifyInApp.mock.calls.map((c) => c[1].eventKey)).toEqual([
      'VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN:d-1',
      'VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN:d-2',
    ]);
    expect(h.notifyInApp).toHaveBeenCalledWith(
      h.tx,
      expect.objectContaining({
        recipientEmployeeId: 'emp-sa',
        code: 'VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN',
        params: row,
      }),
    );
  });

  it('does not notify about ordinary employees or when no Super Admin is usable', async () => {
    const ordinary = harness({ usableIds: [] });
    expect(await ordinary.notifier.aboutItAdmin(ordinary.tx, [row])).toBe(0);
    expect(ordinary.notifyInApp).not.toHaveBeenCalled();
    const unavailable = harness({ usableIds: ['emp-it1'], superAdminId: null });
    expect(await unavailable.notifier.aboutItAdmin(unavailable.tx, [row])).toBe(0);
    expect(unavailable.notifyInApp).not.toHaveBeenCalled();
  });
});
