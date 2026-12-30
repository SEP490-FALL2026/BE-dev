import { Prisma } from '../../../generated/prisma/client';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PurchaseInvoiceRefusedError } from './purchase-invoice.errors';
import type { PurchaseInvoiceRepo } from './purchase-invoice.repo';
import { PurchaseInvoiceSubmissionService } from './purchase-invoice-submission.service';

const tx = { kind: 'tx' } as unknown as DbTx;
const actor = { employeeId: 'it-1' } as unknown as AuthenticatedPrincipal;

describe('PurchaseInvoiceSubmissionService.resubmit', () => {
  function build(options: { resubmitted: boolean; refuse?: PurchaseInvoiceRefusedError; state?: string }) {
    const resubmittedAs = jest.fn(() =>
      Promise.resolve(options.resubmitted ? new Map([['inv-1', 'inv-2']]) : new Map()),
    );
    const invoices = {
      lock: jest.fn(() =>
        Promise.resolve({ id: 'inv-1', submittedByEmployeeId: 'it-1', state: options.state ?? 'RETURNED' }),
      ),
      resubmittedAs,
    } as unknown as PurchaseInvoiceRepo;
    const runner = {
      run: jest.fn((work: (client: DbTx) => Promise<unknown>) => work(tx)),
    } as unknown as TransactionRunner;
    const service = new PurchaseInvoiceSubmissionService(
      runner,
      {} as never,
      {
        requireToResubmit: jest.fn(() => (options.refuse ? Promise.reject(options.refuse) : Promise.resolve())),
      } as never,
      invoices,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const sellerNames = { get: () => ({ sellerNameOf: jest.fn(() => Promise.resolve(null)) }) } as never;
    return { service, resubmittedAs, sellerNames };
  }

  it('asks whether the returned invoice was already submitted again through the transaction of the call, not through the pool', async () => {
    const { service, resubmittedAs, sellerNames } = build({ resubmitted: true });

    await expect(service.resubmit(actor, 'inv-1', {} as never, sellerNames)).rejects.toThrow(
      PurchaseInvoiceRefusedError,
    );

    expect(resubmittedAs).toHaveBeenCalledWith(['inv-1'], tx);
  });

  it('asks who may submit the invoice again before it looks at its state: another IT Admin is told NOT_RESPONSIBLE, not NOT_RETURNED (QĐ-118f, Owner 28/11/2026)', async () => {
    const { service, sellerNames } = build({
      resubmitted: false,
      state: 'SUBMITTED',
      refuse: new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE'),
    });

    await expect(service.resubmit(actor, 'inv-1', {} as never, sellerNames)).rejects.toMatchObject({
      reason: 'NOT_RESPONSIBLE',
    });
  });

  it('is told NOT_RETURNED by the one allowed to submit it again when the invoice was not returned', async () => {
    const { service, sellerNames } = build({ resubmitted: false, state: 'SUBMITTED' });

    await expect(service.resubmit(actor, 'inv-1', {} as never, sellerNames)).rejects.toMatchObject({
      reason: 'NOT_RETURNED',
    });
  });
});

describe('PurchaseInvoiceSubmissionService.submit (HĐ-2 invoice task reconcile)', () => {
  function buildSubmit(afterInvoiceChanged: jest.Mock) {
    const row = {
      id: 'inv-new',
      organizationId: 'org-1',
      linkKind: 'SUBSCRIPTION',
      subscriptionId: 'sub-1',
      requestId: null,
      licenseLotId: null,
      seatPurchaseId: null,
      serviceMonth: new Date('2026-12-01T00:00:00Z'),
    };
    const runner = { run: jest.fn((work: (c: DbTx) => Promise<unknown>) => work(tx)) } as unknown as TransactionRunner;
    const plans = {
      plan: jest.fn(() =>
        Promise.resolve({
          organizationId: 'org-1',
          vendorId: 'v-1',
          link: { kind: 'SUBSCRIPTION', subscriptionId: 'sub-1', seatPurchaseId: null, subscriptionLineIds: [] },
          serviceMonth: new Date('2026-12-01T00:00:00Z'),
          period: { label: 'IN_TERM', periodIndex: 1, periodCount: 1 },
          match: { result: 'MATCH' },
          expected: { quantity: 1, unitPrice: null },
          flags: [],
          chargedCostCenterId: null,
          unallocated: null,
        }),
      ),
      validateExchange: jest.fn(() => Promise.resolve(null)),
      moneyOf: jest.fn(() =>
        Promise.resolve({
          unitPriceOriginal: { amountMinor: 100n, currency: 'VND' },
          netMinor: 100n,
          deductibleTaxMinor: 0n,
          nonDeductibleTaxMinor: 0n,
        }),
      ),
    };
    const invoices = {
      numberIsOpen: jest.fn(() => Promise.resolve(false)),
      insert: jest.fn(() => Promise.resolve(row)),
      linkDocuments: jest.fn(() => Promise.resolve()),
    };
    const catalog = { attachPurchaseDocuments: jest.fn(() => Promise.resolve()) };
    const identity = { findUsableFinanceEmployeeId: jest.fn(() => Promise.resolve(null)) };
    const notifications = { notifyInApp: jest.fn(() => Promise.resolve(true)) };
    const audit = { record: jest.fn(() => Promise.resolve()) };
    const service = new PurchaseInvoiceSubmissionService(
      runner,
      plans as never,
      {
        requireToResubmit: jest.fn(() => Promise.resolve()),
      } as never,
      {
        ...invoices,
        lock: jest.fn(() =>
          Promise.resolve({
            id: 'inv-old',
            submittedByEmployeeId: 'it-1',
            state: 'RETURNED',
            linkKind: 'SUBSCRIPTION',
            subscriptionId: 'sub-1',
            seatPurchaseId: null,
            subscriptionLineIds: [],
          }),
        ),
        resubmittedAs: jest.fn(() => Promise.resolve(new Map())),
      } as never,
      catalog as never,
      identity as never,
      notifications as never,
      audit as never,
    );
    Object.assign(service, { invoiceTasks: { afterInvoiceChanged } });
    const input = {
      documentIds: ['doc-1'],
      vendorInvoiceNumber: 'INV-1',
      issuedOn: '2026-12-01',
      quantity: 1,
      paymentSource: 'COMPANY',
      link: { subscriptionId: 'sub-1' },
    } as never;
    const sellerNames = { get: () => ({ sellerNameOf: jest.fn(() => Promise.resolve(null)) }) } as never;
    return { service, row, input, invoices, sellerNames };
  }

  const constraint = (name: string) => ({
    driverAdapterError: { cause: { originalMessage: `duplicate key value violates unique constraint "${name}"` } },
  });
  const numberConstraint = constraint('purchase_invoices_number_open_normalized_key');
  it.each([
    [constraint('purchase_invoices_seat_purchase_open_key'), 'SEAT_PURCHASE_INVOICED'],
    [constraint('purchase_invoices_license_lot_open_key'), 'LOT_ALREADY_INVOICED'],
    [constraint('purchase_invoices_resubmission_key'), 'ALREADY_RESUBMITTED'],
    [numberConstraint, 'NUMBER_TAKEN'],
    [{ target: ['seat_purchase_id'] }, 'SEAT_PURCHASE_INVOICED'],
    [{ target: ['license_lot_id'] }, 'LOT_ALREADY_INVOICED'],
    [{ target: ['resubmission_of_id'] }, 'ALREADY_RESUBMITTED'],
    [{ ...numberConstraint, noise: 'seat_purchase_id' }, 'NUMBER_TAKEN'],
    [{ ...numberConstraint, target: ['seat_purchase_id'] }, 'NUMBER_TAKEN'],
    [
      {
        driverAdapterError: { cause: { message: 'duplicate [constraint "purchase_invoices_seat_purchase_open_key"]' } },
      },
      'SEAT_PURCHASE_INVOICED',
    ],
  ] as const)('classifies a unique violation from %j for submit and resubmit', async (meta, reason) => {
    const { service, invoices, input, sellerNames } = buildSubmit(jest.fn());
    invoices.insert.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
        meta,
      }),
    );
    await expect(service.submit(actor, input, sellerNames)).rejects.toMatchObject({ reason });
    await expect(service.resubmit(actor, 'inv-old', input, sellerNames)).rejects.toMatchObject({ reason });
  });

  it('calls afterInvoiceChanged with tx on submit and resubmit, and propagates errors (F-2)', async () => {
    const afterInvoiceChanged = jest.fn(() => Promise.resolve());
    const { service, row, input, sellerNames } = buildSubmit(afterInvoiceChanged);
    await service.submit(actor, input, sellerNames);
    expect(afterInvoiceChanged).toHaveBeenCalledTimes(1);
    expect(afterInvoiceChanged).toHaveBeenCalledWith(tx, row, actor);

    const resubmitBody = {
      documentIds: ['doc-1'],
      vendorInvoiceNumber: 'INV-1',
      issuedOn: '2026-12-01',
      quantity: 1,
      paymentSource: 'COMPANY',
    };
    await service.resubmit(actor, 'inv-old', resubmitBody as never, sellerNames);
    expect(afterInvoiceChanged).toHaveBeenCalledTimes(2);
    expect(afterInvoiceChanged).toHaveBeenLastCalledWith(tx, row, actor);

    const failing = jest.fn(() => Promise.reject(new Error('reconcile failed')));
    const bad = buildSubmit(failing);
    await expect(bad.service.submit(actor, bad.input, bad.sellerNames)).rejects.toThrow('reconcile failed');
  });
});
