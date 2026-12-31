import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice } from '../invoice-span.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });

const makeRefundInvoice = (
  wrap: (n: string) => string,
  currency: string | null,
  extraLines: string[] = [],
): InvoiceParsedV2 => ({
  sourceText: [
    'CREDIT NOTE',
    ...extraLines,
    ...(currency ? [`Currency: ${currency}`] : []),
    `Seat 2 ${wrap('30.00')} ${wrap('60.00')}`,
    `Subtotal ${wrap('60.00')}`,
    `Tax ${wrap('6.00')}`,
    `Total ${wrap('66.00')}`,
  ].join('\n'),
  pageCount: 1,
  textTruncated: false,
  header: {
    vendorInvoiceNumber: null,
    issuedOn: null,
    sellerName: null,
    currency: toSpan(currency),
    subtotal: toSpan('60.00'),
    taxTotal: toSpan('6.00'),
    total: toSpan('66.00'),
  },
  lines: [
    {
      description: toSpan('Seat'),
      quantity: toSpan('2'),
      unitPrice: toSpan('30.00'),
      amount: toSpan('60.00'),
      period: null,
    },
  ],
});

describe('invoice INV-90 rule 5 R1 fixes and mutation killers', () => {
  it.each<[string, (n: string) => string, string]>([
    ['($60.00 USD)', (n) => `($${n} USD)`, 'USD'],
    ['( 60.00 USD )', (n) => `( ${n} USD )`, 'USD'],
    ['(US$60.00)', (n) => `(US$${n})`, 'USD'],
    ['(¥60.00)', (n) => `(¥${n})`, 'JPY'],
  ])('VD-S2a flags refund with currency symbol/ISO in parens as signConflict: %s', (_label, wrap, currency) => {
    const mapped = mapInvoice(makeRefundInvoice(wrap, currency), 'en', '2026-12-15', 'PDF_TEXT');
    const expected = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
    expect(mapped.lines[0].unitPrice).toEqual(expected);
    expect(mapped.lines[0].amount).toEqual(expected);
    expect(mapped.fields.subtotal).toEqual(expected);
    expect(mapped.fields.taxTotal).toEqual(expected);
    expect(mapped.fields.total).toEqual(expected);
    expect(mapped.signConflict).toBe(true);
  });

  it.each<[string, (n: string) => string]>([
    ['( 60.00 )', (n) => `( ${n} )`],
    ['($ 60.00)', (n) => `($ ${n})`],
  ])('VD-S2b applies rule 5 verbatim-safely when parens have spaces: %s', (_label, wrap) => {
    const mapped = mapInvoice(makeRefundInvoice(wrap, 'USD'), 'en', '2026-12-15', 'PDF_TEXT');
    expect(mapped.lines[0].unitPrice).toEqual({ value: '-30', status: 'VERIFIED' });
    expect(mapped.lines[0].amount).toEqual({ value: '-60', status: 'VERIFIED' });
    expect(mapped.fields.subtotal).toEqual({ value: '-60', status: 'VERIFIED' });
    expect(mapped.fields.taxTotal).toEqual({ value: '-6', status: 'VERIFIED' });
    expect(mapped.fields.total).toEqual({ value: '-66', status: 'VERIFIED' });
    expect(mapped.signConflict).toBeUndefined();
  });

  it.each<string>([
    'Địa chỉ: 12 Đường Láng, Hà Nội',
    'Điều chỉnh giảm cho hóa đơn 00000123 ngày 01/12/2026',
    'Mã số thuế: 0101243150 Điện thoại 02438123456',
  ])('VD-S2c ignores Vietnamese letter đ inside words when checking positive money outside parens: %s', (line) => {
    const mapped = mapInvoice(
      makeRefundInvoice((n) => `(${n})`, 'USD', [line]),
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.subtotal).toEqual({ value: '-60', status: 'VERIFIED' });
    expect(mapped.fields.taxTotal).toEqual({ value: '-6', status: 'VERIFIED' });
    expect(mapped.fields.total).toEqual({ value: '-66', status: 'VERIFIED' });
    expect(mapped.signConflict).toBeUndefined();
  });

  it('VD-S2d blocks all-negative rule 5 when integer foreign amounts have converted twins outside parens', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Mô tả SL Đơn giá (USD) Thành tiền (USD)',
          'Zentrix Pro 2 50 100',
          'Quy đổi (1.250.000) (2.500.000)',
          'Cộng tiền hàng 100',
          'Quy đổi (2.500.000)',
          'Thuế GTGT 10% 10',
          'Quy đổi (250.000)',
          'Tổng cộng 110',
          'Quy đổi (2.750.000)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('VND'),
          subtotal: toSpan('2.500.000'),
          taxTotal: toSpan('250.000'),
          total: toSpan('2.750.000'),
        },
        lines: [
          {
            description: toSpan('Zentrix Pro'),
            quantity: toSpan('2'),
            unitPrice: toSpan('1.250.000'),
            amount: toSpan('2.500.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    const expected = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
    expect(mapped.fields.subtotal).toEqual(expected);
    expect(mapped.fields.taxTotal).toEqual(expected);
    expect(mapped.fields.total).toEqual(expected);
    expect(mapped.signConflict).toBe(true);
  });

  it('VD-S2e blocks all-negative rule 5 when space-grouped JPY amounts have converted twins outside parens', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Mô tả SL Đơn giá (JPY) Thành tiền (JPY)',
          'Zentrix Pro 2 5 000 10 000',
          'Quy đổi (850.000) (1.700.000)',
          'Cộng tiền hàng 10 000',
          'Quy đổi (1.700.000)',
          'Thuế GTGT 10% 1 000',
          'Quy đổi (170.000)',
          'Tổng cộng 11 000',
          'Quy đổi (1.870.000)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('VND'),
          subtotal: toSpan('1.700.000'),
          taxTotal: toSpan('170.000'),
          total: toSpan('1.870.000'),
        },
        lines: [
          {
            description: toSpan('Zentrix Pro'),
            quantity: toSpan('2'),
            unitPrice: toSpan('850.000'),
            amount: toSpan('1.700.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    const expected = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
    expect(mapped.fields.subtotal).toEqual(expected);
    expect(mapped.fields.taxTotal).toEqual(expected);
    expect(mapped.fields.total).toEqual(expected);
    expect(mapped.signConflict).toBe(true);
  });

  it('M5 killer: rejects rule 5 when line amounts do not sum to subtotal even if tax and total match', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'CREDIT NOTE',
          'Currency: USD',
          'Seat 2 (30.00) (60.00)',
          'Subtotal (100.00)',
          'Tax 10% (10.00)',
          'Total (110.00)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('USD'),
          subtotal: toSpan('100.00'),
          taxTotal: toSpan('10.00'),
          total: toSpan('110.00'),
          taxLines: [{ label: toSpan('Tax 10%'), rate: toSpan('10'), amount: toSpan('10.00') }],
        },
        lines: [
          {
            description: toSpan('Seat'),
            quantity: toSpan('2'),
            unitPrice: toSpan('30.00'),
            amount: toSpan('60.00'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    const expected = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
    expect(mapped.fields.subtotal).toEqual(expected);
    expect(mapped.fields.taxTotal).toEqual(expected);
    expect(mapped.fields.total).toEqual(expected);
    expect(mapped.signConflict).toBe(true);
  });

  it('M2 killer: blocks all-negative rule 5 when an integer has a currency symbol outside parens', () => {
    const mapped = mapInvoice(
      makeRefundInvoice((n) => `(${n})`, 'USD', ['Surcharge $75']),
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.total).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });
    expect(mapped.signConflict).toBe(true);
  });

  it('M3 killer: blocks all-negative rule 5 when an integer has a standalone ISO code outside parens', () => {
    const mapped = mapInvoice(
      makeRefundInvoice((n) => `(${n})`, 'USD', ['Deposit 75 USD']),
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.total).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });
    expect(mapped.signConflict).toBe(true);
  });

  it('M6 killer: strips line period text from the clean row check so a discount line still flips', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Đơn vị tiền: VND',
          'Phí dịch vụ 1 1.000.000 1.000.000',
          'Giảm giá 11/2026 1 (200.000) (200.000)',
          'Cộng tiền hàng 800.000',
          'Thuế GTGT 80.000',
          'Tổng cộng 880.000',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('VND'),
          subtotal: toSpan('800.000'),
          taxTotal: toSpan('80.000'),
          total: toSpan('880.000'),
        },
        lines: [
          {
            description: toSpan('Phí dịch vụ'),
            quantity: toSpan('1'),
            unitPrice: toSpan('1.000.000'),
            amount: toSpan('1.000.000'),
            period: null,
          },
          {
            description: toSpan('Giảm giá'),
            quantity: toSpan('1'),
            unitPrice: toSpan('200.000'),
            amount: toSpan('200.000'),
            period: toSpan('11/2026'),
          },
        ],
      },
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[1].unitPrice).toEqual({ value: '-200000', status: 'VERIFIED' });
    expect(mapped.lines[1].amount).toEqual({ value: '-200000', status: 'VERIFIED' });
    expect(mapped.signConflict).toBeUndefined();
  });
});
