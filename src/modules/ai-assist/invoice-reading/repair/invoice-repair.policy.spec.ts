import { readFileSync } from 'node:fs';
import type { InvoiceParsedV2, InvoiceTextSource } from '../../ai-service/ai-contract-v2.types';
import { fieldsOf } from '../invoice-reading.types';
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
  repairs?: Array<[string, string | null]>;
}

const vd = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const vdR1 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r1.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const vdR2 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r2.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const vdR3 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r3.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const vdR4 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r4.json', 'utf8')) as { invoice: VdInvoiceCase[] };
const F2_IDS = new Set([
  'F1c',
  'F3',
  'F3b',
  'F3c',
  'F3d',
  'F3d2',
  'F3e',
  'F3f',
  'F3g',
  'F3g2',
  'F3g5',
  'F3g3',
  'F3g4',
  'F3h',
  'F3i',
  'F3j',
  'F3j2',
  'F3k',
  'F3k2',
  'F3k3',
  'F3l',
  'F3m',
  'F4',
  'F4b',
  'F4c',
  'F4d',
  'F4e',
  'F4f',
]);
const R1B_IDS = new Set(['R3a', 'R3b', 'R3i', 'R3c', 'R3d', 'R3e', 'R3f', 'R3g', 'R3h', 'R4a', 'R4b', 'R4c', 'R4d']);
const f2Cases = vd.invoice.filter((c) => F2_IDS.has(c.id));
const r1bCases = vdR1.invoice.filter((c) => R1B_IDS.has(c.id));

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

describe('invoice G4-FIX F2 repairs (VD-F1c, VD-F3..F3m, VD-F4..F4f)', () => {
  for (const c of f2Cases) {
    it(`VD-${c.id} repairs and maps invoice per SPEC`, () => {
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
      if (c.repairs !== undefined) {
        if (c.repairs.length === 0) {
          expect(mapped.repairs).toBeUndefined();
        } else {
          expect(mapped.repairs).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
        }
      }
    });
  }

  it('strips repairs in fieldsOf so API schema stays unchanged', () => {
    const f3b = f2Cases.find((c) => c.id === 'F3b')!;
    const mapped = mapInvoice(toParsed(f3b), f3b.locale, f3b.businessDate, f3b.textSource);
    expect(mapped.repairs).toHaveLength(2);
    const cleaned = fieldsOf({
      fields: JSON.parse(JSON.stringify(mapped)) as Parameters<typeof fieldsOf>[0]['fields'],
    });
    expect(cleaned).not.toBeNull();
    expect(cleaned).not.toHaveProperty('repairs');
  });

  it('keeps matching remaining 9 lines when model drops a middle line of a 10-line invoice', () => {
    const rows = Array.from({ length: 10 }, (_, i) => `${i + 1} Plan ${i + 1} 2 100.000 200.000`);
    const sourceText = ['STT Tên hàng Số lượng Đơn giá Thành tiền', ...rows, 'Đơn vị tiền: VND'].join('\n');
    const lines = Array.from({ length: 10 }, (_, i) => i)
      .filter((i) => i !== 4)
      .map((i) => ({
        description: { text: `Plan ${i + 1}` },
        quantity: { text: i === 7 ? '9' : '2' },
        unitPrice: { text: '100.000' },
        amount: { text: '200.000' },
        period: null,
      }));
    const mapped = mapInvoice(
      {
        sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'VND' },
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines,
      },
      'vi',
      '2026-12-18',
    );
    expect(mapped.lines).toHaveLength(9);
    expect(mapped.lines[6].quantity).toEqual({ status: 'NEEDS_CHECK', value: '2', reason: 'AMBIGUOUS' });
    expect(mapped.lines[0].quantity).toEqual({ status: 'VERIFIED', value: '2' });
  });

  it('keeps taxTotal when a shorter aggregate tax line follows a longer tax line with the same amount', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'HÓA ĐƠN GTGT',
          'Đơn vị tiền: VND',
          'Plan Pro 1 4.200.000 4.200.000',
          'Thuế môi trường 0% 0',
          'Thuế GTGT 10% 420.000',
          'Tổng thuế 420.000',
          'Tổng cộng 4.620.000',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'VND' },
          subtotal: { text: '4.200.000' },
          taxTotal: { text: '420.000' },
          total: { text: '4.620.000' },
          taxLines: [
            { label: { text: 'Thuế GTGT 10%' }, rate: { text: '10%' }, amount: { text: '420.000' } },
            { label: { text: 'Thuế môi trường 0%' }, rate: { text: '0%' }, amount: { text: '0' } },
          ],
        },
        lines: [],
      },
      'vi',
      '2026-12-18',
    );
    expect(mapped.fields.taxTotal).toEqual({ status: 'VERIFIED', value: '420000' });
    expect(mapped.repairs).toBeUndefined();
  });
});

