import { mapInvoice } from './invoice-span.policy';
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

  it('VD-1 rejects invoice title without digits as vendorInvoiceNumber', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'HÓA ĐƠN GIÁ TRỊ GIA TĂNG\nUSD 20.00',
        header: { ...parsed.header, vendorInvoiceNumber: span('HÓA ĐƠN GIÁ TRỊ GIA TĂNG') },
      },
      'vi',
      today,
    );
    expect(reading.fields.vendorInvoiceNumber).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
  });

  it('VD-1b rejects excluded label Mẫu số as vendorInvoiceNumber', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Mẫu số 01GTKT0/001\nVND',
        header: { ...parsed.header, vendorInvoiceNumber: span('Mẫu số 01GTKT0/001') },
      },
      'vi',
      today,
    );
    expect(reading.fields.vendorInvoiceNumber).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
  });

  it.each(['0000123', 'INV-2026-001', 'AA/26E-0000456'])(
    'VD-2 keeps valid vendorInvoiceNumber verbatim: %s',
    (invoiceNo) => {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `Số hóa đơn: ${invoiceNo}\nVND`,
          header: { ...parsed.header, vendorInvoiceNumber: span(invoiceNo) },
        },
        'vi',
        today,
      );
      expect(reading.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: invoiceNo });
    },
  );

  it('VD-2b strips invoice number label prefix and preserves leading zeros', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Số hóa đơn: 0000123\nVND',
        header: { ...parsed.header, vendorInvoiceNumber: span('Số hóa đơn: 0000123') },
      },
      'vi',
      today,
    );
    expect(reading.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: '0000123' });
  });

  it('VD-3 downgrades description containing pipe or tab separator', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Gói Cloud Desk Pro | Kỳ 11/2026 | SL 5 | 400.000 | 2.000.000',
        lines: [
          {
            ...parsed.lines[0],
            description: span('Gói Cloud Desk Pro | Kỳ 11/2026 | SL 5'),
            quantity: span('5'),
            unitPrice: span('400.000'),
            amount: span('2.000.000'),
            period: span('11/2026'),
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Gói Cloud Desk Pro | Kỳ 11/2026 | SL 5',
      reason: 'AMBIGUOUS',
    });
  });

  it('VD-3b downgrades description overlapping same-line numeric columns', () => {
    const lineText = 'Gói Cloud Desk Pro   5   400.000   2.000.000';
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: lineText,
        lines: [
          {
            ...parsed.lines[0],
            description: span(lineText),
            quantity: span('5'),
            unitPrice: span('400.000'),
            amount: span('2.000.000'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: lineText,
      reason: 'AMBIGUOUS',
    });
  });

  it('VD-4 keeps description VERIFIED when number matches another line unitPrice', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Microsoft 365 Business (11/2026)   5   100.000   500.000\nAddon   1   365   365',
        lines: [
          {
            ...parsed.lines[0],
            description: span('Microsoft 365 Business (11/2026)'),
            quantity: span('5'),
            unitPrice: span('100.000'),
            amount: span('500.000'),
            period: span('11/2026'),
          },
          {
            ...parsed.lines[0],
            description: span('Addon'),
            quantity: span('1'),
            unitPrice: span('365'),
            amount: span('365'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.lines[0].description).toEqual({
      status: 'VERIFIED',
      value: 'Microsoft 365 Business (11/2026)',
    });
  });

  it('VD-4b keeps description VERIFIED when number in name is separate from quantity column', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'Gói 5 người dùng    5    100.000    500.000',
        lines: [
          {
            ...parsed.lines[0],
            description: span('Gói 5 người dùng'),
            quantity: span('5'),
            unitPrice: span('100.000'),
            amount: span('500.000'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.lines[0].description).toEqual({
      status: 'VERIFIED',
      value: 'Gói 5 người dùng',
    });
  });
});
