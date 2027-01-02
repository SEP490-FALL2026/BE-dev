import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { SubscriptionPurchaseFacts } from '../../../catalog/public/subscription-period.types';
import { addDays, type BusinessDate } from '../../../../core/business-date';
import { PurchaseInvoicePoolService } from './purchase-invoice-pool-expectation.service';
import { evaluatePoolInvoiceExpectation, expectedPoolAmountOf } from './purchase-invoice-pool-expectation.policy';

type Lines = Awaited<ReturnType<SubscriptionPeriodApi['linesOfSubscriptions']>>;
type LineOfPeriod = NonNullable<ReturnType<Lines['get']>>[number];

const period = {
  subscriptionId: 'sub-1',
  billingCycle: 'MONTHLY',
  monthlyPriceMinor: 1_000_000n,
  renewalDate: '2027-07-01',
  endDate: null,
} as unknown as SubscriptionPurchaseFacts;

const line = (over: Partial<LineOfPeriod>): LineOfPeriod =>
  ({
    planId: 'standard',
    monthlyUnitPriceMinor: 500_000n,
    closedReason: null,
    createdAt: new Date('2027-01-01T00:00:00Z'),
    ...over,
  }) as LineOfPeriod;

function serviceWith(lines: LineOfPeriod[]) {
  const periods = { linesOfSubscriptions: jest.fn().mockResolvedValue(new Map([['sub-1', lines]])) };
  const service = new PurchaseInvoicePoolService(
    periods as unknown as SubscriptionPeriodApi,
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
  );

  return { service, periods };
}

describe('PurchaseInvoicePoolService.topUpSource (a period with lines is priced by its lines)', () => {
  const standard = line({});
  const premium = line({ planId: 'premium', monthlyUnitPriceMinor: 800_000n });

  it('prices the top-up of Premium and Standard requests at their respective lines', async () => {
    const { service } = serviceWith([standard, premium]);
    expect(await service.topUpSource(period, 'premium', ['2027-03-10'])).toMatchObject({
      kind: 'REQUEST_TOP_UP',
      monthlyPriceMinor: 800_000n,
    });
    expect(await service.topUpSource(period, 'standard', ['2027-03-10'])).toMatchObject({
      monthlyPriceMinor: 500_000n,
    });
  });

  it('follows the price of the line after it is edited: the amount expected of the invoice moves with it', async () => {
    const before = await serviceWith([premium]).service.topUpSource(period, 'premium', ['2027-03-10']);
    const after = await serviceWith([line({ planId: 'premium', monthlyUnitPriceMinor: 900_000n })]).service.topUpSource(
      period,
      'premium',
      ['2027-03-10'],
    );
    expect(expectedPoolAmountOf(before)).toBe(567_742n);
    expect(expectedPoolAmountOf(after)).toBe(638_710n);
  });

  it('falls back to period column only with no lines, keeps missing plan/period absent', async () => {
    expect(await serviceWith([]).service.topUpSource(period, 'standard', null)).toMatchObject({
      monthlyPriceMinor: 1_000_000n,
    });
    const missingPlan = await serviceWith([standard]).service.topUpSource(period, 'premium', ['2027-03-10']);
    expect(missingPlan).toMatchObject({ monthlyPriceMinor: null });
    expect(expectedPoolAmountOf(missingPlan)).toBeNull();
    expect(await serviceWith([standard]).service.topUpSource(undefined, 'standard', null)).toMatchObject({
      billingCycle: null,
      monthlyPriceMinor: null,
    });
  });
});

describe('PurchaseInvoicePoolService.seatPricingOf (the ceiling of an invoice of the pool is judged by the line)', () => {
  const priced = { ...period, cycleMonths: 1 } as unknown as SubscriptionPurchaseFacts;
  const standard = line({});
  const premium = line({ planId: 'premium', monthlyUnitPriceMinor: 800_000n });

  it('prices by the serving line, returns null when absent on a lined period, and falls back only with no lines', async () => {
    expect(await serviceWith([standard, premium]).service.seatPricingOf(priced, 'premium')).toEqual({
      monthlyMinor: 800_000n,
      cycleMonths: 1,
      renewalDate: '2027-07-01',
    });
    expect((await serviceWith([standard]).service.seatPricingOf(priced, 'premium')).monthlyMinor).toBeNull();
    expect((await serviceWith([]).service.seatPricingOf(priced, 'standard')).monthlyMinor).toBe(1_000_000n);
  });
});