describe('invoice G4-FIX R1b repairs (VD-R3a..R3i, VD-R4a..R4d, VD-R26)', () => {
  for (const c of r1bCases) {
    it(`VD-${c.id} repairs and maps invoice per SPEC 0.6`, () => {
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
      if (c.repairs !== undefined) {
        if (c.repairs.length === 0) {
          expect(mapped.repairs).toBeUndefined();
        } else {
          expect(mapped.repairs).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
        }
      }
    });
  }

  it('VD-R26 records original model taxLines.2.label path in repairs even when aggregate tax row is removed', () => {
    const f4f = f2Cases.find((c) => c.id === 'F4f')!;
    const mapped = mapInvoice(toParsed(f4f), f4f.locale, f4f.businessDate, f4f.textSource);
    expect(mapped.repairs).toContainEqual({ path: 'taxLines.2.label', text: 'Phí môi trường 96.000 VND' });
  });

  it('strips trailing tax amount with glued currency symbol per P13', () => {
    const mapped = mapInvoice(
      {
        sourceText: 'HÓA ĐƠN\nĐơn vị tiền: VND\nThuế GTGT 15.000đ\nTổng thuế 15.000',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: { text: 'VND' },
          subtotal: null,
          taxTotal: { text: '15.000' },
          total: null,
          taxLines: [{ label: { text: 'Thuế GTGT 15.000đ' }, rate: null, amount: { text: '15.000' } }],
        },
        lines: [],
      },
      'vi',
      '2026-12-18',
    );
    expect(mapped.taxLines?.[0]?.label).toEqual({ status: 'NEEDS_CHECK', value: 'Thuế GTGT', reason: 'AMBIGUOUS' });
    expect(mapped.repairs).toEqual([{ path: 'taxLines.0.label', text: 'Thuế GTGT 15.000đ' }]);
  });
});

describe('invoice G4-FIX R2 (Q4, Q5, Q6, Q7)', () => {
  for (const c of vdR2.invoice) {
    it(`VD-${c.id} repairs and maps invoice per SPEC 0.7`, () => {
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
      if (c.repairs !== undefined) {
        if (c.repairs.length === 0) {
          expect(mapped.repairs).toBeUndefined();
        } else {
          expect(mapped.repairs).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
        }
      }
    });
  }
});

describe('invoice G4-FIX R3 (U7, U8, U9, U10)', () => {
  for (const c of vdR3.invoice) {
    it(`VD-${c.id} repairs and maps invoice per SPEC 0.8`, () => {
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
      if (c.repairs !== undefined) {
        if (c.repairs.length === 0) {
          expect(mapped.repairs).toBeUndefined();
        } else {
          expect(mapped.repairs).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
        }
      }
    });
  }
});

describe('invoice G4-FIX R4 (W3)', () => {
  for (const c of vdR4.invoice) {
    it(`VD-${c.id} repairs and maps invoice per SPEC 0.9`, () => {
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
      if (c.repairs !== undefined) {
        if (c.repairs.length === 0) {
          expect(mapped.repairs).toBeUndefined();
        } else {
          expect(mapped.repairs).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
        }
      }
    });
  }
});

describe('invoice G-4..G-6 guards (SPEC-ARA-V5 §3.5)', () => {
  const baseLines = [
    {
      description: { text: 'Team reporting seat' },
      quantity: { text: '3' },
      unitPrice: { text: '20.00' },
      amount: { text: '60.00' },
      period: null,
    },
  ];
  const emptyHeader = {
    vendorInvoiceNumber: null,
    issuedOn: null,
    sellerName: null,
    currency: null,
    subtotal: null,
    taxTotal: null,
    total: null,
  };

  it('G-4 strips glued unit when currency symbol follows description', () => {
    const mapped = mapInvoice(
      {
        sourceText: 'Description Unit Amount Unit price Qty\nTeam reporting seat $60.00 $20.00 3',
        pageCount: 1,
        textTruncated: false,
        header: emptyHeader,
        lines: baseLines,
      },
      'en',
      '2026-12-15',
    );
    expect(mapped.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Team reporting',
      reason: 'AMBIGUOUS',
    });
  });

  it('G-5 strips glued unit in pipe-delimited description-unit table', () => {
    const mapped = mapInvoice(
      {
        sourceText: 'Description | Unit | Amount | Unit price | Qty\nTeam reporting seat | 60.00 | 20.00 | 3',
        pageCount: 1,
        textTruncated: false,
        header: emptyHeader,
        lines: baseLines,
      },
      'en',
      '2026-12-15',
    );
    expect(mapped.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Team reporting',
      reason: 'AMBIGUOUS',
    });
  });

  it('G-6 turns off desc-unit table mode when a non-unit table header appears', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Description Unit Amount Unit price Qty',
          'Cloud backup seat 60.00 20.00 3',
          'Amount Description Qty Unit price',
          '60.00 Team reporting seat 3 20.00',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: emptyHeader,
        lines: baseLines,
      },
      'en',
      '2026-12-15',
    );
    expect(mapped.lines[0].description).toEqual({ status: 'VERIFIED', value: 'Team reporting seat' });
  });
});
