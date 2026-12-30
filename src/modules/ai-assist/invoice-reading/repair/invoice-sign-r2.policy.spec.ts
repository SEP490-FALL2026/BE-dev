import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';
import { buildInvoicePrefill } from '../prefill/invoice-prefill.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const emptyAmbiguous = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };

function makeSingleLineInvoice(
  wrap: (n: string) => string,
  opts: {
    currency: string | null;
    locale: InvoiceLocale;
    unit: string;
    tax: string;
    total: string;
    extraLines?: string[];
  },
): InvoiceParsedV2 {
  return {
    sourceText: [
      ...(opts.extraLines ?? []),
      ...(opts.currency ? [`Currency: ${opts.currency}`] : []),
      `Gói Figma 1 ${wrap(opts.unit)} ${wrap(opts.unit)}`,
      `Subtotal ${wrap(opts.unit)}`,
      `Tax ${wrap(opts.tax)}`,
      `Total ${wrap(opts.total)}`,
    ].join('\n'),
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: toSpan(opts.currency),
      subtotal: toSpan(opts.unit),
      taxTotal: toSpan(opts.tax),
      total: toSpan(opts.total),
    },
    lines: [
      {
        description: toSpan('Gói Figma'),
        quantity: toSpan('1'),
        unitPrice: toSpan(opts.unit),
        amount: toSpan(opts.unit),
        period: null,
      },
    ],
  };
}

function prefillOf(mapped: ReturnType<typeof mapInvoice>, currency?: string) {
  return buildInvoicePrefill({
    result: mapped,
    textSource: 'PDF_TEXT',
    target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
    ...(currency && currency !== 'VND' ? { exchangeRate: { currency, rate: '25000', rateDate: '2026-12-01' } } : {}),
    cardFeeBp: 0,
    signConflict: mapped.signConflict === true,
  });
}

describe('invoice INV-90 rule 5 R2 clean-occurrence & trailing/bracket guards (VD-T1a..T1g)', () => {
  it('VD-T1a blocks (3.000.000 đồng) with signConflict and empty prefill', () => {
    const raw = makeSingleLineInvoice((n) => `(${n} đồng)`, {
      currency: 'VND',
      locale: 'vi',
      unit: '3.000.000',
      tax: '300.000',
      total: '3.300.000',
    });
    const mapped = mapInvoice(raw, 'vi', '2026-12-15', 'PDF_TEXT');
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
    expect(prefillOf(mapped, 'VND').body.netAmount).toBeUndefined();
  });

  it('VD-T1b blocks en-dash –3.000.000 (U+2013) with signConflict and empty prefill', () => {
    const raw = makeSingleLineInvoice((n) => `\u2013${n}`, {
      currency: 'VND',
      locale: 'vi',
      unit: '3.000.000',
      tax: '300.000',
      total: '3.300.000',
    });
    const mapped = mapInvoice(raw, 'vi', '2026-12-15', 'PDF_TEXT');
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
    expect(prefillOf(mapped, 'VND').body.netAmount).toBeUndefined();
  });

  it.each<[string, (n: string) => string]>([
    ['(3.000.000 VND)', (n) => `(${n} VND)`],
    ['(VND 3.000.000)', (n) => `(VND ${n})`],
    ['(3.000.000 vnd)', (n) => `(${n} vnd)`],
  ])('VD-T1c blocks ISO code VND in parens with signConflict: %s', (_label, wrap) => {
    const raw = makeSingleLineInvoice(wrap, {
      currency: 'VND',
      locale: 'vi',
      unit: '3.000.000',
      tax: '300.000',
      total: '3.300.000',
    });
    const mapped = mapInvoice(raw, 'vi', '2026-12-15', 'PDF_TEXT');
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
  });

  it.each<[string, (n: string) => string, string]>([
    ['(US $60.00)', (n) => `(US $${n})`, 'USD'],
    ['(60.00 usd)', (n) => `(${n} usd)`, 'USD'],
    ['-US$60.00', (n) => `-US$${n}`, 'USD'],
    ['-USD 60.00', (n) => `-USD ${n}`, 'USD'],
    ['-£60.00', (n) => `-£${n}`, 'GBP'],
    ['(S$60.00)', (n) => `(S$${n})`, 'SGD'],
    ['-¥60.00', (n) => `-¥${n}`, 'JPY'],
  ])('VD-T1d blocks currency-decorated negative/paren forms with signConflict: %s', (_label, wrap, currency) => {
    const raw = makeSingleLineInvoice(wrap, {
      currency,
      locale: 'en',
      unit: '60.00',
      tax: '6.00',
      total: '66.00',
    });
    const mapped = mapInvoice(raw, 'en', '2026-12-15', 'PDF_TEXT');
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
    expect(prefillOf(mapped, currency).body.netAmount).toBeUndefined();
  });

  it('VD-T1e keeps bare (3.000.000) refund negative VERIFIED', () => {
    const raw = makeSingleLineInvoice((n) => `(${n})`, {
      currency: 'VND',
      locale: 'vi',
      unit: '3.000.000',
      tax: '300.000',
      total: '3.300.000',
      extraLines: ['HÓA ĐƠN ĐIỀU CHỈNH GIẢM'],
    });
    const mapped = mapInvoice(raw, 'vi', '2026-12-15', 'PDF_TEXT');
    expect(mapped.fields.subtotal).toEqual({ value: '-3000000', status: 'VERIFIED' });
    expect(mapped.fields.taxTotal).toEqual({ value: '-300000', status: 'VERIFIED' });
    expect(mapped.fields.total).toEqual({ value: '-3300000', status: 'VERIFIED' });
    expect(mapped.signConflict).toBeUndefined();
  });

  it('VD-T1f keeps total outside parens positive VERIFIED when line is (3.000.000 đồng)', () => {
    const mapped = mapInvoice(
      {
        sourceText: ['VND', 'Gói Figma 1 (3.000.000 đồng) (3.000.000 đồng)', 'Thuế 300.000', 'Tổng 3.300.000'].join(
          '\n',
        ),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('VND'),
          subtotal: null,
          taxTotal: toSpan('300.000'),
          total: toSpan('3.300.000'),
        },
        lines: [
          {
            description: toSpan('Gói Figma'),
            quantity: toSpan('1'),
            unitPrice: toSpan('3.000.000'),
            amount: toSpan('3.000.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[0].amount).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual({ value: '3300000', status: 'VERIFIED' });
    expect(mapped.signConflict).toBe(true);
  });

  it.each<[string, (n: string) => string]>([
    ['60.00-', (n) => `${n}-`],
    ['60.00 CR', (n) => `${n} CR`],
    ['[60.00]', (n) => `[${n}]`],
  ])('VD-T1g blocks trailing sign and bracketed amount with signConflict: %s', (_label, wrap) => {
    const raw = makeSingleLineInvoice(wrap, {
      currency: 'USD',
      locale: 'en',
      unit: '60.00',
      tax: '6.00',
      total: '66.00',
    });
    const mapped = mapInvoice(raw, 'en', '2026-12-15', 'PDF_TEXT');
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
    expect(prefillOf(mapped, 'USD').body.netAmount).toBeUndefined();
  });
});
