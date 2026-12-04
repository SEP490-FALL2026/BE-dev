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

describe('invoice description unit regressions', () => {
  it.each(['hrs', 'Người dùng'])('R3 accepts adjacent %s when the verified period is printed elsewhere', (unit) => {
    for (const suffix of [`${unit} 10`, `10 ${unit}`]) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `Service period Dec 2026\nConsulting ${suffix} 150.00 1500.00`,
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
      expect(reading.lines[0].description).toEqual({ status: 'VERIFIED', value: 'Consulting' });
    }
  });

  it.each(['Cài', 'Nằm', 'Bỏ'])('R3 preserves accented description content distinct from a unit: %s', (word) => {
    for (const suffix of [`${word} 2`, `2 ${word}`]) {
      const reading = mapInvoice(
        {
          ...parsed,
          sourceText: `Phần mềm Kế toán ${suffix} 500.000 1.000.000`,
          lines: [
            {
              ...parsed.lines[0],
              description: span('Phần mềm Kế toán'),
              quantity: span('2'),
              unitPrice: span('500.000'),
              amount: span('1.000.000'),
              period: null,
            },
          ],
        },
        'vi',
        today,
      );
      expect(reading.lines[0].description).toEqual({
        status: 'NEEDS_CHECK',
        value: 'Phần mềm Kế toán',
        reason: 'AMBIGUOUS',
      });
    }
  });
});
