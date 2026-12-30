import { mapInvoice } from './invoice-span.policy';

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

describe('invoice B1 VD-1..VD-4b (SPEC 0.4 §4.1)', () => {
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

  it.each([
    ['Số hoá đơn: 0000123', '0000123'],
    ['Hoá đơn số: 0000123', '0000123'],
    ['Số HĐ: 0000123', '0000123'],
    ['Số (No.): 0000123', '0000123'],
    ['Số   hoá đơn: 0000123', '0000123'],
    ['Số HĐ: 0000123'.normalize('NFD'), '0000123'],
    ['NO-123', 'NO-123'],
  ])('VD-2c strips folded label variants and preserves verbatim value: %s', (rawNumber, expected) => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: `${rawNumber}\nVND`,
        header: { ...parsed.header, vendorInvoiceNumber: span(rawNumber) },
      },
      'vi',
      today,
      'PDF_TEXT',
    );
    expect(reading.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: expected });
  });

  it.each(['Ký hiệu hoá đơn 1C26TAA', 'ABC 12 3', 'ABC(123)', 'ABC:123'])(
    'VD-2c rejects excluded labels and multi-token invoice number spans: %s',
    (rawNumber) => {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `${rawNumber}\nVND`,
          header: { ...parsed.header, vendorInvoiceNumber: span(rawNumber) },
        },
        'vi',
        today,
        'PDF_TEXT',
      );
      expect(reading.fields.vendorInvoiceNumber).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    },
  );

  it('D30-2 verifies spaced invoice number only when preceded by a known label', () => {
    const labeled = mapInvoice(
      {
        ...parsed,
        sourceText: 'Invoice No. INV 001\nVND',
        header: { ...parsed.header, vendorInvoiceNumber: span('INV 001') },
      },
      'en',
      today,
      'PDF_TEXT',
    );
    expect(labeled.fields.vendorInvoiceNumber).toEqual({ status: 'VERIFIED', value: 'INV 001' });

    for (const raw of ['INV 001', 'NOV 2026', 'PO 45001234', 'ABC 123']) {
      const standalone = mapInvoice(
        {
          ...parsed,
          sourceText: `${raw}\nVND`,
          header: { ...parsed.header, vendorInvoiceNumber: span(raw) },
        },
        'en',
        today,
        'PDF_TEXT',
      );
      expect(standalone.fields.vendorInvoiceNumber).toEqual({
        status: 'NEEDS_CHECK',
        value: raw,
        reason: 'AMBIGUOUS',
      });
    }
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
    expect(reading.lines[0].description).toEqual({ status: 'NEEDS_CHECK', value: lineText, reason: 'AMBIGUOUS' });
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
    expect(reading.lines[0].description).toEqual({ status: 'VERIFIED', value: 'Microsoft 365 Business (11/2026)' });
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
    expect(reading.lines[0].description).toEqual({ status: 'VERIFIED', value: 'Gói 5 người dùng' });
  });
});
