import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const empty = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
const ok = (value: string) => ({ value, status: 'VERIFIED' });
type Row = [string, string, string, string];
type Money = { currency: string; subtotal: string; taxTotal: string; total: string };

function read(sourceLines: string[], money: Money, rows: Row[], locale: InvoiceLocale = 'vi') {
  const parsed: InvoiceParsedV2 = {
    sourceText: sourceLines.join('\n'),
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: toSpan(money.currency),
      subtotal: toSpan(money.subtotal),
      taxTotal: toSpan(money.taxTotal),
      total: toSpan(money.total),
    },
    lines: rows.map(([description, quantity, unitPrice, amount]) => ({
      description: toSpan(description),
      quantity: toSpan(quantity),
      unitPrice: toSpan(unitPrice),
      amount: toSpan(amount),
      period: null,
    })),
  };
  return mapInvoice(parsed, locale, '2026-12-15', 'PDF_TEXT');
}

describe('invoice INV-90 rule 5 R3 AI amount with a minus sign (VD-U3)', () => {
  it.each(['-đ500.000', '-VNĐ500.000', '-₫500.000'])('VD-U3a accepts AI -500.000 printed as %s', (printed) => {
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Phí dịch vụ 1 1.000.000 1.000.000',
        `Giảm giá 1 ${printed} ${printed}`,
        'Cộng tiền hàng 500.000',
        'Thuế GTGT 50.000',
        'Tổng cộng 550.000',
      ],
      { currency: 'VND', subtotal: '500.000', taxTotal: '50.000', total: '550.000' },
      [
        ['Phí dịch vụ', '1', '1.000.000', '1.000.000'],
        ['Giảm giá', '1', '-500.000', '-500.000'],
      ],
    );
    expect(mapped.lines[1].amount).toEqual(ok('-500000'));
  });

  it('VD-U3b never verifies -66 for AI -66.00 printed as "Total - 66.00"', () => {
    const mapped = read(
      ['Currency: USD', 'Seat 2 30.00 60.00', 'Subtotal 60.00', 'Tax 6.00', 'Total - 66.00'],
      { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '-66.00' },
      [['Seat', '2', '30.00', '60.00']],
      'en',
    );
    expect(mapped.fields.total).toEqual({ value: null, status: 'NEEDS_CHECK', reason: 'NOT_VERBATIM' });
  });
});

/** Một dòng hàng, thuế 0: mỗi số tiền quy đổi nằm trong ngoặc, số nguyên tệ in ngoài ngoặc. */
function zeroTaxTwin(qty: string, price: string, amount: string, convPrice: string, convAmount: string) {
  return read(
    [
      'Đơn vị tiền: VND',
      'Mô tả SL Đơn giá Thành tiền',
      `Slack ${qty} ${price} ${amount}`,
      `Quy đổi (${convPrice}) (${convAmount})`,
      `Cộng tiền hàng ${amount}`,
      `Quy đổi (${convAmount})`,
      'Thuế 0',
      `Tổng cộng ${amount}`,
      `Quy đổi (${convAmount})`,
    ],
    { currency: 'VND', subtotal: convAmount, taxTotal: '0', total: convAmount },
    [['Slack', qty, convPrice, convAmount]],
  );
}

