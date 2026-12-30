import { readFileSync } from 'node:fs';
import type { z } from 'zod';
import { mapInvoice, type invoiceFieldsSchema } from '../invoice-span.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';
import { InvoicePrefillService } from './invoice-prefill.service';
import type { FinanceApi } from '../../../finance/public/finance.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { RequestsPurchaseInvoiceReadApi } from '../../../requests/public/requests-purchase-invoice-read.api';

type InvoiceFields = z.output<typeof invoiceFieldsSchema>;

const ok = (value: string | null) => ({ value, status: 'VERIFIED' as const });
const nf = () => ({ value: null, status: 'NOT_FOUND' as const });
const chk = (value: string | null, reason?: 'NOT_VERBATIM' | 'AMBIGUOUS' | 'FUTURE_DATE' | 'SUM_MISMATCH' | 'OCR') => ({
  value,
  status: 'NEEDS_CHECK' as const,
  ...(reason ? { reason } : {}),
});

function baseResult(overrides: Partial<InvoiceFields> = {}): InvoiceFields {
  return {
    fields: {
      vendorInvoiceNumber: ok('HD-001'),
      issuedOn: ok('2026-12-01'),
      servicePeriodMonth: ok('2026-12'),
      quantity: ok('10'),
      unitPriceOriginal: ok('1000000'),
      currency: ok('VND'),
      subtotal: ok('10000000'),
      total: ok('11000000'),
      netAmount: ok('10000000'),
      taxTotal: ok('1000000'),
      deductibleTax: nf(),
      nonDeductibleTax: nf(),
      paymentSource: nf(),
    },
    taxLines: [{ label: ok('Thuế GTGT 10%'), rate: ok('10'), amount: ok('1000000') }],
    lines: [
      {
        description: ok('Microsoft 365 Business'),
        quantity: ok('10'),
        unitPrice: ok('1000000'),
        amount: ok('10000000'),
        period: ok('2026-12'),
      },
    ],
    checks: [],
    textTruncated: false,
    ...overrides,
  };
}

