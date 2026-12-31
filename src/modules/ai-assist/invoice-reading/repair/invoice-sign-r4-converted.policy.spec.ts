import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice } from '../invoice-span.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const empty = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
const ok = (value: string) => ({ value, status: 'VERIFIED' });
type Row = [string, string, string, string];
type Money = { subtotal: string; taxTotal: string; total: string; rate?: string };

function read(sourceLines: string[], money: Money, rows: Row[]) {
  const parsed: InvoiceParsedV2 = {
    sourceText: sourceLines.join('\n'),
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: toSpan('VND'),
      subtotal: toSpan(money.subtotal),
      taxTotal: toSpan(money.taxTotal),
      total: toSpan(money.total),
      taxLines: money.rate ? [{ label: toSpan('VAT'), rate: toSpan(money.rate), amount: toSpan(money.taxTotal) }] : [],
    },
    lines: rows.map(([description, quantity, unitPrice, amount]) => ({
      description: toSpan(description),
      quantity: toSpan(quantity),
      unitPrice: toSpan(unitPrice),
      amount: toSpan(amount),
      period: null,
    })),
  };
  return mapInvoice(parsed, 'vi', '2026-12-15', 'PDF_TEXT');
}

/** Hóa đơn dương: không ô nào được ra số âm, ô tổng và tiền hàng để trống kèm `signConflict`. */
function expectBlocked(mapped: ReturnType<typeof read>) {
  expect(mapped.fields.subtotal).toEqual(empty);
  expect(mapped.fields.total).toEqual(empty);
  for (const line of mapped.lines) expect(line.amount).toEqual(empty);
  expect(mapped.signConflict).toBe(true);
}

const flat = (amount: string): Money => ({ subtotal: amount, taxTotal: '0', total: amount });
const sms: Row[] = [['SMS Credit', '100', '25.000', '2.500.000']];
const slack = (qty: string, price: string, amount: string): Row[] => [['Slack', qty, price, amount]];

describe('invoice INV-90 rule 5 R4 original amount on the item row (VD-5aa, 5ab, 5ah)', () => {
  it('VD-5aa keeps a positive zero-tax invoice with unit price 1 empty', () => {
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Mô tả SL Đơn giá Thành tiền (USD)',
        'SMS Credit 100 1 100',
        'Quy đổi (25.000) (2.500.000)',
        'Cộng tiền hàng 100',
        'Quy đổi (2.500.000)',
        'Thuế 0',
        'Tổng cộng 100',
        'Quy đổi (2.500.000)',
      ],
      flat('2.500.000'),
      sms,
    );
    expectBlocked(mapped);
  });

  it('VD-5ab keeps a positive 10% invoice whose original is printed on the item row only', () => {
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Slack 2 50 100',
        'Quy đổi (1.250.000) (2.500.000)',
        'Cộng tiền hàng (2.500.000)',
        'Thuế GTGT 10% (250.000)',
        'Tổng cộng (2.750.000)',
      ],
      { subtotal: '2.500.000', taxTotal: '250.000', total: '2.750.000' },
      slack('2', '1.250.000', '2.500.000'),
    );
    expectBlocked(mapped);
  });

  it('VD-5ah removes only one printed quantity from the item row', () => {
    const mapped = read(
      ['Đơn vị tiền: VND', 'Slack 1 1 1 (25.000) (25.000)', 'Cộng tiền hàng (25.000)', 'Thuế 0', 'Tổng cộng (25.000)'],
      flat('25.000'),
      slack('1', '25.000', '25.000'),
    );
    expectBlocked(mapped);
  });

  it('VD-5ah removes only one printed tax rate from a row', () => {
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Slack 1 (250.000) (250.000)',
        'Cộng tiền hàng (250.000)',
        'Thuế suất 10 10 (25.000)',
        'Tổng cộng (275.000)',
      ],
      { subtotal: '250.000', taxTotal: '25.000', total: '275.000', rate: '10' },
      slack('1', '250.000', '250.000'),
    );
    expectBlocked(mapped);
  });

  it.each(['Phí dịch vụ 01/12/2026-31/12/2026', 'Gói hỗ trợ 10%'])(
    'VD-5ab finds the item row when the description holds a date or a percent: %s',
    (description) => {
      const mapped = read(
        [
          'Đơn vị tiền: VND',
          `${description} 2 50 100`,
          'Quy đổi (1.250.000) (2.500.000)',
          'Cộng tiền hàng (2.500.000)',
          'Thuế GTGT 10% (250.000)',
          'Tổng cộng (2.750.000)',
        ],
        { subtotal: '2.500.000', taxTotal: '250.000', total: '2.750.000' },
        [[description, '2', '1.250.000', '2.500.000']],
      );
      expectBlocked(mapped);
    },
  );
});

