import { mapInvoice, spanToValue } from './invoice-span.policy';

const span = (text: string) => ({ text });
const today = '2026-11-30';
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
    ['Mar 2026', '2026-03'],
    ['March 2026', '2026-03'],
    ['Tháng 11/2026', '2026-11'],
    ['thang 3 nam 2026', '2026-03'],
    ['T11/2026', '2026-11'],
    ['Nov 1 – Dec 1, 2026', '2026-11'],
    ['01/11/2026 – 30/11/2026', '2026-11'],
    ['Nov 2 – Dec 1, 2026', null],
    ['Dec 1, 2026 – Nov 30, 2026', null],
  ])('reads the service period %s conservatively', (text, value) => {
    expect(spanToValue(span(text), 'period', 'vi', text)).toEqual({
      status: value === null ? 'NEEDS_CHECK' : 'VERIFIED',
      value,
    });
  });

  it.each([
    ['03 May 2018', '2018-05-03'],
    ['May 3, 2018', '2018-05-03'],
    ['April 1, 2017', '2017-04-01'],
    ['1 Apr 2017', '2017-04-01'],
    ['Ngày 15 tháng 11 năm 2026', '2026-11-15'],
    ['15 tháng 11, 2026', '2026-11-15'],
    ['Feb 31, 2026', null],
  ])('reads a named issue date %s without accepting impossible dates', (text, value) => {
    expect(spanToValue(span(text), 'date', 'vi', text)).toEqual({
      status: value === null ? 'NEEDS_CHECK' : 'VERIFIED',
      value,
    });
  });

  it.each([
    ['€', 'EUR'],
    ['$', 'USD'],
    ['£', 'GBP'],
    ['₫', 'VND'],
    ['đ', 'VND'],
    ['VNĐ', 'VND'],
  ])('maps the currency symbol %s', (text, value) => {
    expect(spanToValue(span(text), 'currency', 'vi', text)).toEqual({ status: 'VERIFIED', value });
  });

  it('requires a check for a dollar sign when the invoice states a different currency', () => {
    expect(spanToValue(span('$'), 'currency', 'en', 'Currency AUD $9')).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
    });
  });

  it.each([
    ['5.000', '5000'],
    ['25.000', '25000'],
    ['508.000', '508000'],
    ['1.508.000', '1508000'],
    ['508.00', null],
    ['5.08', null],
    ['1.5', null],
  ])('interprets dot grouping in known VND: %s', (text, value) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: `VNĐ ${text}`,
        header: { ...parsed.header, currency: span('VNĐ'), subtotal: span(text) },
        lines: [],
      },
      'vi',
      today,
    );
    expect(reading.fields.netAmount).toEqual({ status: value === null ? 'NEEDS_CHECK' : 'VERIFIED', value });
  });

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
    const reading = mapInvoice(parsed, 'en', today);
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
      today,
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