describe('buildInvoicePrefill (SPEC §3.5)', () => {
  it.each(['PLAN', 'PRORATION', 'D2'] as const)('keeps a NEEDS_CHECK source unit price at CHECK for %s', (kind) => {
    const result = baseResult();
    const line = result.lines[0];
    line.description = ok(kind === 'PRORATION' ? 'Prorated seat' : 'Microsoft 365 Business');
    line.unitPrice = chk('1000000', 'AMBIGUOUS');
    if (kind === 'D2') {
      line.subscriptionLineId = 'line-1';
      result.lines.push({ ...line, subscriptionLineId: 'line-2' });
      line.unitPrice = ok('1000000');
    }
    const input = {
      result,
      textSource: 'PDF_TEXT' as const,
      target: { kind: 'SUBSCRIPTION' as const, subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
    };
    const out = buildInvoicePrefill(input);
    expect(out.body.unitPriceOriginal).toEqual({ amount: '1000000', currency: 'VND' });
    expect(out.cells.unitPriceOriginal.review).toBe('CHECK');
    if (kind !== 'PRORATION') {
      result.lines.forEach((item) => {
        item.unitPrice = ok('1000000');
      });
      expect(buildInvoicePrefill(input).cells.unitPriceOriginal.review).toBe('OK');
    }
  });
  it('prefills a clean VND invoice with GTGT 10% as non-deductible SAFE_DEFAULT CHECK', () => {
    const out = buildInvoicePrefill({
      result: baseResult(),
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      cardFeeBp: 0,
    });

    expect(out.body).toEqual({
      link: { requestId: '00000000-0000-4000-8000-000000000010' },
      vendorInvoiceNumber: 'HD-001',
      issuedOn: '2026-12-01',
      servicePeriodMonth: '2026-12',
      quantity: 10,
      unitPriceOriginal: { amount: '1000000', currency: 'VND' },
      netAmount: { amount: '10000000' },
      nonDeductibleTax: { amount: '1000000' },
      paymentSource: 'COMPANY_CARD',
    });
    expect(out.missing).toEqual([]);
    expect(out.cells.vendorInvoiceNumber.review).toBe('OK');
    expect(out.cells.nonDeductibleTax).toMatchObject({
      review: 'CHECK',
      reasons: ['TAX_NOT_DEDUCTIBLE_DEFAULT'],
    });
    expect(out.taxes[0]).toMatchObject({ deductible: false, basis: 'SAFE_DEFAULT', review: 'CHECK' });
  });

  it('gives OK on tax cells only with positive proof (subtotal === total and both VERIFIED, C2)', () => {
    const r = baseResult({
      fields: {
        ...baseResult().fields,
        vendorInvoiceNumber: ok('OAI-1'),
        subtotal: ok('5000000'),
        total: ok('5000000'),
        netAmount: ok('5000000'),
        taxTotal: ok(null),
      },
      taxLines: [],
    });
    const out = buildInvoicePrefill({
      result: r,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      cardFeeBp: 0,
    });
    expect(out.cells.deductibleTax.review).toBe('OK');
    expect(out.cells.nonDeductibleTax.review).toBe('OK');

    const rLegacy = baseResult({
      fields: { ...r.fields, subtotal: undefined, total: undefined, taxTotal: undefined },
      taxLines: undefined,
    });
    const outLegacy = buildInvoicePrefill({
      result: rLegacy,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      cardFeeBp: 0,
    });
    expect(outLegacy.cells.nonDeductibleTax.review).toBe('CHECK');
    expect(outLegacy.cells.nonDeductibleTax.reasons).toEqual(
      expect.arrayContaining(['TAX_NOT_FOUND', 'LEGACY_READING']),
    );
  });

  it('converts foreign currency using rate table + FX_CARD_FEE_BP and never defaults unknown currency to VND', () => {
    const usd = baseResult({
      fields: {
        ...baseResult().fields,
        vendorInvoiceNumber: ok('SL-1'),
        currency: ok('USD'),
        subtotal: ok('100.00'),
        total: ok('110.00'),
        netAmount: nf(),
        taxTotal: ok('10.00'),
      },
      taxLines: [{ label: ok('VAT'), rate: ok('10'), amount: ok('10.00') }],
      lines: [
        {
          description: ok('Slack Pro'),
          quantity: ok('10'),
          unitPrice: ok('10.00'),
          amount: ok('100.00'),
          period: ok('2026-12'),
        },
      ],
    });

    const out = buildInvoicePrefill({
      result: usd,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      exchangeRate: { currency: 'USD', rate: '26350', rateDate: '2026-12-01' },
      cardFeeBp: 250,
    });
    expect(out.body.netAmount).toEqual({ amount: '2700875' });
    expect(out.body.nonDeductibleTax).toEqual({ amount: '270088' });
    expect(out.cells.netAmount.reasons).toEqual(expect.arrayContaining(['FX_CONVERTED', 'FX_CARD_FEE']));

    const unknown = baseResult({ fields: { ...usd.fields, currency: ok(null) } });
    const outUnknown = buildInvoicePrefill({
      result: unknown,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      cardFeeBp: 0,
    });
    expect(outUnknown.body.netAmount).toBeUndefined();
    expect(outUnknown.cells.netAmount.reasons).toContain('CURRENCY_UNKNOWN');
  });

  it('rejects credit note (subtotal <= 0) as missing with CREDIT_NOTE and falls back period to earliestDuePeriod (Q-9 C)', () => {
    const credit = baseResult({
      fields: {
        ...baseResult().fields,
        vendorInvoiceNumber: ok('CN-1'),
        subtotal: ok('-500000'),
        total: ok('-500000'),
        netAmount: ok('-500000'),
        taxTotal: ok(null),
      },
      taxLines: [],
      lines: [
        { description: ok('Refund'), quantity: ok(null), unitPrice: ok(null), amount: ok('-500000'), period: ok(null) },
      ],
    });
    const out = buildInvoicePrefill({
      result: credit,
      textSource: 'OCR',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      earliestDuePeriod: '2026-11',
      numberTaken: true,
      cardFeeBp: 0,
    });
    expect(out.body.netAmount).toBeUndefined();
    expect(out.cells.netAmount.reasons).toContain('CREDIT_NOTE');
    expect(out.body.servicePeriodMonth).toBe('2026-11');
    expect(out.cells.servicePeriodMonth.reasons).toEqual(expect.arrayContaining(['FROM_DUE_PERIOD', 'OCR']));
    expect(out.warnings).toContain('NUMBER_TAKEN');
  });

  it('pushes fields to CHECK when arithmetic checks fire', () => {
    const r = baseResult({
      fields: { ...baseResult().fields, issuedOn: chk('2027-01-01', 'FUTURE_DATE') },
      checks: ['LINE_AMOUNT_MISMATCH', 'FUTURE_ISSUE_DATE'],
    });
    const out = buildInvoicePrefill({
      result: r,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      cardFeeBp: 0,
    });
    expect(out.cells.quantity.review).toBe('CHECK');
    expect(out.cells.unitPriceOriginal.review).toBe('CHECK');
    expect(out.cells.issuedOn.review).toBe('CHECK');
    expect(out.warnings).toEqual(['LINE_AMOUNT_MISMATCH', 'FUTURE_ISSUE_DATE']);
  });

  it('prefills EV-02 (>=2 PLAN lines) for REQUEST target using targetPlanName without MIXED_LINES', () => {
    const ev02 = baseResult({
      fields: {
        ...baseResult().fields,
        vendorInvoiceNumber: ok('HD-EV02'),
        subtotal: ok('3800000'),
        taxTotal: ok('304000'),
        total: ok('4104000'),
      },
      lines: [
        {
          description: ok('Microsoft 365 Business Standard'),
          quantity: ok('10'),
          unitPrice: ok('300000'),
          amount: ok('3000000'),
          period: ok('2026-12'),
        },
        {
          description: ok('Visio Plan 2'),
          quantity: ok('2'),
          unitPrice: ok('400000'),
          amount: ok('800000'),
          period: ok('2026-12'),
        },
      ],
      taxLines: [{ label: ok('GTGT 8%'), rate: ok('8'), amount: ok('304000') }],
    });
    const out = buildInvoicePrefill({
      result: ev02,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      targetPlanName: 'Microsoft 365 Business Standard',
      cardFeeBp: 0,
    });
    expect(out.layout).toEqual(expect.arrayContaining(['D2', 'D6']));
    expect(out.body.quantity).toBe(10);
    expect(out.body.unitPriceOriginal).toEqual({ amount: '300000', currency: 'VND' });
    expect(out.cells.quantity.reasons).not.toContain('MIXED_LINES');
    expect(out.cells.unitPriceOriginal.reasons).not.toContain('MIXED_LINES');
    expect(out.missing).toEqual([]);
  });

  it('marks link as NONE/CHECK/LINK_UNKNOWN and omits body.link when targetExists returns false (M-2)', async () => {
    const requests = {
      prefillContext: jest.fn().mockResolvedValue({
        targetPlanName: null,
        liveSubscriptionLineIds: [],
        earliestDuePeriod: null,
        numberTaken: false,
      }),
      targetExists: jest.fn().mockResolvedValue(false),
    } as unknown as RequestsPurchaseInvoiceReadApi;
    const finance = { rateOn: jest.fn().mockResolvedValue(null) } as unknown as FinanceApi;
    const operatingParameters = { getValue: jest.fn().mockResolvedValue(0) } as unknown as OperatingParametersApi;

    const service = new InvoicePrefillService(requests, finance, operatingParameters);
    const out = await service.compute('org-1', baseResult(), 'PDF_TEXT', {
      kind: 'REQUEST',
      requestId: '00000000-0000-4000-8000-000000000999',
    });

    expect(out.body.link).toBeUndefined();
    expect(out.cells.link).toEqual({ origin: 'NONE', review: 'CHECK', reasons: ['LINK_UNKNOWN'] });
    expect(out.missing).toContain('link');
  });

  it('VD-F3n marks prefill quantity CHECK when VD-F3b repairs quantity without layout reasons', () => {
    const span = (text: string) => ({ text });
    const mapped = mapInvoice(
      {
        sourceText:
          'STT Tên hàng ĐVT Số lượng Đơn giá Thành tiền\n2 Khóa 40 cổng truy cập Bộ 1 2.500.000 2.500.000\nĐơn vị tiền: VND',
        textTruncated: false,
        pageCount: 1,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('VND'),
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [
          {
            description: span('Khóa 40 cổng truy cập Bộ 1'),
            quantity: span('40'),
            unitPrice: span('2.500.000'),
            amount: span('2.500.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-18',
    );
    const out = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000010' },
      cardFeeBp: 0,
    });
    expect(out.body.quantity).toBe(1);
    expect(out.cells.quantity).toEqual({ origin: 'READ', review: 'CHECK', reasons: [] });
  });

  it('VD-F3n2 marks summed subscription quantity CHECK when one line quantity is NEEDS_CHECK', () => {
    const result = baseResult({
      lines: [
        {
          description: ok('Plan A'),
          quantity: ok('2'),
          unitPrice: ok('100000'),
          amount: ok('200000'),
          period: ok('2026-12'),
          subscriptionLineId: '00000000-0000-4000-8000-000000000001',
        },
        {
          description: ok('Plan B'),
          quantity: chk('3', 'AMBIGUOUS'),
          unitPrice: ok('100000'),
          amount: ok('300000'),
          period: ok('2026-12'),
          subscriptionLineId: '00000000-0000-4000-8000-000000000002',
        },
      ],
      checks: [],
    });
    const out = buildInvoicePrefill({
      result,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
    });
    expect(out.body.quantity).toBe(5);
    expect(out.cells.quantity).toEqual({ origin: 'READ', review: 'CHECK', reasons: [] });
  });

  it('VD-7b leaves netAmount empty with CREDIT_NOTE (or EXCHANGE_RATE_MISSING without rate) for VD-5a', () => {
    const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as {
      invoice: Array<{
        id: string;
        locale: 'vi' | 'en';
        textSource: 'PDF_TEXT' | 'OCR';
        businessDate: string;
        sourceText: string;
        header: Record<string, string | null>;
        lines: Array<Record<string, string | null>>;
        taxLines: Array<Record<string, string | null>>;
      }>;
    };
    const c = vd.invoice.find((item) => item.id === 'VD-5a')!;
    const span = (text: string | null) => (text === null ? null : { text });
    const mapped = mapInvoice(
      {
        sourceText: c.sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: span(c.header.vendorInvoiceNumber),
          issuedOn: span(c.header.issuedOn),
          sellerName: null,
          currency: span(c.header.currency),
          subtotal: span(c.header.subtotal),
          taxTotal: span(c.header.taxTotal),
          total: span(c.header.total),
          taxLines: c.taxLines.map((t) => ({ label: span(t.label), rate: span(t.rate), amount: span(t.amount) })),
        },
        lines: c.lines.map((l) => ({
          description: span(l.description),
          quantity: span(l.quantity),
          unitPrice: span(l.unitPrice),
          amount: span(l.amount),
          period: span(l.period),
        })),
      },
      c.locale,
      c.businessDate,
      c.textSource,
    );
    const withRate = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '25000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(withRate.body.netAmount).toBeUndefined();
    expect(withRate.cells.netAmount.reasons).toContain('CREDIT_NOTE');

    const withoutRate = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(withoutRate.body.netAmount).toBeUndefined();
    expect(withoutRate.cells.netAmount.reasons).toContain('EXCHANGE_RATE_MISSING');
  });

  it('VD-S2a does not prefill netAmount when refund amounts are printed as ($60.00 USD)', () => {
    const span = (text: string | null) => (text === null ? null : { text });
    const mapped = mapInvoice(
      {
        sourceText: [
          'Currency: USD',
          'Seat 2 ($30.00 USD) ($60.00 USD)',
          'Subtotal ($60.00 USD)',
          'Tax ($6.00 USD)',
          'Total ($66.00 USD)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('USD'),
          subtotal: span('60.00'),
          taxTotal: span('6.00'),
          total: span('66.00'),
        },
        lines: [
          {
            description: span('Seat'),
            quantity: span('2'),
            unitPrice: span('30.00'),
            amount: span('60.00'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    const out = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '25000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(mapped.signConflict).toBe(true);
    expect(out.body.netAmount).toBeUndefined();
    expect(out.body.deductibleTax).toBeUndefined();
  });
});