describe('PurchaseInvoicePoolService billing-day seats (SPEC S4.2)', () => {
  const pricedPeriod = {
    ...period,
    planId: 'standard',
    provisioningType: 'K2',
    startDate: '2026-01-01',
    renewalDate: '2026-11-15',
    cycleMonths: 1,
    purchasedQuantity: 10,
  } as SubscriptionPurchaseFacts;
  const ledgerLine: {
    id: string;
    closedReason: string | null;
    monthlyUnitPriceMinor: bigint;
    ledgerOpenedOn: BusinessDate;
  } = {
    id: 'line-1',
    closedReason: null,
    monthlyUnitPriceMinor: 100_000n,
    ledgerOpenedOn: '2026-01-01',
  };
  const setup = (
    seatsOn: (day: BusinessDate) => number | null,
    lines = [ledgerLine],
    extraLedger: Record<string, unknown> = {},
  ) => {
    const seatsOnDays = jest.fn((ids: readonly string[], from: BusinessDate) =>
      Promise.resolve(new Map(ids.map((id) => [id, new Map([[from, seatsOn(from)]])]))),
    );
    const service = new PurchaseInvoicePoolService(
      undefined as never,
      {
        linesOfSubscription: jest.fn().mockResolvedValue(lines),
        seatsOnDays,
        replacedNotYetReducedOn: jest.fn().mockResolvedValue(new Map()),
        pricesOfMonth: jest.fn().mockResolvedValue(new Map()),
        ...extraLedger,
      } as never,
      undefined as never,
      { getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }) } as never,
      undefined as never,
    );
    return { service, seatsOnDays };
  };

  const billingInput = (
    over: Partial<{
      period: SubscriptionPurchaseFacts;
      serviceMonth: BusinessDate;
      seatPurchaseId: string | null;
      subscriptionLineIds: readonly string[];
    }> = {},
  ) => ({
    subscriptionId: 'sub-1',
    period: pricedPeriod,
    serviceMonth: '2026-11-01',
    seatPurchaseId: null,
    subscriptionLineIds: [],
    ...over,
  });

  afterEach(() => jest.useRealTimers());

  it.each([
    ['2026-11-20T05:00:00Z', '2026-11-15', 12, 1_200_000n],
    ['2026-11-10T05:00:00Z', '2026-11-15', 12, 1_200_000n],
    ['2026-11-14T17:30:00Z', '2026-11-15', 12, 1_200_000n],
  ] as const)('reads the cycle payment day in organization time at %s', async (now, day, seats, expectedMinor) => {
    jest.useFakeTimers().setSystemTime(new Date(now));
    const { service, seatsOnDays } = setup((on) => (on < '2026-11-05' ? 10 : 12));
    const input = billingInput();
    const source = await service.subscriptionSource(input);
    const { ceilingParts } = await service.readSubscriptionBilling(input);
    expect(source).toMatchObject({ lines: [{ seats, monthlyPriceMinor: 100_000n }] });
    expect(expectedPoolAmountOf(source)).toBe(expectedMinor);
    expect(ceilingParts).toEqual([
      { quantity: seats, pricing: { monthlyMinor: 100_000n, cycleMonths: 1, renewalDate: '2026-11-15' } },
    ]);
    expect(seatsOnDays).toHaveBeenCalledWith(['line-1'], day, day, undefined);
  });

  it('counts a recorded change effective by the cycle payment day even before payment day arrives (D29-11)', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T05:00:00Z'));
    const { service } = setup((on) => (on < '2026-11-12' ? 10 : 12));
    expect(expectedPoolAmountOf(await service.subscriptionSource(billingInput()))).toBe(1_200_000n);
  });

  it('keeps selected lines, excludes REMOVED lines, and uses 0 seats when an open ledger has no entry', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-20T05:00:00Z'));
    const { service, seatsOnDays } = setup(
      () => null,
      [ledgerLine, { ...ledgerLine, id: 'other' }, { ...ledgerLine, id: 'removed', closedReason: 'REMOVED' }],
    );
    const source = await service.subscriptionSource(billingInput({ subscriptionLineIds: ['line-1', 'removed'] }));
    expect(source).toMatchObject({ lines: [{ seats: 0, monthlyPriceMinor: 100_000n }] });
    expect(expectedPoolAmountOf(source)).toBe(0n);
    expect(seatsOnDays).toHaveBeenCalledWith(['line-1'], '2026-11-15', '2026-11-15', undefined);
  });

  it('VD-M1s returns null quantity/price source and empty ceilingParts when multiple live lines include an unopened ledger', async () => {
    const { service } = setup(
      () => 5,
      [
        { ...ledgerLine, id: 'l1', monthlyUnitPriceMinor: 500_000n, ledgerOpenedOn: '2026-11-01' },
        { ...ledgerLine, id: 'l2', monthlyUnitPriceMinor: 800_000n, ledgerOpenedOn: '2026-12-01' },
      ],
    );
    const input = billingInput();
    const expectedSource = {
      kind: 'SUBSCRIPTION',
      billingCycle: 'MONTHLY',
      purchasedQuantity: null,
      monthlyPriceMinor: null,
    };
    expect(await service.readSubscriptionBilling(input)).toEqual({
      billing: { expectedQuantity: null, unitPriceOptional: true, comparesOriginalPrice: false },
      source: expectedSource,
      ceilingParts: [],
    });
    expect(await service.subscriptionSource(input)).toEqual(expectedSource);
  });

  it.each(['2026-12-07', '2026-12-15', '2026-12-28'])(
    'keeps actual W9-INV-11/12/13 amounts and variances equal to the former month-start rule at D0 %s',
    async (today) => {
      jest.useFakeTimers().setSystemTime(new Date(`${today}T05:00:00Z`));
      for (const [name, purchased, monthly, offset, expected, netMinor, nonDeductibleTaxMinor, variance] of [
        ['Zoom', 6, 400_000n, 5, 2_400_000n, 2_400_000n, 240_000n, 240_000n],
        ['GitHub', 8, 100_000n, 20, 800_000n, 790_500n, 0n, -9_500n],
        ['Google Workspace', 10, 360_000n, 20, 3_600_000n, 3_960_000n, 0n, 360_000n],
      ] as const) {
        const seededLine = { ...ledgerLine, monthlyUnitPriceMinor: monthly };
        const { service, seatsOnDays } = setup(
          (on) => (on >= seededLine.ledgerOpenedOn ? purchased : null),
          [seededLine],
        );
        const source = await service.subscriptionSource(
          billingInput({
            period: { ...pricedPeriod, purchasedQuantity: purchased, renewalDate: addDays(today, offset) },
            serviceMonth: '2026-12-01',
          }),
        );
        expect({ name, expected: expectedPoolAmountOf(source) }).toEqual({ name, expected });
        const amounts = { netMinor, nonDeductibleTaxMinor, thresholdPercent: 5, varianceMonth: '2026-12-01' };
        const result = evaluatePoolInvoiceExpectation({ source, ...amounts });
        const formerSeats = (await seatsOnDays([seededLine.id], '2026-12-01')).get(seededLine.id)?.get('2026-12-01');
        const formerResult = evaluatePoolInvoiceExpectation({
          ...amounts,
          source: {
            kind: 'SUBSCRIPTION_LINES',
            billingCycle: 'MONTHLY',
            lines: [{ seats: formerSeats ?? purchased, monthlyPriceMinor: monthly }],
          },
        });
        expect(result).toEqual(formerResult);
        expect(result.poolFigures).toMatchObject({ expectedMinor: expected, varianceMinor: variance });
      }
    },
  );

  it('VD-S9c prices a seat purchase and period lines by service/purchasedOn month and clears comparesOriginalPrice when repriced', async () => {
    const line120 = { ...ledgerLine, monthlyUnitPriceMinor: 120_000n };
    const sp = {
      id: 'sp-1',
      subscriptionLineId: 'line-1',
      replacesLineId: null,
      quantity: 2,
      purchasedOn: '2026-11-15',
    };
    const { service } = setup(() => 10, [line120], {
      findSeatPurchase: jest.fn().mockResolvedValue(sp),
      linesOfIds: jest.fn().mockResolvedValue([line120]),
      ofSubscriptionMonthNoInvoice: jest.fn((_sub: string, from: BusinessDate) =>
        Promise.resolve(from === '2026-11-01' ? [{ purchase: sp, monthlyUnitPriceMinor: 120_000n }] : []),
      ),
      pricesOfMonth: jest.fn((_ids: readonly string[], month: BusinessDate) =>
        Promise.resolve(new Map([['line-1', month.startsWith('2026-11') ? 100_000n : 120_000n]])),
      ),
    });
    const payDay1 = { ...pricedPeriod, renewalDate: '2026-12-01', endDate: null, invoicedLater: true };
    const spRes = await service.readSubscriptionBilling(
      billingInput({ period: payDay1, serviceMonth: '2026-12-01', seatPurchaseId: 'sp-1' }),
    );
    expect(expectedPoolAmountOf(spRes.source!)).toBe(106_667n);
    expect(spRes.billing.comparesOriginalPrice).toBe(false);

    const novRes = await service.readSubscriptionBilling(billingInput({ period: payDay1, serviceMonth: '2026-11-01' }));
    expect(expectedPoolAmountOf(novRes.source!)).toBe(1_000_000n);
    expect(novRes.billing.comparesOriginalPrice).toBe(false);

    const decFold = await service.readSubscriptionBilling(
      billingInput({ period: payDay1, serviceMonth: '2026-12-01' }),
    );
    expect(expectedPoolAmountOf(decFold.source!)).toBe(1_306_667n);
    expect(decFold.billing.comparesOriginalPrice).toBe(true);
  });

  it('VD-S9d keeps current price and comparesOriginalPrice when a line has no price history', async () => {
    const res = await setup(() => 10, [ledgerLine]).service.readSubscriptionBilling(billingInput());
    expect(expectedPoolAmountOf(res.source!)).toBe(1_000_000n);
    expect(res.billing.comparesOriginalPrice).toBe(true);
  });

  it('VD-S9f and VD-S9i use startDate grid when renewalDate and endDate are null (320,000 seat purchase; 2,490,000 folded)', async () => {
    const figmaLine = { ...ledgerLine, monthlyUnitPriceMinor: 310_000n, ledgerOpenedOn: '2026-11-05' };
    const figmaPeriod = {
      ...pricedPeriod,
      startDate: '2026-11-05',
      renewalDate: null,
      endDate: null,
      invoicedLater: true,
    } as SubscriptionPurchaseFacts;
    const sp = {
      id: 'sp-f',
      subscriptionLineId: 'line-1',
      replacesLineId: null,
      quantity: 2,
      purchasedOn: '2026-12-20',
    };
    const { service } = setup(() => 7, [figmaLine], {
      findSeatPurchase: jest.fn().mockResolvedValue(sp),
      linesOfIds: jest.fn().mockResolvedValue([figmaLine]),
      ofSubscriptionMonthNoInvoice: jest.fn().mockResolvedValue([{ purchase: sp, monthlyUnitPriceMinor: 310_000n }]),
    });
    const seatRes = await service.readSubscriptionBilling(
      billingInput({ period: figmaPeriod, serviceMonth: '2026-12-01', seatPurchaseId: 'sp-f' }),
    );
    expect(expectedPoolAmountOf(seatRes.source!)).toBe(320_000n);
    const periodRes = await service.readSubscriptionBilling(
      billingInput({ period: figmaPeriod, serviceMonth: '2027-01-01' }),
    );
    expect(expectedPoolAmountOf(periodRes.source!)).toBe(2_490_000n);
  });
});

