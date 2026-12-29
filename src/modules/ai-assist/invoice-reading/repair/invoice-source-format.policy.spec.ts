import { readFileSync } from 'node:fs';
import { groupSeparatorOf, isVietnameseInvoice, printsEnglishMoney } from './invoice-source-format.policy';

describe('invoice source format evidence (H1c, H1d, H2)', () => {
  it.each([
    ['HÓA ĐƠN BÁN HÀNG\nNgày lập: 04/07/2026', true],
    ['HOA DON\nNgày 19 thang 8 năm 2026', true],
    ['Ngày xuất: 04/07/2026', true],
    ['Ngày ký 04/07/2026', true],
    ['Ngày 05-08-2026', true],
    ['INVOICE\nDate 04/07/2026', false],
    ['Receipt\nNgày mai giao hàng', false],
  ])('detects Vietnamese invoice marker: %s -> %s', (sourceText, expected) => {
    expect(isVietnameseInvoice(sourceText)).toBe(expected);
  });

  it.each([
    ['Tổng 7.300.000\nThuế 584.000', '.'],
    ['Total 1,250,000\nTax 125,000', ','],
    ['Tổng 7.300.000\nThuế 584.000\nPhí 12.50', null],
    ['Total 1,250,000\nFee 12,50', null],
    ['Tiền hàng 640.000\nThuế 64.000\nTổng 704.000', null],
    ['Tổng 9.450.000\nTỷ giá: 25.450,00', '.'],
    ['Tổng 9.450.000\nTotal 1,250,000', null],
  ] as const)('proves thousands group separator: %s -> %s', (sourceText, expected) => {
    expect(groupSeparatorOf(sourceText)).toBe(expected);
  });

  const vd = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd.json', 'utf8')) as {
    invoiceLocale: Array<{ id: string; sourceText: string; currency: string | null; expect: 'vi' | 'en' }>;
  };

  for (const c of vd.invoiceLocale) {
    it(`VD-${c.id} evaluates printsEnglishMoney per SPEC`, () => {
      const parsed = {
        sourceText: c.sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: c.currency ? { text: c.currency } : null,
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [],
      };
      expect(printsEnglishMoney(parsed)).toBe(c.expect === 'en');
    });
  }
});
