import type { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import { PurchaseInvoiceCoverageRepo } from './purchase-invoice-coverage.repo';
import { PurchaseInvoiceCoverageService } from './purchase-invoice-coverage.service';

const makeRepo = (findMany: jest.Mock) =>
  new PurchaseInvoiceCoverageRepo({ purchaseInvoice: { findMany } } as unknown as PrismaService);

describe('PurchaseInvoiceCoverageRepo & Service (S2.1)', () => {
  it('reads non-returned subscription period invoices excluding seatPurchaseId', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { subscriptionId: 'sub-1', serviceMonth: new Date('2026-11-01T00:00:00Z'), subscriptionLineIds: ['line-1'] },
      { subscriptionId: 'sub-1', serviceMonth: new Date('2026-12-01T00:00:00Z'), subscriptionLineIds: [] },
    ]);
    const repo = makeRepo(findMany);

    const map = await repo.subscriptionPeriodInvoices(['sub-1']);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        linkKind: 'SUBSCRIPTION',
        subscriptionId: { in: ['sub-1'] },
        seatPurchaseId: null,
        state: { not: 'RETURNED' },
      },
      select: { subscriptionId: true, serviceMonth: true, subscriptionLineIds: true },
    });
    expect(map.get('sub-1')).toEqual([
      { serviceMonth: '2026-11', subscriptionLineIds: ['line-1'] },
      { serviceMonth: '2026-12', subscriptionLineIds: [] },
    ]);
  });

  it('marks STOCK lot covered by licenseLotId invoice and REQUEST lot covered by REQUEST invoice', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { licenseLotId: 'lot-stock', linkKind: 'LICENSE_LOT', requestId: null },
      { licenseLotId: null, linkKind: 'REQUEST', requestId: 'req-1' },
    ]);
    const repo = makeRepo(findMany);

    const covered = await repo.coveredLotIds([
      { id: 'lot-stock', purpose: 'STOCK', requestId: null },
      { id: 'lot-req', purpose: 'REQUEST', requestId: 'req-1' },
      { id: 'lot-unpaid', purpose: 'STOCK', requestId: null },
    ]);

    expect(covered).toEqual(new Set(['lot-stock', 'lot-req']));
  });

  it('lotCoverage combines LicenseLotApi lookup and repo coveredLotIds', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([{ licenseLotId: 'lot-1', linkKind: 'LICENSE_LOT', requestId: null }]);
    const findLotsByIds = jest.fn().mockResolvedValue(
      new Map([
        ['lot-1', { id: 'lot-1', purpose: 'STOCK', requestId: null }],
        ['lot-2', { id: 'lot-2', purpose: 'STOCK', requestId: null }],
      ]),
    );
    const service = new PurchaseInvoiceCoverageService(makeRepo(findMany), {
      findLotsByIds,
    } as unknown as LicenseLotApi);

    const result = await service.lotCoverage(['lot-1', 'lot-2', 'lot-missing']);

    expect(result.existingIds).toEqual(new Set(['lot-1', 'lot-2']));
    expect(result.coveredIds).toEqual(new Set(['lot-1']));
  });

  it('returns empty collections without hitting prisma when input is empty', async () => {
    const findMany = jest.fn();
    const repo = makeRepo(findMany);

    expect(await repo.subscriptionPeriodInvoices([])).toEqual(new Map());
    expect(await repo.coveredLotIds([])).toEqual(new Set());
    expect(findMany).not.toHaveBeenCalled();
  });
});
