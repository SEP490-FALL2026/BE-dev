import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { InvoicePeriodSource, InvoicePeriodState } from './invoice-period-source.types';
import { InvoiceTaskReconcileService, type ReconcileInvoiceRow } from './invoice-task-reconcile.service';
import type { InvoiceTaskRepo } from './invoice-task.repo';
import type { InvoiceTaskRow } from './invoice-task.types';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const SUB_ID = '00000000-0000-4000-8000-000000000010';
const REQ_ID = '00000000-0000-4000-8000-000000000020';
const LOT_ID = '00000000-0000-4000-8000-000000000030';
const INV_ID = '00000000-0000-4000-8000-000000000090';
const TASK_ID = '00000000-0000-4000-8000-000000000100';

const ACTOR: AuthenticatedPrincipal = {
  subject: 'user-1',
  appUserId: 'user-1',
  employeeId: 'emp-1',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
  sessionId: 'sess-1',
};

const TX = {} as DbTx;

const makeTask = (overrides: Partial<InvoiceTaskRow> = {}): InvoiceTaskRow => ({
  id: TASK_ID,
  organizationId: ORG_ID,
  subjectKind: 'SUBSCRIPTION',
  subjectId: SUB_ID,
  paymentDate: '2026-12-01',
  dueOn: '2026-12-08',
  state: 'OPEN',
  closedReason: null,
  closedAt: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
});

const makeInvoice = (overrides: Partial<ReconcileInvoiceRow> = {}): ReconcileInvoiceRow => ({
  id: INV_ID,
  linkKind: 'SUBSCRIPTION',
  subscriptionId: SUB_ID,
  requestId: null,
  licenseLotId: null,
  seatPurchaseId: null,
  ...overrides,
});

function makeDeps() {
  const source: jest.Mocked<InvoicePeriodSource> = {
    unpaidPeriods: jest.fn<
      ReturnType<InvoicePeriodSource['unpaidPeriods']>,
      Parameters<InvoicePeriodSource['unpaidPeriods']>
    >(() => Promise.resolve([])),
    periodStates: jest.fn<
      ReturnType<InvoicePeriodSource['periodStates']>,
      Parameters<InvoicePeriodSource['periodStates']>
    >(() => Promise.resolve(new Map<string, InvoicePeriodState>())),
    listLotsPurchasedSince: jest.fn<
      ReturnType<InvoicePeriodSource['listLotsPurchasedSince']>,
      Parameters<InvoicePeriodSource['listLotsPurchasedSince']>
    >(() => Promise.resolve([])),
  };
  const repo = {
    listOfSubjects: jest.fn(() => Promise.resolve([] as InvoiceTaskRow[])),
    markDone: jest.fn(() => Promise.resolve(true)),
    reopen: jest.fn(() => Promise.resolve(true)),
  };
  const lots = {
    findLotOfRequest: jest.fn(() => Promise.resolve(null as { id: string } | null)),
  };
  const audit = {
    record: jest.fn(() => Promise.resolve()),
  };
  const service = new InvoiceTaskReconcileService(
    source,
    repo as unknown as InvoiceTaskRepo,
    lots as unknown as LicenseLotApi,
    audit as unknown as AuditApi,
  );
  return { service, source, repo, lots, audit };
}

describe('InvoiceTaskReconcileService', () => {
  it('closes OPEN task as DONE INVOICED in the same tx and records INVOICE_TASK.CLOSED audit with purchaseInvoiceId', async () => {
    const { service, source, repo, audit } = makeDeps();
    repo.listOfSubjects.mockResolvedValue([makeTask()]);
    source.periodStates.mockResolvedValue(new Map([[`SUBSCRIPTION:${SUB_ID}:2026-12-01`, 'COVERED']]));

    await service.afterInvoiceChanged(TX, makeInvoice(), ACTOR);

    expect(repo.markDone).toHaveBeenCalledWith(TX, TASK_ID, 'INVOICED', expect.any(Date) as unknown);
    expect(audit.record).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        actorKind: 'USER',
        actorAppUserId: 'user-1',
        action: 'INVOICE_TASK.CLOSED',
        resourceType: 'INVOICE_TASK',
        resourceId: TASK_ID,
        after: expect.objectContaining({
          state: 'DONE',
          closedReason: 'INVOICED',
          purchaseInvoiceId: INV_ID,
        }) as unknown,
      }),
    );
  });

  it('reopens DONE INVOICED task when invoice is returned and records INVOICE_TASK.REOPENED audit', async () => {
    const { service, source, repo, audit } = makeDeps();
    repo.listOfSubjects.mockResolvedValue([
      makeTask({ state: 'DONE', closedReason: 'INVOICED', closedAt: new Date('2026-12-02T00:00:00Z') }),
    ]);
    source.periodStates.mockResolvedValue(new Map([[`SUBSCRIPTION:${SUB_ID}:2026-12-01`, 'UNPAID']]));

    await service.afterInvoiceChanged(TX, makeInvoice(), ACTOR);

    expect(repo.reopen).toHaveBeenCalledWith(TX, TASK_ID);
    expect(audit.record).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        actorKind: 'USER',
        actorAppUserId: 'user-1',
        action: 'INVOICE_TASK.REOPENED',
        resourceType: 'INVOICE_TASK',
        resourceId: TASK_ID,
        after: expect.objectContaining({ state: 'OPEN', purchaseInvoiceId: INV_ID }) as unknown,
      }),
    );
  });

  it('ignores SEAT_PURCHASE invoices without querying tasks or period states', async () => {
    const { service, source, repo } = makeDeps();

    await service.afterInvoiceChanged(TX, makeInvoice({ seatPurchaseId: 'sp-1' }), ACTOR);

    expect(repo.listOfSubjects).not.toHaveBeenCalled();
    expect(source.periodStates.mock.calls).toHaveLength(0);
  });

  it('for REQUEST invoice linked to a REQUEST lot, evaluates both REQUEST and LICENSE_LOT tasks', async () => {
    const { service, source, repo, lots } = makeDeps();
    lots.findLotOfRequest.mockResolvedValue({ id: LOT_ID });
    repo.listOfSubjects.mockResolvedValue([
      makeTask({ id: 'lot-task', subjectKind: 'LICENSE_LOT', subjectId: LOT_ID, paymentDate: '2026-11-20' }),
    ]);
    source.periodStates.mockResolvedValue(new Map([[`LICENSE_LOT:${LOT_ID}:2026-11-20`, 'COVERED']]));

    await service.afterInvoiceChanged(
      TX,
      makeInvoice({ linkKind: 'REQUEST', subscriptionId: null, requestId: REQ_ID }),
      ACTOR,
    );

    expect(lots.findLotOfRequest).toHaveBeenCalledWith(REQ_ID, TX);
    expect(repo.listOfSubjects).toHaveBeenCalledWith(
      [
        { kind: 'REQUEST', id: REQ_ID },
        { kind: 'LICENSE_LOT', id: LOT_ID },
      ],
      TX,
    );
    expect(repo.markDone).toHaveBeenCalledWith(TX, 'lot-task', 'INVOICED', expect.any(Date) as unknown);
  });

  it('propagates errors instead of swallowing them so the caller transaction rolls back', async () => {
    const { service, source, repo } = makeDeps();
    repo.listOfSubjects.mockResolvedValue([makeTask()]);
    source.periodStates.mockRejectedValue(new Error('db failure'));

    await expect(service.afterInvoiceChanged(TX, makeInvoice(), ACTOR)).rejects.toThrow('db failure');
  });
});
