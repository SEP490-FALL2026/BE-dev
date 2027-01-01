import { Prisma } from '../../../../generated/prisma/client';
import type { FinanceApi } from '../../../finance/public/finance.api';
import { PurchaseInvoicePlanService } from '../purchase-invoice-plan.service';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import { toDetail } from '../purchase-invoice.mapper';
import type { PurchaseInvoiceRow } from '../purchase-invoice.repo';

function makePlanService(exactRate: { id: string; rate: string } | null) {
  const finance = {
    findExactRate: jest.fn(() =>
      Promise.resolve(
        exactRate
          ? { id: exactRate.id, currency: 'USD', rateDate: '2026-12-01', rate: exactRate.rate, source: 'VCB' }
          : null,
      ),
    ),
    parseMoney: jest.fn((input: { amount: string; currency: string }) =>
      Promise.resolve({ amountMinor: BigInt(Math.round(Number(input.amount) * 100)), currency: input.currency }),
    ),
  } as unknown as FinanceApi;
  return new PurchaseInvoicePlanService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    finance,
    {} as never,
  );
}

describe('B10 exchange validation & detail mapping', () => {
  it('validates exchange in SPEC §3.6(6) order (currency -> rateDate -> RATE_TABLE exact match -> netOriginal)', async () => {
    const svc = makePlanService({ id: '00000000-0000-4000-8000-000000000099', rate: '26350.00' });

    // Currency mismatch
    await expect(
      svc.validateExchange({
        issuedOn: '2026-12-02',
        unitPriceOriginal: { amount: '10.00', currency: 'USD' },
        exchange: {
          currency: 'EUR',
          rate: '28000',
          rateDate: '2026-12-01',
          source: 'MANUAL',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 0,
        },
      }),
    ).rejects.toMatchObject({ reason: 'EXCHANGE_CURRENCY_MISMATCH' } satisfies Partial<PurchaseInvoiceRefusedError>);

    // Rate date after issue
    await expect(
      svc.validateExchange({
        issuedOn: '2026-12-01',
        unitPriceOriginal: { amount: '10.00', currency: 'USD' },
        exchange: {
          currency: 'USD',
          rate: '26350',
          rateDate: '2026-12-02',
          source: 'MANUAL',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 0,
        },
      }),
    ).rejects.toMatchObject({ reason: 'EXCHANGE_RATE_AFTER_ISSUE' } satisfies Partial<PurchaseInvoiceRefusedError>);

    // RATE_TABLE mismatch -> EXCHANGE_RATE_NOT_IN_TABLE (never downgraded to MANUAL)
    await expect(
      svc.validateExchange({
        issuedOn: '2026-12-02',
        unitPriceOriginal: { amount: '10.00', currency: 'USD' },
        exchange: {
          currency: 'USD',
          rate: '26351',
          rateDate: '2026-12-01',
          source: 'RATE_TABLE',
          netOriginal: { amount: '100.00' },
          cardFeeBp: 250,
        },
      }),
    ).rejects.toMatchObject({ reason: 'EXCHANGE_RATE_NOT_IN_TABLE' } satisfies Partial<PurchaseInvoiceRefusedError>);

    // RATE_TABLE exact Decimal equality ("26350" == "26350.00")
    const ok = await svc.validateExchange({
      issuedOn: '2026-12-02',
      unitPriceOriginal: { amount: '10.00', currency: 'USD' },
      exchange: {
        currency: 'USD',
        rate: '26350',
        rateDate: '2026-12-01',
        source: 'RATE_TABLE',
        netOriginal: { amount: '100.00' },
        cardFeeBp: 250,
      },
    });
    expect(ok).toMatchObject({
      currency: 'USD',
      source: 'RATE_TABLE',
      exchangeRateId: '00000000-0000-4000-8000-000000000099',
      netOriginalMinor: 10000n,
      cardFeeBp: 250,
    });
  });

  it('maps confirmation (snapshot true/false), returned, and exchange blocks on detail', () => {
    const baseRow = {
      id: '00000000-0000-4000-8000-000000000001',
      organizationId: '00000000-0000-4000-8000-000000000002',
      state: 'CONFIRMED',
      label: 'NEW_PURCHASE',
      serviceMonth: new Date(Date.UTC(2026, 11, 1)),
      periodIndex: 1,
      periodCount: 1,
      matchResult: 'MATCHED',
      flags: [],
      linkKind: 'REQUEST',
      requestId: '00000000-0000-4000-8000-000000000003',
      subscriptionId: null,
      provisioningTaskId: null,
      seatPurchaseId: null,
      licenseLotId: null,
      sellerName: null,
      vendorId: '00000000-0000-4000-8000-000000000004',
      number: 'INV-1',
      issuedOn: new Date(Date.UTC(2026, 11, 1)),
      quantity: 5,
      unitPriceOriginalMinor: 1000n,
      unitPriceOriginalCurrency: 'USD',
      netMinor: 2635000n,
      deductibleTaxMinor: 0n,
      nonDeductibleTaxMinor: 0n,
      paymentSource: 'COMPANY_CARD',
      chargedCostCenterId: null,
      submittedByEmployeeId: '00000000-0000-4000-8000-000000000005',
      submittedAt: new Date('2026-12-01T10:00:00Z'),
      decidedByEmployeeId: '00000000-0000-4000-8000-000000000006',
      decidedAt: new Date('2026-12-02T10:00:00Z'),
      returnReason: null,
      resubmissionOfId: null,
      invoiceId: '00000000-0000-4000-8000-000000000007',
    } as unknown as PurchaseInvoiceRow;

    const legacyDetail = toDetail(baseRow, {
      documents: [],
      resubmittedAsId: null,
      originalMinorUnits: 2,
      decisionRecord: null,
      legacyActor: { fullName: 'Tran Thi Hoa', employeeCode: 'NV-FIN1' },
      exchangeRecord: {
        id: '00000000-0000-4000-8000-000000000010',
        organizationId: baseRow.organizationId,
        purchaseInvoiceId: baseRow.id,
        currency: 'USD',
        rate: new Prisma.Decimal('26350'),
        rateDate: new Date(Date.UTC(2026, 11, 1)),
        source: 'RATE_TABLE',
        exchangeRateId: '00000000-0000-4000-8000-000000000099',
        netOriginalMinor: 10000n,
        cardFeeBp: 250,
        createdAt: new Date('2026-12-01T10:00:00Z'),
      },
    });
    expect(legacyDetail.confirmation).toEqual({
      by: {
        employeeId: '00000000-0000-4000-8000-000000000006',
        fullName: 'Tran Thi Hoa',
        employeeCode: 'NV-FIN1',
        role: 'FINANCE',
      },
      snapshot: false,
      at: '2026-12-02T10:00:00.000Z',
      statement: null,
      statementVersion: null,
      verifiedVia: null,
      verifiedEmail: null,
    });
    expect(legacyDetail.returned).toBeNull();
    expect(legacyDetail.exchange).toMatchObject({
      currency: 'USD',
      rate: '26350',
      rateDate: '2026-12-01',
      source: 'RATE_TABLE',
      netOriginal: { amount: '100.00', currency: 'USD' },
      cardFeeBp: 250,
    });

    const snapshotReturned = toDetail(
      { ...baseRow, state: 'RETURNED', returnReason: 'Wrong tax' } as unknown as PurchaseInvoiceRow,
      {
        documents: [],
        resubmittedAsId: null,
        originalMinorUnits: 2,
        decisionRecord: {
          id: '00000000-0000-4000-8000-000000000020',
          organizationId: baseRow.organizationId,
          purchaseInvoiceId: baseRow.id,
          decision: 'RETURNED',
          actorEmployeeId: '00000000-0000-4000-8000-000000000006',
          actorAppUserId: '00000000-0000-4000-8000-000000000099',
          actorRole: 'FINANCE',
          actorFullName: 'Tran Thi Hoa',
          actorEmployeeCode: 'NV-FIN1',
          decidedAt: new Date('2026-12-02T11:00:00Z'),
          statement: null,
          statementVersion: null,
          signingChallengeId: null,
          verifiedVia: null,
          verifiedEmail: null,
          returnReason: 'Wrong tax',
          createdAt: new Date('2026-12-02T11:00:00Z'),
        },
      },
    );
    expect(snapshotReturned.confirmation).toBeNull();
    expect(snapshotReturned.returned).toEqual({
      by: {
        employeeId: '00000000-0000-4000-8000-000000000006',
        fullName: 'Tran Thi Hoa',
        employeeCode: 'NV-FIN1',
        role: 'FINANCE',
      },
      snapshot: true,
      at: '2026-12-02T11:00:00.000Z',
      reason: 'Wrong tax',
    });
  });
});