describe('PurchaseInvoicePoolService.buildLicenseLotLinkFacts (who submits the invoice of a lot, QĐ-118d, Owner 28/11/2026)', () => {
  const lotOf = (over: Record<string, unknown>) => ({
    id: 'lot-1',
    organizationId: 'org-1',
    purpose: 'STOCK',
    requestId: null,
    invoiceActualMinor: null,
    responsibleItAdminEmployeeId: 'it-1',
    planId: 'plan-1',
    licenseCount: 3,
    unitPriceMinor: 1_000_000n,
    ...over,
  });
  const build = (lot: Record<string, unknown>, actorEmployeeId: string, scope: readonly string[] = []) =>
    new PurchaseInvoicePoolService(
      undefined as never,
      undefined as never,
      undefined as never,
      undefined as never,
      { findLot: jest.fn().mockResolvedValue(lot) } as never,
    ).buildLicenseLotLinkFacts({
      licenseLotId: 'lot-1',
      serviceMonth: '2026-11-01',
      scope,
      actorEmployeeId,
      invoices: {
        requestFacts: jest.fn().mockResolvedValue({ departmentId: 'dept-1', costCenterId: 'cc-1' }),
      } as never,
      catalog: {
        getPlanVendorId: jest.fn().mockResolvedValue('vendor-1'),
        getPlanOriginalPrice: jest.fn().mockResolvedValue(null),
      } as never,
    });

  it.each(['STOCK', 'OPENING', 'REPLACEMENT'])(
    'refuses an IT Admin who does not answer for a %s lot',
    async (purpose) => {
      await expect(build(lotOf({ purpose }), 'it-2')).rejects.toMatchObject({ reason: 'NOT_RESPONSIBLE' });
    },
  );

  it('refuses everyone when a lot of another purpose names no IT Admin, and lets the responsible IT Admin submit', async () => {
    await expect(build(lotOf({ responsibleItAdminEmployeeId: null }), 'it-1')).rejects.toMatchObject({
      reason: 'NOT_RESPONSIBLE',
    });
    await expect(build(lotOf({}), 'it-1')).resolves.toMatchObject({ link: { kind: 'LICENSE_LOT' } });
  });

  it('keeps the lot bought for a request by the department of the request, whoever answers for the lot', async () => {
    const lot = lotOf({ purpose: 'REQUEST', requestId: 'req-1', responsibleItAdminEmployeeId: 'it-9' });
    await expect(build(lot, 'it-1', ['dept-1'])).resolves.toMatchObject({ requestCostCenterId: 'cc-1' });
    await expect(build(lot, 'it-1', ['dept-2'])).rejects.toMatchObject({ reason: 'LINK_NOT_FOUND' });
  });
});
