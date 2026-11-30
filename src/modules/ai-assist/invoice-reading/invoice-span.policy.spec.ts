import { mapInvoice, spanToValue } from './invoice-span.policy';

const span = (text: string) => ({ text });
const now = new Date('2026-11-30T00:00:00Z');
const parsed = {
  sourceText: 'INV-18 2026-11-20 USD Vendor 20.00 2.00 22.00 Plan 2 10.00 2026-11',
  textTruncated: false,
  pageCount: 1,
  header: {
    vendorInvoiceNumber: span('INV-18'),
    issuedOn: span('2026-11-20'),
    sellerName: span('Vendor'),
    currency: span('USD'),
    subtotal: span('20.00'),
    taxTotal: span('2.00'),
    total: span('22.00'),
  },
  lines: [
    {
      description: span('Plan'),
      quantity: span('2'),
      unitPrice: span('10.00'),
      amount: span('20.00'),
      period: span('2026-11'),
    },
  ],
};

describe('invoice PDF spans', () => {
  it.each([
    ['1,234', 'number'],
    ['03/04/2026', 'date'],
  ] as const)('requires a check when %s is ambiguous', (text, kind) => {
    expect(spanToValue(span(text), kind, 'en', text)).toEqual({ status: 'NEEDS_CHECK', value: null });
  });

  it('does not verify a value outside the PDF text', () => {
    expect(spanToValue(span('5'), 'number', 'en', '4')).toEqual({ status: 'NEEDS_CHECK', value: null });
  });

  it('prefills one line and leaves foreign VND conversion to IT', () => {
    const reading = mapInvoice(parsed, 'en', now);
    expect(reading.fields.quantity).toEqual({ status: 'VERIFIED', value: '2' });
    expect(reading.fields.netAmount).toEqual({ status: 'MANUAL_ONLY', value: null });
    expect(reading.checks).toEqual([]);
  });

  it('exposes a list for a multiple-line invoice and checks the four deterministic comparisons', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: parsed.sourceText + ' 2027-11-20 33.00 11.00',
        header: { ...parsed.header, issuedOn: span('2027-11-20'), total: span('33.00') },
        lines: [parsed.lines[0], { ...parsed.lines[0], amount: span('11.00') }],
      },
      'en',
      now,
    );
    expect(reading.lines).toHaveLength(2);
    expect(reading.fields.quantity.status).toBe('MANUAL_ONLY');
    expect(reading.fields.unitPriceOriginal.status).toBe('MANUAL_ONLY');
    expect(reading.checks).toEqual([
      'LINE_AMOUNT_MISMATCH',
      'SUBTOTAL_MISMATCH',
      'TOTAL_MISMATCH',
      'FUTURE_ISSUE_DATE',
    ]);
  });
});
