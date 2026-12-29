import { readFileSync } from 'node:fs';
import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { withoutDashCells } from './invoice-money-role.policy';
import { mapInvoice, type InvoiceLocale } from './invoice-span.policy';

const span = (text: string) => ({ text });
const invoice = (sourceText: string, amount: string | null = '160.00'): InvoiceParsedV2 => ({
  sourceText,
  textTruncated: false,
  pageCount: 1,
  header: {
    vendorInvoiceNumber: null,
    issuedOn: null,
    sellerName: null,
    currency: span('USD'),
    subtotal: null,
    taxTotal: null,
    total: null,
  },
  lines: [
    {
      description: span('Masala chai'),
      quantity: span('2'),
      unitPrice: span('80.00'),
      amount: amount ? span(amount) : null,
      period: null,
    },
  ],
});

describe('invoice money column roles', () => {
  it('accepts the matching row without using another row with the same description to downgrade it', () => {
    const raw = invoice('USD\nMasala chai 2 40.00 80.00\nMasala chai 4 40.00 160.00', '80.00');
    raw.lines[0].unitPrice = span('40.00');
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '40' });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '80' });
  });

  it.each(['-80.00', '−80.00', '(80.00)'])('preserves equivalent negative evidence in paired columns: %s', (amount) => {
    const raw = invoice('USD\nCredit service 2 (40.00) (80.00)', amount);
    raw.lines[0] = { ...raw.lines[0], description: span('Credit service'), unitPrice: span('(40.00)') };
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '-40' });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-80' });
  });

  it.each(['(106,50 €) (213,00 €)', '(106,50€) (213,00€)'])(
    'matches H5a trailing currency symbol in negative parens and money role evidence: %s',
    (printed) => {
      const raw = invoice(`EUR\nCredit service 2 ${printed}`, '-213,00');
      raw.header.currency = span('EUR');
      raw.lines[0] = {
        description: span('Credit service'),
        quantity: span('2'),
        unitPrice: span('-106,50'),
        amount: span('-213,00'),
        period: null,
      };
      const mapped = mapInvoice(raw, 'vi', '2026-12-15');
      expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '-106.5' });
      expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-213' });
    },
  );

  it.each([
    ['2 x Masala chai 80.00', '160.00'],
    ['Masala chai x2 80.00', '160.00'],
    ['2 x Masala chai 80.00', null],
    ['2 x Masala chai 80.00\n1 x Filter coffee 80.00\nTOTAL 160.00', '160.00'],
  ])('does not verify a lone printed amount as unit price: %s', (source, amount) => {
    const mapped = mapInvoice(invoice(`USD\n${source}`, amount), 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: '80', reason: 'AMBIGUOUS' });
    expect(mapped.fields.unitPriceOriginal).toEqual(mapped.lines[0].unitPrice);
    if (source.includes('TOTAL')) {
      expect(mapped.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: '160', reason: 'AMBIGUOUS' });
    }
  });

  it.each([
    ['2 x Masala chai 40.00 80.00', 'Masala chai', '2', '40.00', '80.00'],
    ['Item 2 40.00 80.00', 'Item', '2', '40.00', '80.00'],
    ['Widget Alpha (industrial grade) 12 4.20 50.40', 'Widget Alpha (industrial grade)', '12', '4.20', '50.40'],
    ['Masala chai\n2 40.00 80.00', 'Masala chai', '2', '40.00', '80.00'],
    ['1 x Filter coffee 55.00 55.00', 'Filter coffee', '1', '55.00', '55.00'],
  ])('preserves separate printed columns and wrapped rows: %s', (source, description, quantity, price, amount) => {
    const raw = invoice(`USD\n${source}`);
    raw.lines[0] = {
      description: span(description),
      quantity: span(quantity),
      unitPrice: span(price),
      amount: span(amount),
      period: null,
    };
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: String(Number(price)) });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: String(Number(amount)) });
  });

  it('preserves the existing equal-span guard when only one price is printed', () => {
    const raw = invoice('USD\n1 x Filter coffee 55.00', '55.00');
    raw.lines[0] = {
      ...raw.lines[0],
      description: span('Filter coffee'),
      quantity: span('1'),
      unitPrice: span('55.00'),
    };
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: '55', reason: 'AMBIGUOUS' });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '55' });
  });

  it('keeps OCR evidence under review rather than upgrading it', () => {
    const mapped = mapInvoice(invoice('USD\n2 x Masala chai 80.00\nTOTAL 160.00'), 'en', '2026-12-15', 'OCR');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: '80', reason: 'OCR' });
    expect(mapped.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: '160', reason: 'OCR' });
  });
});

