import { MoneyOutOfRangeError } from '../../../core/money/money.errors';
import type { FinanceApi } from '../../finance/public/finance.api';
import { AssessmentCompletionService } from './assessment-completion.service';
import { AssessmentQuoteRefusedError } from './assessment.errors';
import { QuoteService } from './quote.service';

describe('QĐ-111an: the quote of an assessment is in dong, the price the vendor quoted is only kept', () => {
  const parseMoney = jest.fn(({ amount, currency }: { amount: string; currency: string }) =>
    Promise.resolve({ amountMinor: BigInt(amount.replace('.', '')), currency }),
  );
  // `snapshotMoney` is not given on purpose: the quote converts nothing.
  const service = new QuoteService({ parseMoney } as unknown as FinanceApi);
  const quote = (
    unitPrice: { amount: string; currency: string },
    originalPrice?: { amount: string; currency: string },
  ) => ({
    unitPrice,
    ...(originalPrice ? { originalPrice } : {}),
    billingCycle: 'MONTHLY' as const,
    validFrom: '2026-11-01',
    validUntil: null,
  });

  beforeEach(() => jest.clearAllMocks());

  it('reads a quote in dong with no original price', async () => {
    await expect(service.read(quote({ amount: '200000', currency: 'VND' }), 'quote')).resolves.toEqual({
      unitPrice: { amountMinor: 200000n, currency: 'VND' },
      originalPrice: null,
      billingCycle: 'MONTHLY',
      validFrom: '2026-11-01',
      validUntil: null,
    });
  });

  it('keeps the price the vendor quoted in its own currency beside the quote in dong', async () => {
    const read = await service.read(
      quote({ amount: '203200', currency: 'VND' }, { amount: '8.00', currency: 'USD' }),
      'quote',
    );

    expect(read.unitPrice).toEqual({ amountMinor: 203200n, currency: 'VND' });
    expect(read.originalPrice).toEqual({ amountMinor: 800n, currency: 'USD' });
  });

  it('refuses a quote in another currency with QUOTE_PRICE_NOT_VND, before the amount is read', async () => {
    const refused = service.read(quote({ amount: '8.00', currency: 'USD' }), 'quote');

    await expect(refused).rejects.toThrow(AssessmentQuoteRefusedError);
    await expect(refused).rejects.toMatchObject({ reason: 'QUOTE_PRICE_NOT_VND' });
    expect(parseMoney).not.toHaveBeenCalled();
  });

  it('refuses a negative quote and a negative original price', async () => {
    await expect(service.read(quote({ amount: '-1', currency: 'VND' }), 'quote')).rejects.toThrow(MoneyOutOfRangeError);
    await expect(
      service.read(quote({ amount: '1', currency: 'VND' }, { amount: '-1.00', currency: 'USD' }), 'quote'),
    ).rejects.toThrow(MoneyOutOfRangeError);
  });

  it.each([['quote'], ['spend.quote']])(
    'names the field of the body in the money error it throws, and passes it to the finance facade, where the quote sits at %s',
    async (at) => {
      await expect(service.read(quote({ amount: '-1', currency: 'VND' }), at)).rejects.toMatchObject({
        path: `${at}.unitPrice`,
      });
      await expect(
        service.read(quote({ amount: '1', currency: 'VND' }, { amount: '-1.00', currency: 'USD' }), at),
      ).rejects.toMatchObject({ path: `${at}.originalPrice` });
      expect(parseMoney).toHaveBeenCalledWith(expect.anything(), `${at}.unitPrice`);
      expect(parseMoney).toHaveBeenCalledWith(expect.anything(), `${at}.originalPrice`);
    },
  );

  it('refuses to price a request from a quote kept in another currency (one an earlier release stored and no rate could convert): QUOTE_PRICE_NOT_VND', () => {
    const kept = {
      unitPrice: { amountMinor: 800n, currency: 'USD' },
      originalPrice: null,
      billingCycle: 'MONTHLY' as const,
      validFrom: '2026-01-01',
      validUntil: null,
    };
    const price = () => service.price(kept, { beneficiaries: 1, endDate: null }, { checkDate: '2026-10-23' });

    expect(price).toThrow(AssessmentQuoteRefusedError);
    expect(price).toThrow(expect.objectContaining({ reason: 'QUOTE_PRICE_NOT_VND' }) as Error);
  });

  it('prices the request from a quote kept in dong', () => {
    const kept = {
      unitPrice: { amountMinor: 200000n, currency: 'VND' },
      originalPrice: null,
      billingCycle: 'MONTHLY' as const,
      validFrom: '2026-01-01',
      validUntil: null,
    };

    const priced = service.price(kept, { beneficiaries: 2, endDate: null }, { checkDate: '2026-10-23' });

    expect(priced).toMatchObject({ status: 'PRICED', amount: { currency: 'VND' } });
  });

  it('still refuses a quote that ends before it begins', async () => {
    await expect(
      service.read({ ...quote({ amount: '1', currency: 'VND' }), validUntil: '2026-10-31' }, 'quote'),
    ).rejects.toMatchObject({ reason: 'QUOTE_PERIOD_INVALID' });
  });
});

