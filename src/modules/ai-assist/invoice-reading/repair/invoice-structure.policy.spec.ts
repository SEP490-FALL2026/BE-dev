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
const structureCases = vd.invoice.filter((c) => /^VD-[1234]/u.test(c.id));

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

describe('invoice INV-90 structure repairs (VD-1a..1p, VD-2a..4g)', () => {
  for (const c of structureCases) {
    it(`${c.id} maps invoice per SPEC-INV-90`, () => {
      const mapped = mapInvoice(toParsed(c), c.locale, c.businessDate, c.textSource);
      for (const [path, [value, status, reason]] of Object.entries(c.expect)) {
        const actual = getAt(mapped, path) as { value: string | null; status: string; reason?: string };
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

  it('does not apply rule 4 when two lines share the exact same description', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Mô tả SL Đơn giá Thành tiền',
          'Alpha 2 100,000 200,000',
          'Kỳ dịch vụ: Tháng 04/2026',
          'Alpha 2 100,000 200,000',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: null,
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [
          {
            description: toSpan('Alpha'),
            quantity: toSpan('2'),
            unitPrice: toSpan('100,000'),
            amount: toSpan('200,000'),
            period: toSpan('Tháng 04/2026'),
          },
          {
            description: toSpan('Alpha'),
            quantity: toSpan('2'),
            unitPrice: toSpan('100,000'),
            amount: toSpan('200,000'),
            period: toSpan('Tháng 04/2026'),
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[1].period).toEqual({ value: '2026-04', status: 'VERIFIED' });
    expect(mapped.repairs).toBeUndefined();
  });

  it('does not apply rule 4 when two lines share the same description with different amounts', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Mô tả SL Đơn giá Thành tiền',
          'Alpha 2 100,000 200,000',
          'Kỳ dịch vụ: Tháng 04/2026',
          'Alpha 3 100,000 300,000',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: null,
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [
          {
            description: toSpan('Alpha'),
            quantity: toSpan('2'),
            unitPrice: toSpan('100,000'),
            amount: toSpan('200,000'),
            period: toSpan('Tháng 04/2026'),
          },
          {
            description: toSpan('Alpha'),
            quantity: toSpan('3'),
            unitPrice: toSpan('100,000'),
            amount: toSpan('300,000'),
            period: toSpan('Tháng 04/2026'),
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.lines[0].period).toEqual({ value: '2026-04', status: 'VERIFIED' });
    expect(mapped.lines[1].period).toEqual({ value: '2026-04', status: 'VERIFIED' });
    expect(mapped.repairs).toBeUndefined();
  });

  it('keeps OCR fields at NEEDS_CHECK even after rule 2 repair', () => {
    const mapped = mapInvoice(
      {
        sourceText: 'Mô tả SL Đơn giá Thành tiền\n01 Alpha 2 100,000 200,000',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: null,
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [
          {
            description: toSpan('01 Alpha'),
            quantity: toSpan('2'),
            unitPrice: toSpan('100,000'),
            amount: toSpan('200,000'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
      'OCR',
    );
    expect(mapped.lines[0].description.value).toBe('Alpha');
    expect(mapped.lines[0].description.status).toBe('NEEDS_CHECK');
    expect(JSON.stringify(mapped)).not.toContain('VERIFIED');
  });
});
