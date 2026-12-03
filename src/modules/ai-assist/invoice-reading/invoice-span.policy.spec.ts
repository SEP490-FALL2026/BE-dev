import { invoiceFieldsSchema, mapInvoice, spanToValue } from './invoice-span.policy';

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
    expect(spanToValue(span(text), 'period', 'vi', text)).toEqual(
      value === null ? { status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' } : { status: 'VERIFIED', value },
    );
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
    expect(spanToValue(span(text), 'date', 'vi', text)).toEqual(
      value === null ? { status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' } : { status: 'VERIFIED', value },
    );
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
      reason: 'AMBIGUOUS',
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
    expect(reading.fields.netAmount).toEqual(
      value === null ? { status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' } : { status: 'VERIFIED', value },
    );
  });

  it.each([
    ['1,234', 'number'],
    ['03/04/2026', 'date'],
  ] as const)('requires a check when %s is ambiguous', (text, kind) => {
    expect(spanToValue(span(text), kind, 'en', text)).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
      reason: 'AMBIGUOUS',
    });
  });

  it('does not verify a value outside the PDF text', () => {
    expect(spanToValue(span('5'), 'number', 'en', '4')).toEqual({
      status: 'NEEDS_CHECK',
      value: null,
      reason: 'NOT_VERBATIM',
    });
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
    ['Visio Plan\n2 400.00 800.00', 'Visio Plan', false],
    ['400.00 800.00\nVisio Plan', 'Visio Plan', false],
  ] as const)('R2 checks truncated descriptions on the same source line: %s', (sourceText, description, truncated) => {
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
          ? { status: 'NEEDS_CHECK', value: description, reason: 'AMBIGUOUS' }
          : textSource === 'OCR'
            ? { status: 'NEEDS_CHECK', value: description, reason: 'OCR' }
            : { status: 'VERIFIED', value: description },
      );
    }
  });

  it.each([
    ['VNĐ', 'Team Plan', false],
    ['đ', 'Team Plan', false],
    ['Đ', 'Team Plan', false],
    ['VNĐ', 'Team', true],
    ['đ', 'Team', true],
  ] as const)(
    'R2 ignores supported currency symbol %s without hiding a truncated name',
    (symbol, description, truncated) => {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `VND\nTeam Plan 1 ${symbol} 100000 100000`,
          header: { ...parsed.header, currency: span('VND') },
          lines: [
            {
              ...parsed.lines[0],
              description: span(description),
              quantity: span('1'),
              unitPrice: span('100000'),
              amount: span('100000'),
            },
          ],
        },
        'vi',
        today,
      );
      expect(reading.lines[0].description).toEqual(
        truncated
          ? { status: 'NEEDS_CHECK', value: description, reason: 'AMBIGUOUS' }
          : { status: 'VERIFIED', value: description },
      );
    },
  );

  it.each([
    ['Product 2 2 2 4', 'Product', '4', true],
    ['Product 2 2 4', 'Product', '4', false],
    ['Product 2 2 2 4', 'Product 2', '4', false],
    ['Product 2 2 2 2', 'Product', '2', true],
    ['Product 2 2 2', 'Product', '2', false],
    ['Product\n2 2 2 4', 'Product', '4', false],
  ] as const)(
    'R2 locates money columns after repeated product and quantity numbers: %s',
    (sourceText, description, amount, truncated) => {
      for (const textSource of ['PDF_TEXT', 'OCR'] as const) {
        const reading = mapInvoice(
          {
            ...parsed,
            sourceText,
            lines: [
              {
                ...parsed.lines[0],
                description: span(description),
                quantity: span('2'),
                unitPrice: span('2'),
                amount: span(amount),
              },
            ],
          },
          'en',
          today,
          textSource,
        );
        expect(reading.lines[0].description).toEqual(
          truncated
            ? { status: 'NEEDS_CHECK', value: description, reason: 'AMBIGUOUS' }
            : textSource === 'OCR'
              ? { status: 'NEEDS_CHECK', value: description, reason: 'OCR' }
              : { status: 'VERIFIED', value: description },
        );
      }
    },
  );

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
      ['5.00', '7.00', '12.00'],
      ['5', '7'],
    ],
    [
      ['12.00', '5.00', '7.00'],
      ['5', '7'],
    ],
    [
      ['0.10', '0.20', '0.30'],
      ['0.1', '0.2'],
    ],
    [
      ['5.00', '7.00', '9.00'],
      ['5', '7', '9'],
    ],
    [
      ['5.00', '5.00'],
      ['5', '5'],
    ],
    [
      ['5.00', '7.00', null],
      ['5', '7', null],
    ],
  ])('R5 removes an aggregate tax row only with at least three known amounts: %s', (amounts, expected) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: `Tax ${amounts.join(' ')}`,
        header: {
          ...parsed.header,
          taxLines: amounts.map((amount) => ({ label: span('Tax'), rate: null, amount: amount ? span(amount) : null })),
        },
        lines: [],
      },
      'en',
      today,
    );
    expect(reading.taxLines?.map((line) => line.amount.value)).toEqual(expected);
  });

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
    ['20', '20USD', null],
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

  it('prefills one line and leaves foreign VND conversion to IT', () => {
    const reading = mapInvoice(parsed, 'en', today);
    expect(reading.fields.quantity).toEqual({ status: 'VERIFIED', value: '2' });
    expect(reading.fields.netAmount).toEqual({ status: 'MANUAL_ONLY', value: null, reason: 'FOREIGN_CURRENCY' });
    expect(reading.fields.deductibleTax).toEqual({ status: 'MANUAL_ONLY', value: null, reason: 'ALWAYS_MANUAL' });
    expect(reading.fields.taxTotal).toEqual({ status: 'VERIFIED', value: '2' });
    expect(reading.taxLines).toEqual([]);
    expect(reading.checks).toEqual([]);
  });

  it('keeps parsed values on future dates, sum mismatches, and OCR', () => {
    const futureVnd = mapInvoice(
      {
        ...parsed,
        sourceText: 'INV-18 2027-11-20 VND 100.000 10.000 110.000 Plan 1 90.000 2026-11',
        header: {
          ...parsed.header,
          currency: span('VND'),
          issuedOn: span('2027-11-20'),
          subtotal: span('100.000'),
          taxTotal: span('10.000'),
          total: span('110.000'),
        },
        lines: [
          {
            description: span('Plan'),
            quantity: span('1'),
            unitPrice: span('90.000'),
            amount: span('90.000'),
            period: span('2026-11'),
          },
        ],
      },
      'vi',
      today,
    );
    expect(futureVnd.fields.issuedOn).toEqual({ status: 'NEEDS_CHECK', value: '2027-11-20', reason: 'FUTURE_DATE' });
    expect(futureVnd.fields.netAmount).toEqual({ status: 'NEEDS_CHECK', value: '100000', reason: 'SUM_MISMATCH' });

    const ocr = mapInvoice(parsed, 'en', today, 'OCR');
    expect(ocr.fields.vendorInvoiceNumber).toEqual({ status: 'NEEDS_CHECK', value: 'INV-18', reason: 'OCR' });
  });

  it('parses negative and parenthesized amounts including VND dot grouping, and rejects negative quantity', () => {
    const usdCredit = mapInvoice(
      {
        ...parsed,
        sourceText: 'USD -12.00 (12.00) -2 10.00 20.00',
        header: { ...parsed.header, currency: span('USD'), subtotal: span('-12.00'), total: span('(12.00)') },
        lines: [
          {
            description: span('Credit'),
            quantity: span('-2'),
            unitPrice: span('-12.00'),
            amount: span('(12.00)'),
            period: null,
          },
        ],
      },
      'en',
      today,
    );
    expect(usdCredit.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '-12' });
    expect(usdCredit.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-12' });
    expect(usdCredit.lines[0].quantity).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });

    for (const text of ['-30.000', '(30.000)', '−30.000']) {
      const vnd = mapInvoice(
        {
          ...parsed,
          sourceText: `VND ${text}`,
          header: { ...parsed.header, currency: span('VND'), subtotal: span(text) },
          lines: [],
        },
        'vi',
        today,
      );
      expect(vnd.fields.netAmount).toEqual({ status: 'VERIFIED', value: '-30000' });
    }
  });

  it('checks TAX_TOTAL_MISMATCH and TAX_RATE_MISMATCH with line-count minor-unit tolerance', () => {
    const withinTolerance = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND 100.005 10.002 110.007 VAT 10 50.002 50.003 Plan A Plan B',
        header: {
          ...parsed.header,
          currency: span('VND'),
          subtotal: span('100.005'),
          taxTotal: span('10.002'),
          total: span('110.007'),
          taxLines: [{ label: span('VAT'), rate: span('10'), amount: span('10.002') }],
        },
        lines: [
          { description: span('Plan A'), quantity: null, unitPrice: null, amount: span('50.002'), period: null },
          { description: span('Plan B'), quantity: null, unitPrice: null, amount: span('50.003'), period: null },
        ],
      },
      'vi',
      today,
    );
    // 100005 * 10% = 10000.5; |10000.5 - 10002| = 1.5 <= 1 * 2 lines
    expect(withinTolerance.checks).not.toContain('TAX_RATE_MISMATCH');
    expect(withinTolerance.checks).not.toContain('TAX_TOTAL_MISMATCH');
    expect(withinTolerance.taxLines).toEqual([
      {
        label: { status: 'VERIFIED', value: 'VAT' },
        rate: { status: 'VERIFIED', value: '10' },
        amount: { status: 'VERIFIED', value: '10002' },
      },
    ]);

    const mismatch = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND 100.000 13.000 113.000 12.000 VAT 10',
        header: {
          ...parsed.header,
          currency: span('VND'),
          subtotal: span('100.000'),
          taxTotal: span('12.000'),
          total: span('113.000'),
          taxLines: [{ label: span('VAT'), rate: span('10'), amount: span('13.000') }],
        },
        lines: [{ description: span('Plan'), quantity: null, unitPrice: null, amount: span('100.000'), period: null }],
      },
      'vi',
      today,
    );
    expect(mismatch.checks).toContain('TAX_TOTAL_MISMATCH');
    expect(mismatch.checks).toContain('TAX_RATE_MISMATCH');
  });

  it('parses legacy persisted JSON without taxTotal, taxLines, or reason', () => {
    const legacy = {
      fields: {
        vendorInvoiceNumber: { status: 'VERIFIED', value: 'INV-1' },
        issuedOn: { status: 'VERIFIED', value: '2026-11-20' },
        servicePeriodMonth: { status: 'NOT_FOUND', value: null },
        quantity: { status: 'VERIFIED', value: '1' },
        unitPriceOriginal: { status: 'VERIFIED', value: '10' },
        currency: { status: 'VERIFIED', value: 'USD' },
        netAmount: { status: 'MANUAL_ONLY', value: null },
        deductibleTax: { status: 'MANUAL_ONLY', value: null },
        nonDeductibleTax: { status: 'MANUAL_ONLY', value: null },
        paymentSource: { status: 'MANUAL_ONLY', value: null },
      },
      lines: [],
      checks: [],
      textTruncated: false,
    };
    expect(invoiceFieldsSchema.parse(legacy)).toEqual(legacy);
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
