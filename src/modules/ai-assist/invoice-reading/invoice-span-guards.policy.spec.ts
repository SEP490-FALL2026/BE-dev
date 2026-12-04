import { mapInvoice, spanToValue } from './invoice-span.policy';
import { readFileSync } from 'node:fs';
import { invoiceExtractionResponseV2Schema } from '../ai-service/ai-contract-v2.types';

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
    'người dùng',
    'tháng',
    'năm',
    'gói',
    'bộ',
    'cái',
    'tài khoản',
    'giấy phép',
    'Nguoi dung',
    'TAI KHOAN',
    'user',
    'users',
    'seat',
    'seats',
    'license',
    'licenses',
    'month',
    'months',
    'year',
    'years',
    'hr',
    'hrs',
  ])('I-2 accepts only one adjacent invoice unit phrase: %s', (unit) => {
    for (const suffix of [`${unit} 10`, `10 ${unit}`]) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `Consulting ${suffix} 150.00 1500.00`,
          lines: [
            {
              ...parsed.lines[0],
              description: span('Consulting'),
              quantity: span('10'),
              unitPrice: span('150.00'),
              amount: span('1500.00'),
              period: null,
            },
          ],
        },
        'en',
        today,
      );
      expect(reading.lines[0].description).toEqual({ status: 'VERIFIED', value: 'Consulting' });
    }
  });

  it.each([
    [
      '1 Microsoft 365 Business Standard Người dùng 10 300.000 3.000.000',
      'Microsoft 365 Business Standard',
      '10',
      '300.000',
      '3.000.000',
      null,
      false,
    ],
    ['Consulting Dec 2026 10 hrs 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', 'Dec 2026', false],
    ['Consulting hrs 10 Dec 2026 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', 'Dec 2026', false],
    ['Consulting Dec 2026 10 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', 'Dec 2026', false],
    ['Visio Plan 2 2 400.000 800.000', 'Visio Plan', '2', '400.000', '800.000', null, true],
    [
      'Microsoft 365 Business Standard Người dùng 10 300.000 3.000.000',
      'Microsoft 365 Business',
      '10',
      '300.000',
      '3.000.000',
      null,
      true,
    ],
    ['Zoom Pro Annual user 10 150.00 1500.00', 'Zoom Pro', '10', '150.00', '1500.00', null, true],
    ['Consulting Dec 2026 10 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', null, true],
    ['Consulting Dec 2026 10 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', 'Nov 2026', true],
    ['Consulting TBD 10 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', 'TBD', true],
    ['Consulting user seat 10 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', null, true],
    ['Consulting user 10 seat 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', null, true],
    ['Consulting hrs Dec 2026 10 150.00 1500.00', 'Consulting', '10', '150.00', '1500.00', 'Dec 2026', true],
    ...['hours', 'pro', 'plus', 'phone', 'other', '11'].map(
      (word) => [`Consulting ${word} 10 150.00 1500.00`, 'Consulting', '10', '150.00', '1500.00', null, true] as const,
    ),
  ] as const)(
    'I-2 excludes only an adjacent unit and verified same-line period: %s',
    (sourceText, description, quantity, unitPrice, amount, period, ambiguous) => {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText,
          lines: [
            {
              ...parsed.lines[0],
              description: span(description),
              quantity: span(quantity),
              unitPrice: span(unitPrice),
              amount: span(amount),
              period: period ? span(period) : null,
            },
          ],
        },
        'en',
        today,
      );
      expect(reading.lines[0].description).toEqual(
        ambiguous
          ? { status: 'NEEDS_CHECK', value: description, reason: 'AMBIGUOUS' }
          : { status: 'VERIFIED', value: description },
      );
    },
  );

  it.each(['PDF_TEXT', 'OCR'] as const)(
    'R2 preserves the full golden description before a multiplication sign for %s',
    (source) => {
      const fixture = invoiceExtractionResponseV2Schema.parse(
        JSON.parse(readFileSync('test/fixtures/ai-contract-v2/invoice.response.ok.v2.json', 'utf8')),
      );
      const result = mapInvoice(fixture.parsed!, 'en', '2026-12-15', source);
      expect(result.lines[0].description).toEqual(
        source === 'OCR'
          ? { value: 'Canva Pro', status: 'NEEDS_CHECK', reason: 'OCR' }
          : { value: 'Canva Pro', status: 'VERIFIED' },
      );
    },
  );

  it('I-2 requires the verified period to occur contiguously in the same description gap', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Consulting Dec 10 hrs 2026 150.00 1500.00\nOther Dec 2026',
        lines: [
          {
            ...parsed.lines[0],
            description: span('Consulting'),
            quantity: span('10'),
            unitPrice: span('150.00'),
            amount: span('1500.00'),
            period: span('Dec 2026'),
          },
        ],
      },
      'en',
      today,
    );
    expect(reading.lines[0].period).toEqual({ status: 'VERIFIED', value: '2026-12' });
    expect(reading.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Consulting',
      reason: 'AMBIGUOUS',
    });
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
    ['Office All 2 5.00 10.00', '2', '10.00', true],
    ['Office top 2 5.00 10.00', '2', '10.00', true],
    ['Office Cup 2 5.00 10.00', '2', '10.00', true],
    ['Office Try 2 5.00 10.00', '2', '10.00', true],
    ['Office php 2 5.00 10.00', '2', '10.00', true],
    ['Office Pen 2 5.00 10.00', '2', '10.00', true],
    ['ALL\nOffice All 2 5.00 10.00', '2', '10.00', true],
    ['Office 10 USD 5.00 50.00', '10', '50.00', false],
    ['Office 10 usd 5.00 50.00', '10', '50.00', true],
    ['Office 10 USD_extra 5.00 50.00', '10', '50.00', true],
  ] as const)(
    'M-4 ignores a currency code only when uppercase on its original source line: %s',
    (sourceText, quantity, amount, ambiguous) => {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText,
          lines: [
            {
              ...parsed.lines[0],
              description: span('Office'),
              quantity: span(quantity),
              unitPrice: span('5.00'),
              amount: span(amount),
              period: null,
            },
          ],
        },
        'en',
        today,
      );
      expect(reading.lines[0].description).toEqual(
        ambiguous
          ? { status: 'NEEDS_CHECK', value: 'Office', reason: 'AMBIGUOUS' }
          : { status: 'VERIFIED', value: 'Office' },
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
    ['Product 1 100 100 Subtotal 100', '100', false],
    ['Product 1 100 | USD $ 100 Total 100', '100', false],
    ['Product 1 50 100 Invoice summary 100', '50', false],
    ['Product Pro 1 100 100 Subtotal 100', '100', true],
    ['Product 1 100', '100', false],
    ['Product 1 100', null, false],
    ['Product 1 100 Subtotal 100', null, false],
    ['Product 1 100 Subtotal 100', '100', false],
    ['Product\n1 100 100', '100', false],
  ] as const)('R2 keeps money columns separate from same-line footer text: %s', (sourceText, unitPrice, truncated) => {
    for (const textSource of ['PDF_TEXT', 'OCR'] as const) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText,
          lines: [
            {
              ...parsed.lines[0],
              description: span('Product'),
              quantity: span('1'),
              unitPrice: unitPrice ? span(unitPrice) : null,
              amount: span('100'),
            },
          ],
        },
        'en',
        today,
        textSource,
      );
      expect(reading.lines[0].description).toEqual(
        truncated
          ? { status: 'NEEDS_CHECK', value: 'Product', reason: 'AMBIGUOUS' }
          : textSource === 'OCR'
            ? { status: 'NEEDS_CHECK', value: 'Product', reason: 'OCR' }
            : { status: 'VERIFIED', value: 'Product' },
      );
    }
  });

  it('R2 preserves the first unit-price evidence when amount is missing beside footer text', () => {
    for (const textSource of ['PDF_TEXT', 'OCR'] as const) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: 'Product 1 100 Subtotal 100',
          lines: [
            {
              ...parsed.lines[0],
              description: span('Product'),
              quantity: span('1'),
              unitPrice: span('100'),
              amount: null,
            },
          ],
        },
        'en',
        today,
        textSource,
      );
      expect(reading.lines[0].description).toEqual(
        textSource === 'OCR'
          ? { status: 'NEEDS_CHECK', value: 'Product', reason: 'OCR' }
          : { status: 'VERIFIED', value: 'Product' },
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
          sourceText: `Tax ${amounts.join(' ')} Tax total ${taxTotal ?? ''}`,
          header: {
            ...parsed.header,
            taxTotal: taxTotal === null ? null : span(taxTotal),
            taxLines: amounts.map((amount) => ({ label: span('Tax'), rate: null, amount: span(amount) })),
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
