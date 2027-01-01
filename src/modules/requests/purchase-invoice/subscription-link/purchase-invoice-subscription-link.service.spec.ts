import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import { PurchaseInvoiceSubscriptionLinkService } from './purchase-invoice-subscription-link.service';

const tx = {} as DbTx;

/** Who answers for an invoice by its link (`QĐ-118d`, `QĐ-118f`, Owner 28/11/2026). */
describe('PurchaseInvoiceSubscriptionLinkService', () => {
  const build = (
    over: {
      responsible?: string | null;
      lot?: Record<string, unknown> | null;
      invoiced?: { wholePeriodInvoiced: boolean; lineIds: Set<string> };
      period?: Record<string, unknown>;
      missingPeriod?: boolean;
      purchase?: object | null;
      lineSubscription?: string;
      vendor?: string | null;
      openPurchase?: boolean;
      lines?: Array<{
        id: string;
        subscriptionId: string;
        monthlyUnitPriceMinor: bigint;
        closedOn: string | null;
        closedReason: string | null;
      }>;
    } = {},
  ) => {
    const invoicedLinesForMonth = jest
      .fn()
      .mockResolvedValue(over.invoiced ?? { wholePeriodInvoiced: false, lineIds: new Set(['line-1']) });
    const service = new PurchaseInvoiceSubscriptionLinkService(
      {
        invoicedLinesForMonth,
        seatPurchaseHasOpenInvoice: jest.fn().mockResolvedValue(over.openPurchase ?? false),
      } as never,
      {
        getPlanVendorId: jest.fn().mockResolvedValue(over.vendor === undefined ? 'vendor-1' : over.vendor),
        getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue(over.responsible ?? null),
        getSubscriptionOriginalPrice: jest.fn().mockResolvedValue(null),
      } as never,
      {
        lockPeriod: jest.fn().mockResolvedValue(null),
        getPurchaseFacts: jest.fn().mockResolvedValue(
          over.missingPeriod
            ? []
            : [
                {
                  subscriptionId: 'sub-1',
                  planId: 'plan-1',
                  provisioningType: 'K2',
                  startDate: '2026-01-01',
                  endDate: null,
                  endExclusive: null,
                  autoRenew: true,
                  purchasedQuantity: 10,
                  ...over.period,
                },
              ],
        ),
        linesOfSubscription: jest.fn().mockResolvedValue(
          over.lines ?? [
            {
              id: 'line-1',
              subscriptionId: 'sub-1',
              monthlyUnitPriceMinor: 500_000n,
              closedOn: null,
              closedReason: null,
            },
          ],
        ),
        findSeatPurchase: jest
          .fn()
          .mockResolvedValue(
            over.purchase === undefined
              ? { id: 'sp-1', subscriptionLineId: 'line-1', quantity: 2, recordedByEmployeeId: 'recorder' }
              : over.purchase,
          ),
        linesOfIds: jest.fn().mockResolvedValue([{ id: 'line-1', subscriptionId: over.lineSubscription ?? 'sub-1' }]),
        subscriptionSource: jest.fn().mockResolvedValue(null),
        readSubscriptionBilling: jest.fn().mockResolvedValue({
          billing: { expectedQuantity: 10, unitPriceOptional: false, comparesOriginalPrice: true },
          source: null,
          ceilingParts: [],
        }),
        findLot: jest.fn().mockResolvedValue(over.lot ?? null),
      } as never,
      { getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }) } as never,
      {
        findUsableItAdminEmployeeIds: jest.fn((ids: readonly string[]) => Promise.resolve(new Set(ids))),
      } as never,
    );

    return { service, invoicedLinesForMonth };
  };

  describe('factsOf: the invoice of a subscription is the work of the IT Admin who answers for it', () => {
    const forms = {
      period: { seatPurchaseId: null, lines: [] as string[] },
      'seat purchase': { seatPurchaseId: 'sp-1', lines: [] as string[] },
      'chosen lines': { seatPurchaseId: null, lines: ['line-1'] },
    };

    it.each(Object.entries(forms))(
      'refuses another IT Admin for a %s invoice with NOT_RESPONSIBLE, before reading anything of the lines',
      async (_name, form) => {
        const { service, invoicedLinesForMonth } = build({ responsible: 'it-2' });

        await expect(
          service.factsOf('sub-1', 'it-1', '2026-11-01', form.seatPurchaseId, form.lines, tx),
        ).rejects.toMatchObject({ constructor: PurchaseInvoiceRefusedError, reason: 'NOT_RESPONSIBLE' });
        expect(invoicedLinesForMonth).not.toHaveBeenCalled();
      },
    );

    it.each([
      [{ missingPeriod: true }, 'stranger', 'LINK_NOT_FOUND'],
      [{ purchase: null }, 'stranger', 'NOT_RESPONSIBLE'],
      [{ vendor: null, openPurchase: true }, 'stranger', 'NOT_RESPONSIBLE'],
      [{ lineSubscription: 'sub-2' }, 'recorder', 'NOT_RESPONSIBLE'],
      [{ vendor: null, openPurchase: true }, 'recorder', 'NO_VENDOR'],
      [{ openPurchase: true }, 'recorder', 'SEAT_PURCHASE_INVOICED'],
    ] as const)('keeps R13 refusal order for %j and %s', async (over, caller, reason) => {
      await expect(
        build({ responsible: 'it-2', ...over }).service.factsOf('sub-1', caller, '2026-11-01', 'sp-1', [], tx),
      ).rejects.toMatchObject({ reason });
    });

    it.each([
      ['recorder', 'it-2', 'PURCHASE_RECORDER'],
      ['recorder', 'recorder', 'SUBSCRIPTION_RESPONSIBLE'],
      ['it-2', 'it-2', 'SUBSCRIPTION_RESPONSIBLE'],
    ] as const)(
      'classifies seat invoice submitted by %s with responsible %s',
      async (caller, responsible, capacity) => {
        await expect(
          build({ responsible }).service.factsOf('sub-1', caller, '2026-11-01', 'sp-1', [], tx),
        ).resolves.toMatchObject({ submitterCapacity: capacity });
      },
    );

    it('refuses everyone when the subscription names no IT Admin', async () => {
      await expect(
        build({ responsible: null }).service.factsOf('sub-1', 'it-1', '2026-11-01', null, [], tx),
      ).rejects.toMatchObject({
        reason: 'NOT_RESPONSIBLE',
      });
    });

    it('rejects the lines chosen when any of them is already invoiced for that service month, for the IT Admin who answers', async () => {
      await expect(
        build({ responsible: 'it-1' }).service.factsOf('sub-1', 'it-1', '2026-11-01', null, ['line-1'], tx),
      ).rejects.toMatchObject({ reason: 'LINE_ALREADY_INVOICED' });
    });
    it('lets the IT Admin who answers for the subscription past the check (the next refusal is the one of the lines)', async () => {
      await expect(
        build({ responsible: 'it-1' }).service.factsOf('sub-1', 'it-1', '2026-11-01', null, [], tx),
      ).rejects.toMatchObject({ reason: 'LINE_ALREADY_INVOICED' });
    });

    it('P-12: refuses a second whole-period invoice when wholePeriodInvoiced is true with details.lineIds = []', async () => {
      await expect(
        build({
          responsible: 'it-1',
          invoiced: { wholePeriodInvoiced: true, lineIds: new Set() },
        }).service.factsOf('sub-1', 'it-1', '2026-11-01', null, [], tx),
      ).rejects.toMatchObject({
        constructor: PurchaseInvoiceRefusedError,
        reason: 'LINE_ALREADY_INVOICED',
        lineIds: [],
      });
    });

    it('P-12: allows whole-period invoice when prior invoice was returned (wholePeriodInvoiced false, no lines) and skips check for seatPurchaseId', async () => {
      const clean = build({ responsible: 'it-1', invoiced: { wholePeriodInvoiced: false, lineIds: new Set() } });
      await expect(clean.service.factsOf('sub-1', 'it-1', '2026-11-01', null, [], tx)).resolves.toMatchObject({
        link: { kind: 'SUBSCRIPTION', subscriptionId: 'sub-1', seatPurchaseId: null, subscriptionLineIds: [] },
      });

      const seatPurchase = build({ responsible: 'it-1', invoiced: { wholePeriodInvoiced: true, lineIds: new Set() } });
      await expect(seatPurchase.service.factsOf('sub-1', 'it-1', '2026-11-01', 'sp-1', [], tx)).resolves.toMatchObject({
        link: { kind: 'SUBSCRIPTION', subscriptionId: 'sub-1', seatPurchaseId: 'sp-1', subscriptionLineIds: [] },
      });
      expect(seatPurchase.invoicedLinesForMonth).not.toHaveBeenCalled();
    });

    it('P-14: forwards hasSuccessor so autoRenew without successor stays in-term after endDate', async () => {
      const noSucc = build({
        responsible: 'it-1',
        invoiced: { wholePeriodInvoiced: false, lineIds: new Set() },
        period: { endDate: '2026-08-15', endExclusive: '2026-08-16', autoRenew: true, hasSuccessor: false },
      });
      await expect(noSucc.service.factsOf('sub-1', 'it-1', '2026-09-01', null, [], tx)).resolves.toMatchObject({
        outsideTerm: false,
      });

      const withSucc = build({
        responsible: 'it-1',
        invoiced: { wholePeriodInvoiced: false, lineIds: new Set() },
        period: { endDate: '2026-08-15', endExclusive: '2026-09-01', autoRenew: true, hasSuccessor: true },
      });
      await expect(withSucc.service.factsOf('sub-1', 'it-1', '2026-09-01', null, [], tx)).resolves.toMatchObject({
        outsideTerm: true,
      });
    });

    it('VD-S3c keeps month in-term when one line closed 30/06 and another is still live, and flags outsideTerm once all lines close', async () => {
      const mixed = build({
        responsible: 'it-1',
        invoiced: { wholePeriodInvoiced: false, lineIds: new Set() },
        period: { endDate: '2026-06-30', autoRenew: true, hasSuccessor: false },
        lines: [
          {
            id: 'l-1',
            subscriptionId: 'sub-1',
            monthlyUnitPriceMinor: 100_000n,
            closedOn: '2026-06-30',
            closedReason: 'ENDED',
          },
          { id: 'l-2', subscriptionId: 'sub-1', monthlyUnitPriceMinor: 100_000n, closedOn: null, closedReason: null },
        ],
      });
      await expect(mixed.service.factsOf('sub-1', 'it-1', '2026-07-01', null, [], tx)).resolves.toMatchObject({
        outsideTerm: false,
      });

      const allClosed = build({
        responsible: 'it-1',
        invoiced: { wholePeriodInvoiced: false, lineIds: new Set() },
        period: { endDate: '2026-06-30', autoRenew: true, hasSuccessor: false },
        lines: [
          {
            id: 'l-1',
            subscriptionId: 'sub-1',
            monthlyUnitPriceMinor: 100_000n,
            closedOn: '2026-06-30',
            closedReason: 'ENDED',
          },
        ],
      });
      await expect(allClosed.service.factsOf('sub-1', 'it-1', '2026-06-01', null, [], tx)).resolves.toMatchObject({
        outsideTerm: false,
      });
      await expect(allClosed.service.factsOf('sub-1', 'it-1', '2026-07-01', null, [], tx)).resolves.toMatchObject({
        outsideTerm: true,
      });
    });

    it('VD-S3d never sets outsideTerm on a seat-purchase invoice even when the subscription is cancelled', async () => {
      const cancelled = build({
        responsible: 'it-1',
        invoiced: { wholePeriodInvoiced: false, lineIds: new Set() },
        period: { endDate: '2026-06-30', autoRenew: true, hasSuccessor: false },
        lines: [
          {
            id: 'line-1',
            subscriptionId: 'sub-1',
            monthlyUnitPriceMinor: 100_000n,
            closedOn: '2026-06-30',
            closedReason: 'ENDED',
          },
        ],
      });
      await expect(cancelled.service.factsOf('sub-1', 'it-1', '2026-07-01', 'sp-1', [], tx)).resolves.toMatchObject({
        outsideTerm: false,
      });
    });
  });

  describe('requireToResubmit: who may submit a returned invoice again, judged before its state', () => {
    const subscription = {
      linkKind: 'SUBSCRIPTION',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-1',
      subscriptionId: 'sub-1',
      licenseLotId: null,
      requestId: null,
    };
    const lot = {
      linkKind: 'LICENSE_LOT',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-1',
      subscriptionId: null,
      licenseLotId: 'lot-1',
      requestId: null,
    };
    const request = {
      linkKind: 'REQUEST',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-1',
      subscriptionId: null,
      licenseLotId: null,
      requestId: 'req-1',
    };

    it('lets the IT Admin who answers now submit again an invoice of a subscription they did not submit', async () => {
      await expect(
        build({ responsible: 'it-2' }).service.requireToResubmit(subscription, 'it-2', tx),
      ).resolves.toBeUndefined();
    });

    it('refuses the one who submitted it once someone else answers, and a third IT Admin, with NOT_RESPONSIBLE', async () => {
      const { service } = build({ responsible: 'it-2' });

      for (const actor of ['it-1', 'it-3']) {
        await expect(service.requireToResubmit(subscription, actor, tx)).rejects.toMatchObject({
          reason: 'NOT_RESPONSIBLE',
        });
      }
    });

    it('does the same for a lot that is not for a request, whoever submitted it', async () => {
      const { service } = build({ lot: { purpose: 'STOCK', responsibleItAdminEmployeeId: 'it-2' } });

      await expect(service.requireToResubmit(lot, 'it-2', tx)).resolves.toBeUndefined();
      await expect(service.requireToResubmit(lot, 'it-1', tx)).rejects.toMatchObject({ reason: 'NOT_RESPONSIBLE' });
      await expect(service.requireToResubmit(lot, 'it-3', tx)).rejects.toMatchObject({ reason: 'NOT_RESPONSIBLE' });
    });

    it('keeps the invoice of a request, and of the lot bought for it, with the one who submitted it: NOT_FOUND for anyone else', async () => {
      const { service } = build({ lot: { purpose: 'REQUEST', responsibleItAdminEmployeeId: 'it-9' } });

      await expect(service.requireToResubmit(request, 'it-1', tx)).resolves.toBeUndefined();
      await expect(service.requireToResubmit(request, 'it-2', tx)).rejects.toMatchObject({ reason: 'NOT_FOUND' });
      await expect(service.requireToResubmit(lot, 'it-1', tx)).resolves.toBeUndefined();
      await expect(service.requireToResubmit(lot, 'it-9', tx)).rejects.toMatchObject({ reason: 'NOT_FOUND' });
    });
  });

  describe('recipientsOf: who is told what became of the invoice', () => {
    const subscription = {
      linkKind: 'SUBSCRIPTION',
      state: 'RETURNED',
      seatPurchaseId: null,
      submittedByEmployeeId: 'it-1',
      subscriptionId: 'sub-1',
      licenseLotId: null,
      requestId: null,
    };

    it('tells the IT Admin who answers for the subscription now, and the one who submitted it when none is named', async () => {
      expect(await build({ responsible: 'it-2' }).service.recipientsOf(subscription, tx)).toEqual(['it-2']);
      expect(await build({ responsible: null }).service.recipientsOf(subscription, tx)).toEqual(['it-1']);
    });

    it('tells the IT Admin who answers for a lot that is not for a request, and the one who submitted the invoice of a request', async () => {
      const lotRow = {
        linkKind: 'LICENSE_LOT',
        state: 'RETURNED',
        seatPurchaseId: null,
        submittedByEmployeeId: 'it-1',
        subscriptionId: null,
        licenseLotId: 'lot-1',
        requestId: null,
      };
      const stock = build({ lot: { purpose: 'STOCK', responsibleItAdminEmployeeId: 'it-2' } }).service;
      const forRequest = build({ lot: { purpose: 'REQUEST', responsibleItAdminEmployeeId: 'it-2' } }).service;

      expect(await stock.recipientsOf(lotRow, tx)).toEqual(['it-2']);
      expect(await forRequest.recipientsOf(lotRow, tx)).toEqual(['it-1']);
      expect(
        await forRequest.recipientsOf(
          {
            linkKind: 'REQUEST',
            state: 'RETURNED',
            seatPurchaseId: null,
            submittedByEmployeeId: 'it-1',
            subscriptionId: null,
            licenseLotId: null,
            requestId: 'req-1',
          },
          tx,
        ),
      ).toEqual(['it-1']);
    });
  });
});
