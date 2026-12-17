import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PurchaseInvoiceRefusedError } from './purchase-invoice.errors';
import { PurchaseInvoicePlanService } from './purchase-invoice-plan.service';
import { PurchaseInvoiceSubscriptionLinkService } from './subscription-link/purchase-invoice-subscription-link.service';

const tx = {} as DbTx;
const actor = { employeeId: 'it-1' } as unknown as AuthenticatedPrincipal;

/** The service over the eight mocks it reads (the seventh is identity), with the real subscription link service over the same mocks. */
const planOf = (...d: [never, never, never, never, never, never, never, never]) =>
  new PurchaseInvoicePlanService(
    d[0],
    d[1],
    d[2],
    d[3],
    d[4],
    d[5],
    d[7],
    new PurchaseInvoiceSubscriptionLinkService(d[0], d[1], d[2], d[5], d[6]),
  );

describe('PurchaseInvoicePlanService acting scope (S2-2)', () => {
  it('checks request department against getItAdminActingScope', async () => {
    const findUsableItAdminEmployeeIds = jest.fn().mockResolvedValue(new Set(['it-1']));
    const getItAdminActingScope = jest.fn(
      async (_id: string, usable: (ids: readonly string[]) => Promise<ReadonlySet<string>>) => {
        await usable(['it-1']);
        return ['dept-other'];
      },
    );
    const service = planOf(
      {
        requestFacts: jest
          .fn()
          .mockResolvedValue({ departmentId: 'dept-1', state: 'AWAITING_EXECUTION', planId: 'plan-1' }),
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { getItAdminActingScope } as never,
      { findUsableItAdminEmployeeIds } as never,
      {} as never,
    );

    await expect(
      service.plan(
        actor,
        {
          link: { requestId: 'req-1' },
          servicePeriodMonth: '2026-11',
        } as never,
        tx,
      ),
    ).rejects.toEqual(new PurchaseInvoiceRefusedError('LINK_NOT_FOUND'));

    expect(getItAdminActingScope).toHaveBeenCalledWith('it-1', expect.any(Function), tx);
    expect(findUsableItAdminEmployeeIds).toHaveBeenCalledWith(['it-1'], tx);
  });

  it.each([{ seatPurchaseIds: [] }, { seatPurchaseIds: ['purchase-1'] }])(
    'VD-30 rejects a K2 REQUEST link with seat purchases $seatPurchaseIds',
    async ({ seatPurchaseIds }) => {
      const service = planOf(
        {
          requestFacts: jest.fn().mockResolvedValue({
            id: 'req-1',
            organizationId: 'org-1',
            departmentId: 'dept-1',
            state: 'AWAITING_EXECUTION',
            planId: 'plan-1',
            type: 'GRANT',
            grantCompletedAt: null,
            beneficiaryCount: 1,
            termMonths: 1,
            costCenterId: null,
          }),
          earlierOf: jest.fn().mockResolvedValue({ count: 0, earliestServiceMonth: null }),
        } as never,
        {
          getPlanVendorId: jest.fn().mockResolvedValue('vendor-1'),
          findPlanSeatTargets: jest.fn().mockResolvedValue([{ planId: 'plan-1', provisioningType: 'K2' }]),
          getPlanOriginalPrice: jest.fn().mockResolvedValue({ amountMinor: 500_000n, currency: 'VND' }),
        } as never,
        {
          topUpPurchaseIdsOfRequest: jest.fn().mockResolvedValue(seatPurchaseIds),
          findLotOfRequest: jest.fn().mockResolvedValue(null),
          isPoolExpectedMissing: jest.fn().mockResolvedValue(false),
        } as never,
        { commitmentsOfRequest: jest.fn().mockResolvedValue([]) } as never,
        {} as never,
        {
          getItAdminActingScope: jest.fn().mockResolvedValue(['dept-1']),
          businessToday: jest.fn().mockResolvedValue('2026-11-01'),
        } as never,
        { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['it-1'])) } as never,
        { parseMoney: jest.fn().mockResolvedValue({ amountMinor: 500_000n, currency: 'VND' }) } as never,
      );

      let caught: unknown;
      try {
        await service.plan(
          actor,
          {
            link: { requestId: 'req-1' },
            issuedOn: '2026-11-01',
            servicePeriodMonth: '2026-11',
            netAmount: { amount: '500000' },
            unitPriceOriginal: { amount: '500000', currency: 'VND' },
            quantity: 1,
          } as never,
          tx,
        );
      } catch (e) {
        caught = e;
      }

      expect(caught).toBeInstanceOf(PurchaseInvoiceRefusedError);
      expect((caught as PurchaseInvoiceRefusedError).reason).toBe('SEAT_PURCHASE_REQUIRED');
      expect((caught as PurchaseInvoiceRefusedError).seatPurchaseIds).toEqual(seatPurchaseIds);
    },
  );

  it('F-9: locks subscription period before checking invoicedLinesForMonth in tx and rejects whole-period invoice when any line is already invoiced (details.lineIds)', async () => {
    const order: string[] = [];
    const lockPeriod = jest.fn(() => {
      order.push('lockPeriod');
      return Promise.resolve(null);
    });
    const invoicedLinesForMonth = jest.fn(() => {
      order.push('invoicedLinesForMonth');
      return Promise.resolve({ wholePeriodInvoiced: false, lineIds: new Set(['line-standard']) });
    });
    const service = planOf(
      { invoicedLinesForMonth } as never,
      {
        getPlanVendorId: jest.fn().mockResolvedValue('vendor-1'),
        getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue('it-1'),
        getSubscriptionOriginalPrice: jest.fn().mockResolvedValue(null),
      } as never,
      {
        lockPeriod,
        getPurchaseFacts: jest.fn().mockResolvedValue([
          {
            subscriptionId: 'sub-1',
            planId: 'plan-1',
            provisioningType: 'K2',
            billingCycle: 'ANNUAL',
            purchasedQuantity: 10,
            monthlyPriceMinor: 500_000n,
            cycleMonths: 12,
            startDate: '2026-07-01',
            endDate: '2027-06-30',
            renewalDate: '2027-07-01',
            invoicedLater: false,
          },
        ]),
        linesOfSubscription: jest.fn().mockResolvedValue([
          { id: 'line-standard', subscriptionId: 'sub-1', monthlyUnitPriceMinor: 500_000n, closedReason: null },
          { id: 'line-premium', subscriptionId: 'sub-1', monthlyUnitPriceMinor: 800_000n, closedReason: null },
        ]),
      } as never,
      {} as never,
      {} as never,
      {
        getItAdminActingScope: jest.fn().mockResolvedValue([]),
        getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
      } as never,
      { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set()) } as never,
      {} as never,
    );

    let caught: unknown;
    try {
      await service.plan(
        actor,
        {
          link: { subscriptionId: 'sub-1' },
          servicePeriodMonth: '2026-11',
          netAmount: { amount: '1300000' },
          unitPriceOriginal: { amount: '1300000', currency: 'VND' },
          quantity: 10,
        } as never,
        tx,
      );
    } catch (e) {
      caught = e;
    }

    expect(lockPeriod).toHaveBeenCalledWith(tx, 'sub-1');
    expect(order).toEqual(['lockPeriod', 'invoicedLinesForMonth']);
    expect(caught).toBeInstanceOf(PurchaseInvoiceRefusedError);
    expect((caught as PurchaseInvoiceRefusedError).reason).toBe('LINE_ALREADY_INVOICED');
    expect((caught as PurchaseInvoiceRefusedError).lineIds).toEqual(['line-standard']);
  });

  it('P-12: skips lockPeriod on read-only preview (no tx) and rejects whole-period preview when wholePeriodInvoiced is true (lineIds: [])', async () => {
    const lockPeriod = jest.fn();
    const service = planOf(
      {
        invoicedLinesForMonth: jest.fn().mockResolvedValue({ wholePeriodInvoiced: true, lineIds: new Set() }),
        earlierOf: jest.fn().mockResolvedValue({ count: 1, earliestServiceMonth: '2026-10-01' }),
      } as never,
      {
        getPlanVendorId: jest.fn().mockResolvedValue('vendor-1'),
        getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue('it-1'),
        getSubscriptionOriginalPrice: jest.fn().mockResolvedValue(null),
      } as never,
      {
        lockPeriod,
        getPurchaseFacts: jest.fn().mockResolvedValue([
          {
            subscriptionId: 'sub-1',
            planId: 'plan-1',
            provisioningType: 'K2',
            billingCycle: 'ANNUAL',
            purchasedQuantity: 10,
            monthlyPriceMinor: 500_000n,
            cycleMonths: 12,
            startDate: '2026-07-01',
            endDate: '2027-06-30',
            endExclusive: null,
            renewalDate: '2027-07-01',
            autoRenew: true,
            invoicedLater: false,
          },
        ]),
      } as never,
      {} as never,
      {} as never,
      {
        getItAdminActingScope: jest.fn().mockResolvedValue([]),
        getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
        businessToday: jest.fn().mockResolvedValue('2026-11-30'),
      } as never,
      { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set()) } as never,
      {} as never,
    );

    await expect(
      service.plan(actor, {
        link: { subscriptionId: 'sub-1' },
        issuedOn: '2026-11-15',
        servicePeriodMonth: '2026-11',
        netAmount: { amount: '5000000' },
        unitPriceOriginal: { amount: '500000', currency: 'VND' },
        quantity: 10,
      } as never),
    ).rejects.toMatchObject({
      constructor: PurchaseInvoiceRefusedError,
      reason: 'LINE_ALREADY_INVOICED',
      lineIds: [],
    });
    expect(lockPeriod).not.toHaveBeenCalled();
  });

  it('rejects LICENSE_LOT link with LOT_ALREADY_INVOICED when invoiceActualMinor is already set (F14a)', async () => {
    const findLot = jest.fn<Promise<{ id: string; invoiceActualMinor: bigint | null }>, [string]>().mockResolvedValue({
      id: 'lot-1',
      invoiceActualMinor: 36_000_000n,
    });
    const service = planOf(
      {
        requestFacts: jest.fn().mockResolvedValue({ departmentId: 'dept-1', costCenterId: 'cc-1' }),
      } as never,
      { getPlanVendorId: jest.fn().mockResolvedValue('vendor-1') } as never,
      {
        buildLicenseLotLinkFacts: async (deps: { licenseLotId: string; scope: readonly string[] }) => {
          const lot = await findLot(deps.licenseLotId);
          if (lot.invoiceActualMinor !== null) throw new PurchaseInvoiceRefusedError('LOT_ALREADY_INVOICED');
          return {};
        },
      } as never,
      {} as never,
      {} as never,
      { getItAdminActingScope: jest.fn().mockResolvedValue(['dept-1']) } as never,
      { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['it-1'])) } as never,
      {} as never,
    );

    await expect(
      service.plan(
        actor,
        {
          link: { licenseLotId: 'lot-1' },
          servicePeriodMonth: '2027-04',
        } as never,
        tx,
      ),
    ).rejects.toMatchObject({
      constructor: PurchaseInvoiceRefusedError,
      reason: 'LOT_ALREADY_INVOICED',
    });
  });

  it('F-18: lotConfirmationContextOf locks lot (tier 6a) BEFORE reading activeBeneficiaryCount (m)', async () => {
    const order: string[] = [];
    const lot = { id: 'lot-1', purpose: 'REQUEST', requestId: 'req-1' };
    const findLot = jest.fn().mockImplementation(() => {
      order.push('findLot');
      return Promise.resolve(lot);
    });
    const lockLot = jest.fn().mockImplementation(() => {
      order.push('lockLot');
      return Promise.resolve(lot);
    });
    const activeBeneficiaryCount = jest.fn().mockImplementation(() => {
      order.push('activeBeneficiaryCount');
      return Promise.resolve(2);
    });

    const service = planOf(
      { activeBeneficiaryCount } as never,
      {} as never,
      { findLot, findLotOfRequest: jest.fn(), lockLot } as never,
      {} as never,
      {} as never,
      { getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }) } as never,
      {} as never,
      {} as never,
    );

    const ctx = await service.lotConfirmationContextOf(
      { linkKind: 'LICENSE_LOT', licenseLotId: 'lot-1', requestId: null },
      new Date('2027-04-15T00:00:00Z'),
      tx,
    );

    expect(lockLot).toHaveBeenCalledWith('lot-1', tx);
    expect(activeBeneficiaryCount).toHaveBeenCalledWith('req-1', tx);
    expect(order.indexOf('lockLot')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('lockLot')).toBeLessThan(order.indexOf('activeBeneficiaryCount'));
    expect(ctx).toEqual({ licenseLotId: 'lot-1', allocationMonth: '2027-04-01', lotBeneficiaryCount: 2 });
  });

  it('P-14: emits OUTSIDE_TERM flag on subscription invoice before startDate without refusing, and not on SEAT_PURCHASE (AC-3.2)', async () => {
    const makeService = () =>
      planOf(
        {
          invoicedLinesForMonth: jest.fn().mockResolvedValue({ wholePeriodInvoiced: false, lineIds: new Set() }),
          seatPurchaseHasOpenInvoice: jest.fn().mockResolvedValue(false),
          earlierOf: jest.fn().mockResolvedValue({ count: 0, earliestServiceMonth: null }),
        } as never,
        {
          getPlanVendorId: jest.fn().mockResolvedValue('vendor-1'),
          getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue('it-1'),
          getSubscriptionOriginalPrice: jest.fn().mockResolvedValue(null),
        } as never,
        {
          lockPeriod: jest.fn().mockResolvedValue(null),
          getPurchaseFacts: jest.fn().mockResolvedValue([
            {
              subscriptionId: 'sub-1',
              planId: 'plan-1',
              provisioningType: 'K2',
              billingCycle: 'MONTHLY',
              purchasedQuantity: 10,
              monthlyPriceMinor: 500_000n,
              cycleMonths: 1,
              startDate: '2026-07-01',
              endDate: '2027-06-30',
              endExclusive: null,
              renewalDate: '2027-07-01',
              autoRenew: true,
              invoicedLater: false,
            },
          ]),
          findSeatPurchase: jest.fn().mockResolvedValue({ id: 'sp-1', subscriptionLineId: 'line-1', quantity: 2 }),
          linesOfIds: jest.fn().mockResolvedValue([{ id: 'line-1', subscriptionId: 'sub-1' }]),
          subscriptionSource: jest.fn().mockResolvedValue(null),
          ceilingPartsOf: jest.fn().mockResolvedValue([]),
          isPoolExpectedMissing: jest.fn().mockResolvedValue(false),
        } as never,
        {} as never,
        {} as never,
        {
          getItAdminActingScope: jest.fn().mockResolvedValue([]),
          getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
          businessToday: jest.fn().mockResolvedValue('2026-11-30'),
        } as never,
        { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set()) } as never,
        {
          parseMoney: jest.fn((m: { amount: string; currency: string }) =>
            Promise.resolve({ amountMinor: BigInt(m.amount), currency: m.currency }),
          ),
        } as never,
      );

    const periodPlan = await makeService().plan(actor, {
      link: { subscriptionId: 'sub-1' },
      issuedOn: '2026-06-15',
      servicePeriodMonth: '2026-06',
      netAmount: { amount: '5000000' },
      unitPriceOriginal: { amount: '500000', currency: 'VND' },
      quantity: 10,
    } as never);
    const seatPlan = await makeService().plan(actor, {
      link: { subscriptionId: 'sub-1', seatPurchaseId: 'sp-1' },
      issuedOn: '2026-06-15',
      servicePeriodMonth: '2026-06',
      netAmount: { amount: '1000000' },
      unitPriceOriginal: { amount: '500000', currency: 'VND' },
      quantity: 2,
    } as never);

    expect(periodPlan.flags).toContain('OUTSIDE_TERM');
    expect(seatPlan.flags).not.toContain('OUTSIDE_TERM');
  });
});
