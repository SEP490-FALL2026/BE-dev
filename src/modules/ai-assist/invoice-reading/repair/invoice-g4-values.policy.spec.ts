import { readFileSync } from 'node:fs';
import type { InvoiceParsedV2, InvoiceTextSource } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';

interface VdInvoiceCase {
  id: string;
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
  expect: Record<string, [string | null, string, string?] | number>;
}

const vd = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const vdR1 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r1.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const F1B_IDS = new Set([
  'F1',
  'F1b',
  'F1d',
  'F1d2',
  'F1e',
  'F1f',
  'F1g',
  'F2',
  'F2b',
  'F2c',
  'F2d',
  'F2e',
  'F2f',
  'F2g',
  'F2h',
  'F2i',
  'F5',
  'F5b',
  'F5b2',
]);
const R1A_IDS = new Set([
  'R1a',
  'R1b',
  'R1c',
  'R1d',
  'R1e',
  'R1f',
  'R1g',
  'R2a',
  'R2b',
  'R2c',
  'R2d',
  'R2e',
  'R2f',
  'R2g',
  'R2h',
  'R5a',
  'R5d',
  'R5b',
  'R5c',
]);
const f1bCases = vd.invoice.filter((c) => F1B_IDS.has(c.id));
const r1aCases = vdR1.invoice.filter((c) => R1A_IDS.has(c.id));

const toSpan = (text: string | null) => (text === null ? null : { text });

function toParsed(c: VdInvoiceCase): InvoiceParsedV2 {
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

describe('invoice G4-FIX F1b values (VD-F1..F2i, VD-F5..F5b2)', () => {
  for (const c of f1bCases) {
    it(`VD-${c.id} maps invoice values per SPEC`, () => {
      const mapped = mapInvoice(toParsed(c), c.locale, c.businessDate, c.textSource);
      for (const [path, expected] of Object.entries(c.expect)) {
        const actual = getAt(mapped, path);
        if (typeof expected === 'number') {
          expect(actual).toBe(expected);
        } else {
          const [value, status, reason] = expected;
          const cell = actual as { value: string | null; status: string; reason?: string };
          expect({ value: cell.value, status: cell.status }).toEqual({ value, status });
          if (reason !== undefined) expect(cell.reason).toBe(reason);
        }
      }
    });
  }
});

describe('invoice G4-FIX R1a values (VD-R1a..R1g, VD-R2a..R2h, VD-R5a..R5d)', () => {
  for (const c of r1aCases) {
    it(`VD-${c.id} maps invoice values per SPEC 0.6`, () => {
      const mapped = mapInvoice(toParsed(c), c.locale, c.businessDate, c.textSource);
      for (const [path, expected] of Object.entries(c.expect)) {
        const actual = getAt(mapped, path);
        if (typeof expected === 'number') {
          expect(actual).toBe(expected);
        } else {
          const [value, status, reason] = expected;
          const cell = actual as { value: string | null; status: string; reason?: string };
          expect({ value: cell.value, status: cell.status }).toEqual({ value, status });
          if (reason !== undefined) expect(cell.reason).toBe(reason);
        }
      }
    });
  }

  it.each([
    ['left-glued letter', 'Số hóa đơn INV15/11/2026\nNgày lập: 18/11/2026'],
    ['right-glued letter', 'Số hóa đơn 15/11/2026A\nNgày lập: 18/11/2026'],
  ])('VD-R1g rejects one-sided letter-glued date (%s)', (_label, sourceText) => {
    const mapped = mapInvoice(
      {
        sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: { text: '15/11/2026' },
          sellerName: null,
          currency: null,
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [],
      },
      'vi',
      '2026-12-18',
      'PDF_TEXT',
    );
    expect(mapped.fields.issuedOn).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'NOT_VERBATIM' });
  });
});