describe('AssessmentCompletionService — Task 5b (#89, QĐ-116h): notify requester when termMonths is cleared', () => {
  const actor = {
    employeeId: 'it-1',
    appUserId: 'user-it-1',
    sessionId: 'sess-1',
    roles: ['IT_ADMIN'],
  } as never;

  function makeCompletion(termMonthsCleared: number | null) {
    const tx = {};
    const req = {
      id: 'req-1',
      organizationId: 'org-1',
      requesterEmployeeId: 'emp-req',
      beneficiaryEmployeeIds: ['emp-req'],
      termMonths: termMonthsCleared === null ? 6 : null,
    };
    const auditRecord = jest.fn().mockResolvedValue(undefined);
    const notifyInApp = jest.fn().mockResolvedValue(true);
    const service = new AssessmentCompletionService(
      { run: (fn: (t: unknown) => Promise<unknown>) => fn(tx) } as never,
      {
        lockProposal: jest.fn().mockResolvedValue(req),
        requireAssessor: jest.fn().mockResolvedValue({ bySubstitute: false }),
        requireProposalFacts: jest.fn().mockResolvedValue({
          assessment: {
            classification: 'PAID_LICENSED',
            controlLevel: 'MANAGED',
            dataSensitivity: 'LOW',
            opinionStatus: 'APPROVED',
            equivalentPlanId: null,
            provisioningType: 'K4',
            quote: { unitPrice: { amountMinor: 100n, currency: 'VND' }, billingCycle: 'ONE_TIME' },
          },
          proposal: { applicationId: 'app-1', planName: 'OneTime' },
        }),
        namesInternalApplication: jest.fn().mockResolvedValue(false),
        judgeChecklist: jest.fn().mockResolvedValue({ verdict: 'OK' }),
        finishStep: jest.fn().mockResolvedValue(false),
        keepChecklist: jest.fn().mockResolvedValue(undefined),
      } as never,
      {
        setPriced: jest.fn().mockResolvedValue(undefined),
        findById: jest.fn().mockResolvedValue(req),
      } as never,
      { complete: jest.fn().mockResolvedValue(undefined) } as never,
      { record: auditRecord } as never,
      { enterAfterAssessment: jest.fn().mockResolvedValue(undefined) } as never,
      {
        priceCompleted: jest.fn().mockResolvedValue({
          amount: { amountMinor: 100n, currency: 'VND' },
          amountMonths: null,
          budgetYear: 2026,
        }),
      } as never,
      { fit: jest.fn().mockResolvedValue({ request: req, termMonthsCleared }) } as never,
    );
    Object.assign(service, { notifications: { notifyInApp } });

    return { service, auditRecord, notifyInApp };
  }

  it('VD-23: notifies requester once when termMonths is cleared for K4, while keeping termMonthsCleared in audit', async () => {
    const { service, auditRecord, notifyInApp } = makeCompletion(6);

    await service.complete(actor, 'req-1', { checklist: { versionId: 'v1', answers: [] } as never });

    expect(notifyInApp).toHaveBeenCalledTimes(1);
    expect(notifyInApp).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        recipientEmployeeId: 'emp-req',
        code: 'REQUEST_TERM_MONTHS_CLEARED',
        subject: { type: 'ACCESS_REQUEST', id: 'req-1' },
        params: { requestId: 'req-1', clearedMonths: 6 },
      }),
    );
    expect(auditRecord).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'ACCESS_REQUEST.ASSESSMENT_COMPLETED',
        after: expect.objectContaining({ termMonthsCleared: 6 }) as unknown,
      }),
    );
  });

  it('VD-24: sends no extra notification when termMonths is unchanged', async () => {
    const { service, notifyInApp } = makeCompletion(null);

    await service.complete(actor, 'req-1', { checklist: { versionId: 'v1', answers: [] } as never });

    expect(notifyInApp).not.toHaveBeenCalled();
  });
});