describe('invoice INV-90 rule 6 multiplication evidence (VD-6a..6d)', () => {
  const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as {
    invoice: Array<{
      id: string;
      locale: InvoiceLocale;
      textSource: 'PDF_TEXT' | 'OCR';
      businessDate: string;
      sourceText: string;
      header: Record<string, string | null>;
      lines: Array<Record<string, string | null>>;
      taxLines: Array<Record<string, string | null>>;
      expect: Record<string, [string | null, string, string?]>;
      signConflict?: boolean;
      repairs?: Array<[string, string | null]>;
    }>;
  };
  const rule6Cases = vd.invoice.filter((c) => /^VD-6/u.test(c.id));
  const toSpan = (text: string | null) => (text === null ? null : { text });
  const getAt = (root: unknown, path: string): unknown =>
    path.split('.').reduce<unknown>((cur, key) => (cur as Record<string, unknown>)[key], root);

  for (const c of rule6Cases) {
    it(`${c.id} maps invoice per SPEC-INV-90`, () => {
      const mapped = mapInvoice(
        {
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
        },
        c.locale,
        c.businessDate,
        c.textSource,
      );
      for (const [path, [value, status, reason]] of Object.entries(c.expect)) {
        const actual = getAt(mapped, path);
        expect(actual).toEqual(reason !== undefined ? { value, status, reason } : { value, status });
      }
      if (c.signConflict !== undefined) expect(mapped.signConflict === true).toBe(c.signConflict);
      if (c.repairs !== undefined) {
        expect(mapped.repairs ?? []).toEqual(c.repairs.map(([path, text]) => ({ path, text })));
      }
    });
  }
});

describe('invoice D6-K #117 dash rules and dash cells (VD-K6)', () => {
  const mapSingle = (sourceText: string, amountText: string, locale: InvoiceLocale = 'vi') =>
    mapInvoice(
      {
        sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: locale === 'vi' ? { text: 'VND' } : { text: 'USD' },
          subtotal: null,
          taxTotal: null,
          total: { text: amountText },
        },
        lines: [],
      },
      locale,
      '2026-12-15',
    );

  it.each([
    ['a', 'VND\nPhí: ----- 1.250.000', '1.250.000', '1250000', 'vi'],
    ['b', 'VND\nPhí A | - | 1.250.000', '1.250.000', '1250000', 'vi'],
  ] as const)('VD-K6(%s) treats separator dashes as blank and keeps positive value', (_id, src, raw, expected, loc) => {
    const mapped = mapSingle(src, raw, loc);
    expect(mapped.fields.total).toEqual({ status: 'VERIFIED', value: expected });
    expect(mapped.signConflict).toBeUndefined();
  });

  it.each([
    ['c-space', 'VND\nPhí A  -  1.250.000', '1.250.000', 'vi'],
    ['c-tab', 'VND\nPhí A\t-\t1.250.000', '1.250.000', 'vi'],
    ['d', 'VND\nGiảm giá: -100.000', '100.000', 'vi'],
    ['e', 'USD\nDiscount ($100.00)', '100.00', 'en'],
    ['f', 'VND\nGiảm giá 10%: (100.000)', '100.000', 'vi'],
    ['g', 'VND\nGiảm trừ: (100.000) VND', '100.000', 'vi'],
    ['h', 'VND\nPhí (1.250.000 VND) cho tháng 11', '1.250.000', 'vi'],
    ['i', 'VND\nGiảm giá 1 (500.000) (500.000) Tháng 11/2026', '500.000', 'vi'],
    ['j', 'VND\nHoàn tiền (500.000) theo HĐ 12', '500.000', 'vi'],
    ['k', 'VND\nGiảm giá - 500.000 đ', '500.000', 'vi'],
    ['l', 'USD\nDiscount -$ 5.00', '5.00', 'en'],
    ['m', 'VND\nGiảm giá | - 500.000 | x', '500.000', 'vi'],
    ['n', 'VND\nChiết khấu   -      500.000', '500.000', 'vi'],
    ['o', 'VND\nGiảm giá: --100.000', '100.000', 'vi'],
    ['p', 'Tổng cộng 50.00 USD (1.250.000 VND)', '1.250.000', 'vi'],
  ] as const)('VD-K6(%s) leaves cell empty with signConflict', (_id, src, raw, loc) => {
    const mapped = mapSingle(src, raw, loc);
    expect(mapped.fields.total).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(mapped.signConflict).toBe(true);
  });

  it('keeps em-dash and en-dash cells unchanged', () => {
    for (const dash of ['—', '–']) {
      const mapped = mapSingle(`VND\nPhí A | ${dash} | 1.250.000`, '1.250.000', 'vi');
      expect(mapped.fields.total).toEqual({ status: 'VERIFIED', value: '1250000' });
    }
  });

  it('withoutDashCells clears standalone dash cells between pipes without touching space/tab dashes or double dashes', () => {
    expect(withoutDashCells('Phí A | - | 1.250.000')).toBe('Phí A |   | 1.250.000');
    expect(withoutDashCells('Phí A  -  1.250.000')).toBe('Phí A  -  1.250.000');
    expect(withoutDashCells('Phí A\t-\t1.250.000')).toBe('Phí A\t-\t1.250.000');
    expect(withoutDashCells('Giảm giá: --100.000')).toBe('Giảm giá: --100.000');
    expect(withoutDashCells('Phí: ----- 1.250.000')).toBe('Phí:       1.250.000');
  });
});
