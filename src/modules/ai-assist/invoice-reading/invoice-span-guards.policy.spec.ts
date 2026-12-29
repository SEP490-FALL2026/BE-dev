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

describe('invoice span evidence guards', () => {
  it.each([
    ['Tax (8.25%):', '8.25', 'Tax'],
    ['VAT, 20%', '20', 'VAT'],
    ['GST at 18%', '18', 'GST'],
  ])('normalizes cosmetic tax label punctuation and connectors: %s', (label, rate, expected) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: `${label} 18.88`,
        header: { ...parsed.header, taxLines: [{ label: span(label), rate: span(rate), amount: span('18.88') }] },
        lines: [],
      },
      'en',
      today,
    );
    expect(reading.taxLines?.[0].label).toEqual({ status: 'VERIFIED', value: expected });
    expect(reading.taxLines?.[0].amount).toEqual({ status: 'VERIFIED', value: '18.88' });
  });

  it('retains an inclusive tax qualifier only when it is part of the supplied label', () => {
    for (const label of ['incl. GST', 'GST']) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: 'incl. GST 5% 18.10',
          header: { ...parsed.header, taxLines: [{ label: span(label), rate: span('5'), amount: span('18.10') }] },
          lines: [],
        },
        'en',
        today,
      );
      expect(reading.taxLines?.[0].label).toEqual({ status: 'VERIFIED', value: label });
    }
  });

  it('keeps legacy currency filtering only between money columns (M-2)', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Plan 50.00 2 5.00 all 50.00',
        lines: [{ ...parsed.lines[0], description: span('Plan'), unitPrice: span('5.00'), amount: span('50.00') }],
      },
      'en',
      today,
    );
    expect(reading.lines[0].description).toEqual({ status: 'NEEDS_CHECK', value: 'Plan', reason: 'AMBIGUOUS' });
  });

  it.each([
    ['Prorated seat 1 6.25 2026-12', null, 'NEEDS_CHECK'],
    ['Prorated seat 1 6.25 16.25 6.250', null, 'NEEDS_CHECK'],
    ['Rebill 1 6.25 6.25', null, 'VERIFIED'],
    ['Rebill 1 6.25 6.25\nSubtotal 6.25', '6.25', 'VERIFIED'],
    ['Prorated seat 1 6.25\nSubtotal 6.25', '6.25', 'NEEDS_CHECK'],
  ] as const)('R1 requires a separately printed unit price in %s', (sourceText, subtotal, status) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText,
        header: { ...parsed.header, subtotal: subtotal ? span(subtotal) : null, taxTotal: null, total: null },
        lines: [{ ...parsed.lines[0], unitPrice: span('6.25'), amount: span('6.25') }],
      },
      'en',
      today,
    );
    expect(reading.lines[0].unitPrice).toEqual(
      status === 'VERIFIED' ? { status, value: '6.25' } : { status, value: '6.25', reason: 'AMBIGUOUS' },
    );
    expect(reading.lines[0].amount).toEqual({ status: 'VERIFIED', value: '6.25' });
    expect(reading.fields.unitPriceOriginal).toEqual(reading.lines[0].unitPrice);
  });

  it.each([
    ['Visio Plan 2 2 400.00 800.00', 'Visio Plan', true],
    ['Discount applied 2 400.00 800.00', 'Discount', true],
    ['Visio Plan2 2 400.00 800.00', 'Visio Plan', true],
    ['XVisio Plan 2 400.00 800.00', 'Visio Plan', true],
    ['Visio Plan 2 2 400.00 800.00', 'Visio Plan 2', false],
    ['Visio Plan | 2 | USD $ 400.00 800.00', 'Visio Plan', false],
    ['Plan 2 x 400.00 800.00', 'Plan', false],
    ['Plan X 2 400.00 800.00', 'Plan', true],
    ['Plan 2 x extra 400.00 800.00', 'Plan', true],
    ['Visio Plan\n2 400.00 800.00', 'Visio Plan', false],
    ['400.00 800.00\nVisio Plan', 'Visio Plan', false],
  ] as const)('R2 checks truncated descriptions on the same source line: %s', (sourceText, description, truncated) => {
    const value =
      sourceText === 'Visio Plan 2 2 400.00 800.00' && description === 'Visio Plan' ? 'Visio Plan 2' : description;
    for (const textSource of ['PDF_TEXT', 'OCR'] as const) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText,
          lines: [
            { ...parsed.lines[0], description: span(description), unitPrice: span('400.00'), amount: span('800.00') },
          ],
        },
        'en',
        today,
        textSource,
      );
      expect(reading.lines[0].description).toEqual(
        truncated
          ? { status: 'NEEDS_CHECK', value, reason: 'AMBIGUOUS' }
          : textSource === 'OCR'
            ? { status: 'NEEDS_CHECK', value, reason: 'OCR' }
            : { status: 'VERIFIED', value },
      );
    }
  });

  it.each([
    ['Tax 10', '10', 'Tax'],
    ['VAT 21', '21', 'VAT'],
    ['Tiền thuế GTGT 8%', '8', 'Tiền thuế GTGT'],
    ['Sample Tax1 (4.70%)', '4.70', 'Sample Tax1'],
    ['VAT 210', '21', 'VAT 210'],
    ['VAT 10', '21', 'VAT 10'],
    ['Tax1', null, 'Tax1'],
    ['Sample Tax1', '1', 'Sample Tax1'],
    ['Tax10', '10', 'Tax10'],
    ['Tax(10%)', '10', 'Tax'],
    ['Tax (10%)', '10', 'Tax'],
  ])('R4 removes only the matching tax-rate suffix from %s', (label, rate, expected) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: `${label} ${rate ?? ''} 18.88`,
        header: {
          ...parsed.header,
          taxLines: [{ label: span(label), rate: rate ? span(rate) : null, amount: span('18.88') }],
        },
        lines: [],
      },
      'en',
      today,
    );
    expect(reading.taxLines?.[0].label).toEqual({ status: 'VERIFIED', value: expected });
  });

  it.each([
    [
      [
        ['Tax', '5.00'],
        ['Tax', '7.00'],
        ['Total tax', '12.00'],
      ],
      ['5', '7'],
    ],
    [
      [
        ['Total tax', '12.00'],
        ['Tax', '5.00'],
        ['Tax', '7.00'],
      ],
      ['5', '7'],
    ],
    [
      [
        ['Tax', '0.10'],
        ['Tax', '0.20'],
        ['Total tax', '0.30'],
      ],
      ['0.1', '0.2'],
    ],
    [
      [
        ['Tax', '5.00'],
        ['Tax', '7.00'],
        ['Total tax', '9.00'],
      ],
      ['5', '7', '9'],
    ],
    [
      [
        ['Tax', '5.00'],
        ['Total tax', '5.00'],
      ],
      ['5', '5'],
    ],
    [
      [
        ['Tax', '5.00'],
        ['Tax', '7.00'],
        ['Total tax', null],
      ],
      ['5', '7', null],
    ],
  ])('R5 removes an aggregate tax row only with at least three known amounts: %s', (rows, expected) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: rows.map(([label, amount]) => `${label} ${amount ?? ''}`).join('\n'),
        header: {
          ...parsed.header,
          taxLines: rows.map(([label, amount]) => ({
            label: span(label ?? ''),
            rate: null,
            amount: amount ? span(amount) : null,
          })),
        },
        lines: [],
      },
      'en',
      today,
    );
    expect(reading.taxLines?.map((line) => line.amount.value)).toEqual(expected);
  });

  it.each([
    [['5', '5', '0'], '10', ['5', '5', '0']],
    [['0', '0', '0'], '0', ['0', '0', '0']],
    [['5', '5', '10'], '10', ['5', '5']],
    [['5', '5', '10'], '20', ['5', '5', '10']],
    [['5', '5', '10'], null, ['5', '5']],
  ] as const)(
    'M-1 removes only a positive aggregate matching known taxTotal: %s, %s',
    (amounts, taxTotal, expected) => {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `Tax ${amounts[0]} Tax ${amounts[1]} Total tax ${amounts[2]} Tax total ${taxTotal ?? ''}`,
          header: {
            ...parsed.header,
            taxTotal: taxTotal === null ? null : span(taxTotal),
            taxLines: amounts.map((amount, idx) => ({
              label: span(idx === 2 ? 'Total tax' : 'Tax'),
              rate: null,
              amount: span(amount),
            })),
          },
          lines: [],
        },
        'en',
        today,
      );
      expect(reading.taxLines?.map((line) => line.amount)).toEqual(
        expected.map((value) => ({ status: 'VERIFIED', value })),
      );
    },
  );

  it.each([
    ['-15.00', '(15.00)', '-15'],
    ['(15.00)', '-15.00', '-15'],
    ['-30.000', '(30.000)', '-30000'],
    ['-15.00', '15.00', null],
    ['-15.00', '(115.00)', null],
    ['-15.00', '(15.00)2', null],
    ['(15.00)', '1-15.00', null],
  ])('R6 accepts equivalent negative notation %s only with exact numeric evidence in %s', (text, sourceText, value) => {
    expect(spanToValue(span(text), 'number', 'en', sourceText, text.includes('30.000'), true)).toEqual(
      value === null ? { status: 'NEEDS_CHECK', value: null, reason: 'NOT_VERBATIM' } : { status: 'VERIFIED', value },
    );
  });

  it('R6 still rejects negative quantities and tax amounts', () => {
    expect(spanToValue(span('-15.00'), 'number', 'en', '(15.00)')).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
      reason: 'NOT_VERBATIM',
    });
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'USD Credit (15.00)',
        lines: [{ ...parsed.lines[0], description: span('Credit'), amount: span('-15.00'), unitPrice: null }],
      },
      'en',
      today,
    );
    expect(reading.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-15' });
  });

  it.each([
    ['20', '2026', null],
    ['20', '120', null],
    ['20', '20.00', null],
    ['20', '20,000', null],
    ['2', 'Plan2', null],
    ['20', '20USD', '20'],
    ['50.00', '50.00USD', '50'],
    ['20', '20usd', '20'],
    ['20', '20USDX', null],
    ['20', '20ABC', null],
    ['20', '20kg', null],
    ['20', '20usd5', null],
    ['20', '20USDđ', null],
    ['20', '20USD_extra', null],
    ['20.00', '120.00', null],
    ['20.00', '20x00', null],
    ['20', '20.', '20'],
    ['20', '$20', '20'],
    ['20', '(20)', '20'],
    ['20.00', 'USD 20.00, tax', '20'],
    ['20', '2026 20', '20'],
  ])('R7 requires numeric token boundaries for %s in %s', (text, sourceText, value) => {
    expect(spanToValue(span(text), 'number', 'en', sourceText)).toEqual(
      value === null ? { status: 'NEEDS_CHECK', value: null, reason: 'NOT_VERBATIM' } : { status: 'VERIFIED', value },
    );
  });

  it('R7 preserves text substring matching for nonnumeric fields', () => {
    expect(spanToValue(span('Plan'), 'text', 'en', 'Plan2')).toEqual({ status: 'VERIFIED', value: 'Plan' });
  });

  it('M-2 accepts a VND amount immediately before its currency code', () => {
    expect(spanToValue(span('300.000'), 'number', 'vi', '300.000VND', true)).toEqual({
      status: 'VERIFIED',
      value: '300000',
    });
  });
});