describe('invoice INV-90 rule 5 R3 single converted value (VD-U4)', () => {
  it.each([
    ['VD-U4a', '15', '10', '150', '250.000', '3.750.000'],
    ['VD-U4b', '2', '5000', '10000', '850.000', '1.700.000'],
    ['VD-U4c', '1', '5000', '5000', '850.000', '850.000'],
  ])('%s keeps a positive zero-tax invoice with a converted copy empty', (_id, qty, price, amount, conv, total) => {
    const mapped = zeroTaxTwin(qty, price, amount, conv, total);
    expect(mapped.fields.total).toEqual(empty);
    expect(mapped.fields.subtotal).toEqual(empty);
    expect(mapped.signConflict).toBe(true);
  });

  it('VD-U4d keeps a real zero-tax refund negative when no other number repeats', () => {
    const mapped = read(
      ['Đơn vị tiền: VND', 'Figma 1 (850.000) (850.000)', 'Thuế 0', 'Tổng cộng (850.000)'],
      { currency: 'VND', subtotal: '850.000', taxTotal: '0', total: '850.000' },
      [['Figma', '1', '850.000', '850.000']],
    );
    expect(mapped.fields.total).toEqual(ok('-850000'));
    expect(mapped.signConflict).toBeUndefined();
  });

  it.each([
    ['số lượng in ở hai dòng', 'Số ghế 3', 'Figma 3 (100.000) (300.000)', '3', '100.000', '300.000'],
    ['số thứ tự đầu dòng in lại nơi khác', 'Trang 7', '7 Figma 1 (850.000) (850.000)', '1', '850.000', '850.000'],
    [
      'ký hiệu tiền cách số quá 64 ký tự',
      `Ref $${' '.repeat(70)}5`,
      'Figma 1 (850.000) (850.000)',
      '1',
      '850.000',
      '850.000',
    ],
  ])('A5 keeps a zero-tax refund negative: %s', (_label, extra, row, qty, price, amount) => {
    const mapped = read(
      ['Đơn vị tiền: VND', extra, row, 'Thuế 0', `Tổng cộng (${amount})`],
      { currency: 'VND', subtotal: amount, taxTotal: '0', total: amount },
      [['Figma', qty, price, amount]],
    );
    expect(mapped.fields.total).toEqual(ok(`-${amount.replaceAll('.', '')}`));
    expect(mapped.signConflict).toBeUndefined();
  });

  it('VD-U4e ignores "Ngày 10 tháng 11 năm 2026" on a real refund with 10% tax', () => {
    const mapped = read(
      [
        'Ngày 10 tháng 11 năm 2026',
        'Đơn vị tiền: VND',
        'Phí dịch vụ 2 (1.500.000) (3.000.000)',
        'Cộng tiền hàng (3.000.000)',
        'Thuế GTGT (300.000)',
        'Tổng cộng (3.300.000)',
      ],
      { currency: 'VND', subtotal: '3.000.000', taxTotal: '300.000', total: '3.300.000' },
      [['Phí dịch vụ', '2', '1.500.000', '3.000.000']],
    );
    expect(mapped.fields.total).toEqual(ok('-3300000'));
    expect(mapped.signConflict).toBeUndefined();
  });
});

/** Hoàn tiền khép kín (tiền trong ngoặc), kèm số nguyên tệ in ngoài ngoặc ở dòng trên. */
function twoValueRefund(originals: string, amount: string, tax: string, total: string) {
  return read(
    [
      'Đơn vị tiền: VND',
      originals,
      `Zentrix 1 (${amount}) (${amount})`,
      `Cộng tiền hàng (${amount})`,
      `Thuế GTGT (${tax})`,
      `Tổng cộng (${total})`,
    ],
    { currency: 'VND', subtotal: amount, taxTotal: tax, total },
    [['Zentrix', '1', amount, amount]],
  );
}

describe('invoice INV-90 rule 5 R3 guards for the converted-twin tolerance (A5)', () => {
  it('A5 keeps one minimal unit of tolerance for small amounts (lệch 1, 0,05% = 0,55)', () => {
    const mapped = twoValueRefund('Gốc 30 rồi 33', '1.000', '101', '1.101');
    expect(mapped.signConflict).toBe(true);
    expect(mapped.fields.total).toEqual(empty);
  });

  it('A5 keeps the 0,05% tolerance for large amounts (lệch 400 trên 1.100.400)', () => {
    const mapped = twoValueRefund('Gốc 30 rồi 33', '1.000.000', '100.400', '1.100.400');
    expect(mapped.signConflict).toBe(true);
    expect(mapped.fields.total).toEqual(empty);
  });

  it('A5 does not widen the tolerance to percents (lệch 1,8% vẫn là hoàn tiền)', () => {
    const mapped = twoValueRefund('Gốc 30 rồi 33', '1.000.000', '120.000', '1.120.000');
    expect(mapped.fields.total).toEqual(ok('-1120000'));
    expect(mapped.signConflict).toBeUndefined();
  });

  it('A5 joins an original printed as three space groups (1 010 900)', () => {
    const mapped = twoValueRefund('Gốc 919 000 và 1 010 900', '151.635.000', '15.163.500', '166.798.500');
    expect(mapped.signConflict).toBe(true);
    expect(mapped.fields.total).toEqual(empty);
  });
});

describe('invoice INV-90 rule 5 R3 guards for the unclean occurrence (A5)', () => {
  const tax = (printed: string) =>
    read(
      ['Currency: USD', 'Seat 2 30.00 60.00', 'Subtotal 60.00', printed, 'Total 66.00'],
      { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' },
      [['Seat', '2', '30.00', '60.00']],
      'en',
    ).fields.taxTotal;

  it.each([
    'Tax (10% VAT: $6.00)',
    'Tax GST-6.00',
    'Tax 6.00-2027',
    `Tax (${'ghi chú '.repeat(9)}6.00)`,
    `Tax (6.00${' ghi chú'.repeat(9)})`,
  ])('A5 reads the only printed tax as positive: %s', (printed) => {
    expect(tax(printed)).toEqual(ok('6'));
  });
});
