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
});
