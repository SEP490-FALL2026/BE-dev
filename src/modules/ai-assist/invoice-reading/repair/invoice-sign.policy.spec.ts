import { readFileSync } from 'node:fs';
import type { InvoiceParsedV2, InvoiceTextSource } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';

interface VdInv90Case {
  id: string;
  note?: string;
  locale: InvoiceLocale;
  textSource: InvoiceTextSource;
  businessDate: string;
  sourceText: string;
  header: {
    vendorInvoiceNumber: string | null;
    issuedOn: string | null;
    currency: string | null;
    subtotal: string | null;
    taxTotal: string | null;
    total: string | null;
  };
  lines: Array<{
    description: string | null;
    quantity: string | null;
    unitPrice: string | null;
    amount: string | null;
    period: string | null;
  }>;
  taxLines: Array<{
    label: string | null;
    rate: string | null;
    amount: string | null;
  }>;
  expect: Record<string, [string | null, string, string?]>;
  signConflict?: boolean;
  repairs?: Array<[string, string | null]>;
}

const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as { invoice: VdInv90Case[] };
const signCases = vd.invoice.filter((c) => /^VD-5/u.test(c.id));

const toSpan = (text: string | null) => (text === null ? null : { text });

function toParsed(c: VdInv90Case): InvoiceParsedV2 {
  return {
    sourceText: c.sourceText,
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: toSpan(c.header.vendorInvoiceNumber),
      issuedOn: toSpan(c.header.issuedOn),
      sellerName: null,
      currency: toSpan(c.header.currency),
      subtotal: toSpan(c.header.subtotal),
      taxTotal: toSpan(c.header.taxTotal),
      total: toSpan(c.header.total),
      taxLines: c.taxLines.map((t) => ({
        label: toSpan(t.label),
        rate: toSpan(t.rate),
        amount: toSpan(t.amount),
      })),
    },
    lines: c.lines.map((l) => ({
      description: toSpan(l.description),
      quantity: toSpan(l.quantity),
      unitPrice: toSpan(l.unitPrice),
      amount: toSpan(l.amount),
      period: toSpan(l.period),
    })),
  };
}

function getAt(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((cur, key) => (cur as Record<string, unknown>)[key], root);
}

describe('invoice INV-90 rule 5 parenthesized amounts (VD-5a..5z)', () => {
  for (const c of signCases) {
    it(`${c.id} maps invoice per SPEC-INV-90`, () => {
      const mapped = mapInvoice(toParsed(c), c.locale, c.businessDate, c.textSource);
      for (const [path, [value, status, reason]] of Object.entries(c.expect)) {
        const actual = getAt(mapped, path);
        expect(actual).toEqual(reason !== undefined ? { value, status, reason } : { value, status });
      }
      if (c.signConflict !== undefined) {
        expect(mapped.signConflict === true).toBe(c.signConflict);
      }
      if (c.repairs !== undefined) {
        expect(mapped.repairs ?? []).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
      }
    });
  }

  it('keeps OCR credit-note amounts at NEEDS_CHECK (reason OCR) even after rule 5', () => {
    const vd5a = signCases.find((c) => c.id === 'VD-5a')!;
    const mapped = mapInvoice(toParsed(vd5a), vd5a.locale, vd5a.businessDate, 'OCR');
    expect(mapped.fields.total).toEqual({ value: '-12962.4', status: 'NEEDS_CHECK', reason: 'OCR' });
    expect(JSON.stringify(mapped)).not.toContain('VERIFIED');
  });

  it('MUT-11c killer: does not negate a clean parenthesized unitPrice when quantity is missing', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Currency: USD',
          'Gateway',
          'List price (300.00)',
          'Amount 250.00',
          'Subtotal 250.00',
          'Tax 25.00',
          'Total 275.00',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('USD'),
          subtotal: toSpan('250.00'),
          taxTotal: toSpan('25.00'),
          total: toSpan('275.00'),
        },
        lines: [
          {
            description: toSpan('Gateway'),
            quantity: null,
            unitPrice: toSpan('300.00'),
            amount: toSpan('250.00'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[0].unitPrice).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });
    expect(mapped.signConflict).toBe(true);
  });

  it('MUT-12 killer: rejects partial discount line when the same amount also appears outside brackets', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'VND',
          'Mô tả SL Đơn giá Thành tiền',
          'Figma 2 4.000.000 8.000.000',
          'Giảm giá 1 (500.000) (500.000)',
          'Cộng tiền hàng 7.500.000',
          'Thuế GTGT 10% 750.000',
          'Tổng cộng 8.250.000',
          'Tham khảo 500.000',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('VND'),
          subtotal: toSpan('7.500.000'),
          taxTotal: toSpan('750.000'),
          total: toSpan('8.250.000'),
        },
        lines: [
          {
            description: toSpan('Figma'),
            quantity: toSpan('2'),
            unitPrice: toSpan('4.000.000'),
            amount: toSpan('8.000.000'),
            period: null,
          },
          {
            description: toSpan('Giảm giá'),
            quantity: toSpan('1'),
            unitPrice: toSpan('500.000'),
            amount: toSpan('500.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[1].unitPrice).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });
    expect(mapped.signConflict).toBe(true);
  });

  it('MUT-14g killer: blocks all-negative flip when positive money remains outside brackets on other rows', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'VND',
          'Figma 2',
          'Đơn giá 50.00 USD',
          'Quy đổi (1.000.000 đ)',
          'Thành tiền 100.00 USD',
          'Quy đổi (2.000.000 đ)',
          'Cộng tiền hàng 100.00 USD',
          'Quy đổi (2.000.000 đ)',
          'Thuế GTGT 10% 10.00 USD',
          'Quy đổi (200.000 đ)',
          'Tổng cộng 110.00 USD',
          'Quy đổi (2.200.000 đ)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('VND'),
          subtotal: toSpan('2.000.000'),
          taxTotal: toSpan('200.000'),
          total: toSpan('2.200.000'),
          taxLines: [{ label: toSpan('Thuế GTGT 10%'), rate: toSpan('10'), amount: toSpan('200.000') }],
        },
        lines: [
          {
            description: toSpan('Figma'),
            quantity: toSpan('2'),
            unitPrice: toSpan('1.000.000'),
            amount: toSpan('2.000.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.total).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' });
    expect(mapped.signConflict).toBe(true);
  });

  const makeRefundInvoice = (
    wrap: (n: string) => string,
    currency: string | null,
    extraLines: string[] = [],
  ): InvoiceParsedV2 => ({
    sourceText: [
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

  it('M6 killer: strips line period text from clean credit row check so rule 5 still applies', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Currency: USD',
          'Seat 11/2026 2 (30.00) (60.00)',
          'Subtotal (60.00)',
          'Tax (6.00)',
          'Total (66.00)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: toSpan('USD'),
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
            period: toSpan('11/2026'),
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[0].unitPrice).toEqual({ value: '-30', status: 'VERIFIED' });
    expect(mapped.lines[0].amount).toEqual({ value: '-60', status: 'VERIFIED' });
    expect(mapped.fields.subtotal).toEqual({ value: '-60', status: 'VERIFIED' });
    expect(mapped.fields.taxTotal).toEqual({ value: '-6', status: 'VERIFIED' });
    expect(mapped.fields.total).toEqual({ value: '-66', status: 'VERIFIED' });
    expect(mapped.signConflict).toBeUndefined();
  });
});
