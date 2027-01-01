import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { PurchaseInvoiceRow } from '../purchase-invoice.repo';
import type { PurchaseInvoiceSigningRepo } from '../signing/purchase-invoice-signing.repo';
import { PurchaseInvoiceSigningVerifyService } from '../signing/purchase-invoice-verify-signing.service';
import { CURRENT_SIGNING_STATEMENT_VERSION } from '../signing/signing-statement.policy';
import { PurchaseInvoiceSubscriptionLinkService } from './purchase-invoice-subscription-link.service';

const tx = {} as DbTx;
const NOW = new Date('2026-12-15T04:00:00.000Z');

describe('Task 14 (S16) invoice notification and receipt email recipients when submitter left', () => {
  const buildLink = (opts: {
    usableIds: readonly string[];
    requestDept?: string | null;
    lot?: {
      purpose: 'REQUEST' | 'STOCK';
      requestId?: string | null;
      responsibleItAdminEmployeeId: string | null;
    } | null;
    actingByDept?: Map<string, { inCharge: string | null; substitute: string | null }>;
  }) => {
    const usable = new Set(opts.usableIds);
    const requestFacts = jest.fn().mockResolvedValue(opts.requestDept ? { departmentId: opts.requestDept } : null);
    const itAdminsActingFor = jest.fn().mockResolvedValue(opts.actingByDept ?? new Map());
    const service = new PurchaseInvoiceSubscriptionLinkService(
      { requestFacts } as never,
      { getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue(null) } as never,
      { findLot: jest.fn().mockResolvedValue(opts.lot ?? null) } as never,
      { itAdminsActingFor } as never,
      {
        findUsableItAdminEmployeeIds: jest.fn((ids: readonly string[]) =>
          Promise.resolve(new Set(ids.filter((id) => usable.has(id)))),
        ),
      } as never,
    );
    return { service, requestFacts, itAdminsActingFor };
  };

  it('VD-S16c falls back to submitter when department has neither in-charge nor substitute IT Admin', async () => {
    const { service } = buildLink({
      usableIds: [],
      requestDept: 'dept-eng',
      actingByDept: new Map([['dept-eng', { inCharge: null, substitute: null }]]),
    });
    const row = {
      linkKind: 'REQUEST',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-ha',
      subscriptionId: null,
      licenseLotId: null,
      requestId: 'req-1',
    };
    expect(await service.recipientsOf(row, tx)).toEqual(['it-ha']);
  });

  it('VD-S16e notifies IT Admin in charge of the request department for a REQUEST license lot (not submitter old dept)', async () => {
    const { service, requestFacts, itAdminsActingFor } = buildLink({
      usableIds: ['it-minh'],
      requestDept: 'dept-eng',
      lot: { purpose: 'REQUEST', requestId: 'req-eng', responsibleItAdminEmployeeId: null },
      actingByDept: new Map([['dept-eng', { inCharge: 'it-minh', substitute: null }]]),
    });
    const row = {
      linkKind: 'LICENSE_LOT',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-ha',
      subscriptionId: null,
      licenseLotId: 'lot-1',
      requestId: null,
    };
    expect(await service.recipientsOf(row, tx)).toEqual(['it-minh']);
    expect(requestFacts).toHaveBeenCalledWith('req-eng', tx);
    expect(itAdminsActingFor).toHaveBeenCalledWith(['dept-eng'], expect.any(Function), tx);
  });

  it('VD-S16f notifies substitute IT Admin when department in-charge IT Admin is unusable', async () => {
    const { service } = buildLink({
      usableIds: ['it-nam'],
      requestDept: 'dept-eng',
      actingByDept: new Map([['dept-eng', { inCharge: null, substitute: 'it-nam' }]]),
    });
    const row = {
      linkKind: 'REQUEST',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-ha',
      subscriptionId: null,
      licenseLotId: null,
      requestId: 'req-1',
    };
    expect(await service.recipientsOf(row, tx)).toEqual(['it-nam']);
  });

  it('VD-S16g notifies department IT Admin when submitter is still employed but lost IT_ADMIN role or account is locked', async () => {
    const { service } = buildLink({
      usableIds: ['it-minh'],
      requestDept: 'dept-eng',
      actingByDept: new Map([['dept-eng', { inCharge: 'it-minh', substitute: null }]]),
    });
    const row = {
      linkKind: 'REQUEST',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-ha',
      subscriptionId: null,
      licenseLotId: null,
      requestId: 'req-1',
    };
    expect(await service.recipientsOf(row, tx)).toEqual(['it-minh']);
  });

  it('VD-S16h sends receipt email to Finance and replacement IT Admin (not departed submitter), and only Finance when none replaces', async () => {
    const emails: Record<string, string> = {
      'it-ha': 'ha@acme.vn',
      'it-minh': 'minh@acme.vn',
    };
    const buildVerify = (usableIds: readonly string[]) => {
      const enqueueEmail = jest.fn().mockResolvedValue({ id: 'out-1' });
      const usable = new Set(usableIds);
      const svc = new PurchaseInvoiceSigningVerifyService(
        {
          createDecisionRecord: jest.fn().mockResolvedValue({ id: 'dec-1' }),
          findExchangeRecord: jest.fn().mockResolvedValue(null),
        } as unknown as PurchaseInvoiceSigningRepo,
        {} as ConfirmationChallengesApi,
        {
          getEmployee: jest.fn().mockResolvedValue({ fullName: 'Finance A', employeeCode: 'NV-FIN' }),
          getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
        } as unknown as OrganizationReadApi,
        {
          findLoginEmailOfEmployee: jest.fn((_t: DbTx, id: string) => Promise.resolve(emails[id] ?? null)),
          findUsableItAdminEmployeeIds: jest.fn((ids: readonly string[]) =>
            Promise.resolve(new Set(ids.filter((id) => usable.has(id)))),
          ),
        } as unknown as IdentityAccessApi,
        { notifyInApp: jest.fn().mockResolvedValue(true), enqueueEmail } as unknown as NotificationsApi,
        { getVendorName: jest.fn().mockResolvedValue('Figma') } as unknown as CatalogApi,
      );
      return { svc, enqueueEmail };
    };

    const row = {
      id: 'pi-1',
      organizationId: 'org-1',
      vendorId: 'v-1',
      number: 'INV-1',
      netMinor: 1_000_000n,
      submittedByEmployeeId: 'it-ha',
    } as PurchaseInvoiceRow;
    const actor: AuthenticatedPrincipal = {
      subject: 'u-fin',
      employeeId: 'fin-1',
      appUserId: 'u-fin',
      roles: ['FINANCE'],
      directRoles: ['FINANCE'],
      sessionId: 's-1',
    };
    const challenge = {
      id: 'ch-1',
      statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
      sentTo: 'fin@acme.vn',
      settleToken: 'tok-1',
    };

    // Submitter departed, Minh replaces -> Finance + Minh receive receipt, Ha does not.
    const withReplacement = buildVerify(['it-minh']);
    await withReplacement.svc.recordConfirmedDecision(tx, actor, row, challenge, NOW, ['it-minh']);
    expect(
      withReplacement.enqueueEmail.mock.calls.map((c: unknown[]) => (c[1] as { recipient: string }).recipient),
    ).toEqual(['fin@acme.vn', 'minh@acme.vn']);

    // Submitter departed, no replacement (recipientsOf fell back to submitter) -> only Finance receives receipt.
    const noReplacement = buildVerify([]);
    await noReplacement.svc.recordConfirmedDecision(tx, actor, row, challenge, NOW, ['it-ha']);
    expect(
      noReplacement.enqueueEmail.mock.calls.map((c: unknown[]) => (c[1] as { recipient: string }).recipient),
    ).toEqual(['fin@acme.vn']);

    // VD-S16l: subscription/lot responsible IT Admin is also unusable -> only Finance receives receipt.
    const unusableReplacement = buildVerify([]);
    await unusableReplacement.svc.recordConfirmedDecision(tx, actor, row, challenge, NOW, ['it-minh']);
    expect(
      unusableReplacement.enqueueEmail.mock.calls.map((c: unknown[]) => (c[1] as { recipient: string }).recipient),
    ).toEqual(['fin@acme.vn']);
  });

  it('prefers department in-charge IT Admin over substitute when both are present (S16)', async () => {
    const { service } = buildLink({
      usableIds: ['it-minh', 'it-nam'],
      requestDept: 'dept-eng',
      actingByDept: new Map([['dept-eng', { inCharge: 'it-minh', substitute: 'it-nam' }]]),
    });
    const row = {
      linkKind: 'REQUEST',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-ha',
      subscriptionId: null,
      licenseLotId: null,
      requestId: 'req-1',
    };
    expect(await service.recipientsOf(row, tx)).toEqual(['it-minh']);
  });
});
