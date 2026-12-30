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

  it('VD-43 repairs proven row quantity and downgrades unproven LINE_AMOUNT_MISMATCH', () => {
    const run = (qtyInSource: string) =>
      mapInvoice(
        {
          ...parsed,
          sourceText: `USD\nCloud Security Pro  12/2026  ${qtyInSource}  200.00  1,200.00\nSubtotal 1,200.00\nTotal 1,200.00`,
          header: {
            ...parsed.header,
            currency: span('USD'),
            subtotal: span('1,200.00'),
            taxTotal: null,
            total: span('1,200.00'),
          },
          lines: [
            {
              description: span('Cloud Security Pro'),
              quantity: span('12'),
              unitPrice: span('200.00'),
              amount: span('1,200.00'),
              period: span('12/2026'),
            },
          ],
        },
        'en',
        today,
        'PDF_TEXT',
      );
    const repaired = run('6');
    expect(repaired.checks).not.toContain('LINE_AMOUNT_MISMATCH');
    expect(repaired.lines[0].quantity).toEqual({ status: 'NEEDS_CHECK', value: '6', reason: 'AMBIGUOUS' });
    expect(repaired.fields.quantity).toEqual({ status: 'NEEDS_CHECK', value: '6', reason: 'AMBIGUOUS' });
    const mismatch = run('12');
    expect(mismatch.checks).toContain('LINE_AMOUNT_MISMATCH');
    const sum = (value: string) => ({ status: 'NEEDS_CHECK', value, reason: 'SUM_MISMATCH' });
    expect(mismatch.lines[0]).toMatchObject({ quantity: sum('12'), unitPrice: sum('200'), amount: sum('1200') });
    expect(mismatch.fields).toMatchObject({ quantity: sum('12'), unitPriceOriginal: sum('200') });
  });

  it('VD-43b keeps quantity, unitPrice, and amount VERIFIED when line math matches', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nPlan Pro  2  750.000  1.500.000\nSubtotal 1.500.000\nTotal 1.500.000',
        header: {
          ...parsed.header,
          currency: span('VND'),
          subtotal: span('1.500.000'),
          taxTotal: null,
          total: span('1.500.000'),
        },
        lines: [
          {
            description: span('Plan Pro'),
            quantity: span('2'),
            unitPrice: span('750.000'),
            amount: span('1.500.000'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.checks).not.toContain('LINE_AMOUNT_MISMATCH');
    expect(reading.lines[0].quantity).toEqual({ status: 'VERIFIED', value: '2' });
    expect(reading.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '750000' });
    expect(reading.lines[0].amount).toEqual({ status: 'VERIFIED', value: '1500000' });
  });

  it('VD-44 accepts negative taxTotal and taxLines amount on credit notes without signConflict', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText:
          'VND\nCredit Plan  1  -1.500.000  -1.500.000\nSubtotal -1.500.000\nVAT 10% (150.000)\nTax -150.000\nTotal -1.650.000',
        header: {
          ...parsed.header,
          currency: span('VND'),
          subtotal: span('-1.500.000'),
          taxTotal: span('-150.000'),
          total: span('-1.650.000'),
          taxLines: [{ label: span('VAT'), rate: span('10'), amount: span('(150.000)') }],
        },
        lines: [
          {
            description: span('Credit Plan'),
            quantity: span('1'),
            unitPrice: span('-1.500.000'),
            amount: span('-1.500.000'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.fields.taxTotal).toEqual({ status: 'VERIFIED', value: '-150000' });
    expect(reading.taxLines?.[0].amount).toEqual({ status: 'VERIFIED', value: '-150000' });
    expect(reading.signConflict).toBeUndefined();
  });

  it('VD-K8 suppresses TOTAL_MISMATCH only when total line states incl./including GST and equals subtotal', () => {
    const baseGst = {
      ...parsed,
      sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal incl. GST 118.10',
      header: {
        ...parsed.header,
        currency: null,
        vendorInvoiceNumber: null,
        issuedOn: null,
        subtotal: span('118.10'),
        taxTotal: span('5.62'),
        total: span('118.10'),
        taxLines: [{ label: span('GST 5%'), rate: span('5'), amount: span('5.62') }],
      },
      lines: [],
    };
    expect(mapInvoice(baseGst, 'en', today).checks).not.toContain('TOTAL_MISMATCH');
    expect(
      mapInvoice({ ...baseGst, sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal including GST 118.10' }, 'en', today)
        .checks,
    ).not.toContain('TOTAL_MISMATCH');

    const mismatch = {
      ...baseGst,
      sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal incl. GST 130.00',
      header: { ...baseGst.header, total: span('130.00') },
    };
    expect(mapInvoice(mismatch, 'en', today).checks).toContain('TOTAL_MISMATCH');

    expect(
      mapInvoice(
        { ...baseGst, sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal not including GST 118.10' },
        'en',
        today,
      ).checks,
    ).toContain('TOTAL_MISMATCH');
    expect(
      mapInvoice({ ...baseGst, sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal not incl. GST 118.10' }, 'en', today)
        .checks,
    ).toContain('TOTAL_MISMATCH');
  });

  it('D6-K #11 handles pcs. unit column, tax rate column, and empty template safely', () => {
    const pcs = mapInvoice(
      {
        ...parsed,
        sourceText: 'Description Qty Unit Price Amount\nMouse 2 pcs. 10.00 20.00',
        header: { ...parsed.header, currency: null, subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            description: span('Mouse'),
            quantity: span('2'),
            unitPrice: span('10.00'),
            amount: span('20.00'),
            period: null,
          },
        ],
      },
      'en',
      today,
    );
    expect(pcs.lines[0].description.value).toBe('Mouse');
    expect(pcs.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '10' });
    expect(pcs.lines[0].amount).toEqual({ status: 'VERIFIED', value: '20' });

    const taxCol = mapInvoice(
      {
        ...parsed,
        sourceText: 'Description Qty Price Tax Amount\nMouse 2 10.00 8% 20.00',
        header: { ...parsed.header, currency: null, subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            description: span('Mouse'),
            quantity: span('2'),
            unitPrice: span('10.00'),
            amount: span('20.00'),
            period: null,
          },
        ],
      },
      'en',
      today,
    );
    expect(taxCol.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '10' });
    expect(taxCol.lines[0].amount).toEqual({ status: 'VERIFIED', value: '20' });

    const empty = mapInvoice(
      {
        sourceText: '',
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
        lines: [],
      },
      'en',
      today,
    );
    expect(empty.fields.total).toEqual({ status: 'NOT_FOUND', value: null });
    expect(empty.fields.subtotal).toEqual({ status: 'NOT_FOUND', value: null });
    expect(empty.checks).toEqual([]);
  });
});