describe('invoice INV-90 rule 5 R4 clean-row guards behind the item-row check (VD-5ad, 5ai)', () => {
  const rows = slack('1', '1.250.000', '1.250.000');

  it('VD-5ad keeps the invoice empty when the only original sits on the total row', () => {
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Slack 1 (1.250.000) (1.250.000)',
        'Cộng tiền hàng (1.250.000)',
        'Thuế 0',
        'Tổng 50 (1.250.000)',
      ],
      flat('1.250.000'),
      rows,
    );
    expectBlocked(mapped);
  });

  it('VD-5ai keeps the invoice empty when the converted copy sits on a row without a label', () => {
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Slack 1',
        '50 50',
        '(1.250.000) (1.250.000)',
        'Cộng tiền hàng (1.250.000)',
        'Thuế 0',
        'Tổng cộng (1.250.000)',
      ],
      flat('1.250.000'),
      rows,
    );
    expectBlocked(mapped);
  });
});

/** Mỗi loại chữ in hai lần: một ở phần đầu (trên dòng hàng), một ở chân trang. */
const REPEATED: ReadonlyArray<[string, string, string]> = [
  ['kỳ 11/2026', 'Kỳ dịch vụ: 11/2026', 'Hạn thanh toán tháng 12/2026'],
  ['số hóa đơn và năm', 'Số: HD-2026-001 Ký hiệu: 1C26TAA', 'Năm 2026'],
  ['mã số thuế', 'MST: 0312345678', 'Mã số thuế 0312345678'],
  ['điện thoại', 'Điện thoại: 028 3822 1234', 'Hotline 028 3822 1234'],
  ['Microsoft 365', 'Dịch vụ: Microsoft 365', 'Hỗ trợ Microsoft 365'],
  ['địa chỉ và số trang', 'Quận 1, TP.HCM', 'Trang 1/1'],
  ['số hóa đơn gốc', 'Điều chỉnh giảm cho hóa đơn số 128', 'Theo biên bản hóa đơn 128'],
  ['tháng năm viết chữ', 'tháng 11 năm 2026', 'Kỳ tháng 11 năm 2026'],
  ['ngày viết hai kiểu', 'Ngày 10 tháng 11 năm 2026', '2026-11-10'],
  ['giờ in', 'In lúc 10:30', 'Ký lúc 10:45'],
  ['ngày NFD', 'Ngày 10 tháng 11 năm 2026'.normalize('NFD'), 'Ngày 12 tháng 11 năm 2026'.normalize('NFD')],
  ['số tài khoản', 'STK 19031234567890', 'Chuyển khoản 19031234567890'],
];

describe('invoice INV-90 rule 5 R4 refunds with numbers printed above and below the item (VD-5ac)', () => {
  it.each(REPEATED)('VD-5ac keeps a real zero-tax refund negative: %s', (_label, above, below) => {
    const mapped = read(
      [
        'HÓA ĐƠN ĐIỀU CHỈNH GIẢM',
        above,
        'Đơn vị tiền: VND',
        'Figma 3 (850.000) (2.550.000)',
        'Cộng tiền hàng (2.550.000)',
        'Thuế 0',
        'Tổng cộng (2.550.000)',
        below,
      ],
      flat('2.550.000'),
      [['Figma', '3', '850.000', '2.550.000']],
    );
    expect(mapped.fields.subtotal).toEqual(ok('-2550000'));
    expect(mapped.fields.total).toEqual(ok('-2550000'));
    expect(mapped.lines[0].unitPrice).toEqual(ok('-850000'));
    expect(mapped.lines[0].amount).toEqual(ok('-2550000'));
    expect(mapped.signConflict).toBeUndefined();
  });
});

const TOTALS = ['Cộng tiền hàng (2.500.000)', 'Thuế GTGT 10% (250.000)', 'Tổng cộng (2.750.000)'];
const TITLE = 'HÓA ĐƠN ĐIỀU CHỈNH GIẢM';
const COPY = 'Quy đổi (1.250.000) (2.500.000)';
const WITH_TAX: Money = { subtotal: '2.500.000', taxTotal: '250.000', total: '2.750.000' };
const GRID: Row[] = [['Slack Enterprise Grid', '2', '1.250.000', '2.500.000']];

/** Hoàn tiền thật khép kín: mọi ô tiền âm và đã xác minh. */
function expectRefund(mapped: ReturnType<typeof read>) {
  expect(mapped.fields.subtotal).toEqual(ok('-2500000'));
  expect(mapped.fields.taxTotal).toEqual(ok('-250000'));
  expect(mapped.fields.total).toEqual(ok('-2750000'));
  expect(mapped.lines[0].unitPrice).toEqual(ok('-1250000'));
  expect(mapped.lines[0].amount).toEqual(ok('-2500000'));
  expect(mapped.signConflict).toBeUndefined();
}

describe('invoice INV-90 rule 5 R4 description wrapped over lines (VD-5aj, 5ak)', () => {
  it.each<[string, string[]]>([
    ['số ở dòng dưới', ['Slack Enterprise', 'Grid 2 50 100']],
    ['số ở dòng trên', ['Slack Enterprise 2 50 100', 'Grid']],
    ['số ở dòng giữa', ['Slack', 'Enterprise 2 50 100', 'Grid']],
  ])('VD-5aj keeps a positive invoice empty: %s', (_label, item) => {
    expectBlocked(read(['Đơn vị tiền: VND', ...item, COPY, ...TOTALS], WITH_TAX, GRID));
  });

  it.each<[string, string[]]>([
    ['số ở dòng dưới', ['Slack Enterprise', 'Grid 2 (1.250.000) (2.500.000)']],
    ['số ở dòng trên', ['Slack Enterprise 2 (1.250.000) (2.500.000)', 'Grid']],
  ])('VD-5ak reads a real refund as negative: %s', (_label, item) => {
    expectRefund(read([TITLE, 'Đơn vị tiền: VND', ...item, ...TOTALS], WITH_TAX, GRID));
  });

  it('VD-5aj does not take a row without the quantity as part of a wrapped item', () => {
    const description = 'Backup 500 GB';
    const mapped = read(
      [
        'Đơn vị tiền: VND',
        'Backup 2',
        'GB 500 (1.250.000) (2.500.000)',
        'Cộng tiền hàng (2.500.000)',
        'Thuế GTGT 10% (250.000)',
        'Tổng cộng (2.750.000)',
      ],
      WITH_TAX,
      [[description, '2', '1.250.000', '2.500.000']],
    );
    expectBlocked(mapped);
  });

  it('VD-5aj finds the item row when the description itself has brackets', () => {
    const description = 'Phí hỗ trợ (gói năm)';
    const mapped = read(['Đơn vị tiền: VND', `${description} 2 50 100`, COPY, ...TOTALS], WITH_TAX, [
      [description, '2', '1.250.000', '2.500.000'],
    ]);
    expectBlocked(mapped);
  });
});

describe('invoice INV-90 rule 5 R4 bare tax rate column on the item row (VD-5al)', () => {
  const rated: Money = { ...WITH_TAX, rate: '10' };

  it('VD-5al reads a real refund with a bare rate column as negative', () => {
    const mapped = read(
      [
        TITLE,
        'Đơn vị tiền: VND',
        'Slack 2 (1.250.000) (2.500.000) 10 (250.000)',
        'Cộng tiền hàng (2.500.000)',
        'Thuế (250.000)',
        'Tổng cộng (2.750.000)',
      ],
      rated,
      slack('2', '1.250.000', '2.500.000'),
    );
    expectRefund(mapped);
  });

  const oneSeat = slack('1', '250.000', '250.000');
  const small: Money = { subtotal: '250.000', taxTotal: '25.000', total: '275.000', rate: '10' };

  it.each(['Slack 1 10 10 10', 'Slack 1 10 10%'])(
    'VD-5al keeps a positive invoice whose original equals the rate empty: %s',
    (row) => {
      const mapped = read(
        [
          'Đơn vị tiền: VND',
          row,
          'Quy đổi (250.000) (250.000)',
          'Cộng tiền hàng (250.000)',
          'Thuế (25.000)',
          'Tổng cộng (275.000)',
        ],
        small,
        oneSeat,
      );
      expectBlocked(mapped);
    },
  );
});
