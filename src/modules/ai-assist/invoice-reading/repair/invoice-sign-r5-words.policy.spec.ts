import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';
import { buildInvoicePrefill } from '../prefill/invoice-prefill.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const empty = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
const ok = (value: string) => ({ value, status: 'VERIFIED' });
type Row = [string, string, string, string];
type Money = { currency?: string; subtotal: string; taxTotal: string; total: string; rate?: string };

function read(sourceLines: string[], money: Money, rows: Row[], locale: InvoiceLocale = 'vi') {
  const currency = money.currency ?? 'VND';
  const parsed: InvoiceParsedV2 = {
    sourceText: sourceLines.join('\n'),
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: toSpan(currency),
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
  const mapped = mapInvoice(parsed, locale, '2026-12-15', 'PDF_TEXT');
  const prefill = buildInvoicePrefill({
    result: mapped,
    textSource: 'PDF_TEXT',
    target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
    ...(currency === 'VND' ? {} : { exchangeRate: { currency, rate: '25000', rateDate: '2026-12-01' } }),
    cardFeeBp: 0,
    signConflict: mapped.signConflict === true,
  });
  return { ...mapped, body: prefill.body };
}
type Read = ReturnType<typeof read>;

/** Không ô tổng nào ra số, không tự điền tiền. */
function expectBlocked(result: Read) {
  expect(result.fields.subtotal).toEqual(empty);
  expect(result.fields.total).toEqual(empty);
  for (const line of result.lines) expect(line.amount).toEqual(empty);
  expect(result.signConflict).toBe(true);
  expect(result.body.netAmount).toBeUndefined();
}

function expectRefund(result: Read) {
  expect(result.fields.subtotal).toEqual(ok('-2500000'));
  expect(result.fields.taxTotal).toEqual(ok('-250000'));
  expect(result.fields.total).toEqual(ok('-2750000'));
  expect(result.lines[0].unitPrice).toEqual(ok('-1250000'));
  expect(result.lines[0].amount).toEqual(ok('-2500000'));
  expect(result.signConflict).toBeUndefined();
}

const TITLE = 'HÓA ĐƠN ĐIỀU CHỈNH GIẢM';
const UNIT = 'Đơn vị tiền: VND';
const COPY = 'Quy đổi (1.250.000) (2.500.000)';
const TOTALS = ['Cộng tiền hàng (2.500.000)', 'Thuế GTGT 10% (250.000)', 'Tổng cộng (2.750.000)'];
const MONEY: Money = { subtotal: '2.500.000', taxTotal: '250.000', total: '2.750.000' };
const GRID: Row[] = [['Slack Enterprise Grid', '2', '1.250.000', '2.500.000']];
const SLACK: Row[] = [['Slack', '2', '1.250.000', '2.500.000']];
const refundRow = 'Slack 2 (1.250.000) (2.500.000)';

describe('invoice INV-90 rule 5 R5 positive invoices without a refund word (VD-5aj)', () => {
  it.each<[string, string[], Row[]]>([
    ['số lượng dính chữ', ['Slack x2', '50 100'], SLACK],
    ['bảng dọc', ['Slack', '2', '50', '100'], SLACK],
    ['số ở dòng dưới số lượng', ['Slack 2', '50 100'], SLACK],
    ['mô tả AI khác chữ in', ['Gói nhắn tin nội bộ 2 50 100'], SLACK],
    ['số gốc chỉ ở dòng hàng', ['Slack 2 50 100'], SLACK],
    ['mô tả in trọn ở dòng khác', ['Dịch vụ: Slack Enterprise Grid', 'Slack Enterprise', 'Grid 2 50 100'], GRID],
  ])('VD-5aj keeps a positive converted invoice empty: %s', (_label, item, rows) => {
    expectBlocked(read([UNIT, ...item, COPY, ...TOTALS], MONEY, rows));
  });
});

describe('invoice INV-90 rule 5 R5 real refunds with a refund word (VD-5ak)', () => {
  it.each<[string, string[], Row[]]>([
    ['mô tả ngắt, số ở dòng dưới', ['Slack Enterprise', 'Grid 2 (1.250.000) (2.500.000)'], GRID],
    ['mô tả ngắt, số ở dòng trên', ['Slack Enterprise 2 (1.250.000) (2.500.000)', 'Grid'], GRID],
    ['bảng dọc', ['Slack', '2', '(1.250.000)', '(2.500.000)'], SLACK],
    ['số thứ tự 1.', [`1. ${refundRow}`], SLACK],
    ['số thứ tự 1)', [`1) ${refundRow}`], SLACK],
    ['số thứ tự #1', [`#1 ${refundRow}`], SLACK],
    ['có dòng quy đổi', ['Slack 2 50 100', COPY], SLACK],
  ])('VD-5ak reads every amount as negative: %s', (_label, item, rows) => {
    expectRefund(read([TITLE, UNIT, ...item, ...TOTALS], MONEY, rows));
  });

  it('VD-5ak reads a bare tax rate column on the item row', () => {
    const lines = [TITLE, UNIT, `${refundRow} 10 (250.000)`, TOTALS[0], 'Thuế (250.000)', TOTALS[2]];
    expectRefund(read(lines, { ...MONEY, rate: '10' }, SLACK));
  });
});

const WORDS = [
  'credit note',
  'credit memo',
  'refund',
  'refunded',
  'hoàn tiền',
  'hoàn trả',
  'hoàn phí',
  'điều chỉnh giảm',
];
const plainRefund = (note: string) => read([note, UNIT, refundRow, ...TOTALS], MONEY, SLACK);
const convertedPositive = (note: string) => read([UNIT, 'Slack x2', '50 100', COPY, ...TOTALS, note], MONEY, SLACK);

describe('invoice INV-90 rule 5 R5 refund words (VD-5al)', () => {
  it.each(WORDS.flatMap((word) => [word, word.toUpperCase()]))('VD-5al accepts "%s"', (word) => {
    expectRefund(plainRefund(`Ghi chú ${word} kỳ này`));
  });

  it.each(['Credit\u00a0 note', 'Điều chỉnh\ngiảm', 'HOÀN   TIỀN', 'điều chỉnh giảm'.normalize('NFD')])(
    'VD-5al accepts "%s" across any whitespace and Unicode form',
    (word) => {
      expectRefund(plainRefund(word));
    },
  );

  it.each(['', 'SMS Credit', 'Paid by credit card', 'Refunding', 'refundable', 'Creditnote'])(
    'VD-5al keeps a bracketed invoice empty without a refund word: "%s"',
    (note) => {
      expectBlocked(plainRefund(note));
    },
  );

  it.each([
    'No refunds.',
    'No refund.',
    'no   refunded amounts',
    'Fees are non-refundable',
    'non-refund fee',
    'non‑refund fee',
    'See our refund policy',
    'Refunded\npolicy',
    'Phí không hoàn tiền',
    'Phí KHÔNG\nHOÀN TRẢ',
    'Xem chính sách hoàn tiền',
    'Chính sách   hoàn phí',
    'no credit note',
    'SMS Credit',
    'credit card',
  ])('VD-5al keeps a positive converted invoice empty with footer "%s"', (note) => {
    expectBlocked(convertedPositive(note));
  });

  it('VD-5al still counts a plain refund word next to an excluded one', () => {
    expectRefund(plainRefund('CREDIT NOTE. See our refund policy'));
  });

  it.each(['Tổng 110.00 USD', 'Tổng １１０.００ USD', 'Tổng ₹110', 'Tổng ₩110', 'Tổng 3 000 USD', 'Tổng 3\u00a0000 đ'])(
    'VD-5al keeps the invoice empty when "%s" is printed outside brackets',
    (line) => {
      expectBlocked(plainRefund(`${TITLE}\n${line}`));
    },
  );
});

const usd = (printed: (n: string) => string) =>
  read(
    [
      'CREDIT NOTE',
      'Currency: USD',
      `Seat 2 ${printed('30.00')} ${printed('60.00')}`,
      `Subtotal ${printed('60.00')}`,
      `Tax ${printed('6.00')}`,
      `Total ${printed('66.00')}`,
    ],
    { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' },
    [['Seat', '2', '30.00', '60.00']],
    'en',
  );

describe('invoice INV-90 rule 5 R5 dash after the number (VD-5am)', () => {
  it.each(['-€', '-USD', '-US$', '-đ'])('VD-5am blocks n%s on every amount', (tail) => {
    const result = usd((n) => `${n}${tail}`);
    expect([result.fields.subtotal?.value, result.fields.taxTotal?.value, result.fields.total?.value]).toEqual([
      null,
      null,
      null,
    ]);
    expect(result.signConflict).toBe(true);
    expect(result.body.netAmount).toBeUndefined();
  });

  it('VD-5am reads 30.00-€60.00 as a price range', () => {
    const result = read(
      ['Currency: USD', 'Plan 30.00-€60.00', 'Total 66.00'],
      { currency: 'USD', subtotal: '66.00', taxTotal: '0', total: '66.00' },
      [['Plan', '1', '30.00', '66.00']],
      'en',
    );
    expect(result.lines[0].unitPrice.value).toBe('30');
    expect(result.signConflict).toBeUndefined();
  });
});

const zoom = (space: string, printed: (n: string) => string, currency = 'VND') => {
  const n = (text: string) => text.replaceAll(' ', space);
  return read(
    [
      TITLE,
      `Đơn vị tiền: ${currency}`,
      `Phí dịch vụ 2 ${printed(n('1 500 000'))} ${printed(n('3 000 000'))}`,
      `Cộng tiền hàng ${printed(n('3 000 000'))}`,
      `Thuế GTGT ${printed(n('300 000'))}`,
      `Tổng cộng ${printed(n('3 300 000'))}`,
    ],
    { currency, subtotal: n('3 000 000'), taxTotal: n('300 000'), total: n('3 300 000') },
    [['Phí dịch vụ', '2', n('1 500 000'), n('3 000 000')]],
  );
};

describe('invoice INV-90 rule 5 R5 special spaces inside a number (VD-5am)', () => {
  it.each<[string, string]>([
    ['NBSP', '\u00a0'],
    ['narrow NBSP', '\u202f'],
  ])('VD-5am never verifies a space-grouped tail as positive: %s', (_label, space) => {
    for (const [printed, currency] of [
      [(n: string) => `–${n}`, 'VND'],
      [(n: string) => `(VND${n})`, 'VND'],
      [(n: string) => `(¥ ${n})`, 'JPY'],
    ] as const) {
      const result = zoom(space, printed, currency);
      expect(result.fields.taxTotal).toEqual(empty);
      expect([result.fields.subtotal?.value, result.fields.total?.value]).toEqual([null, null]);
      expect(result.signConflict).toBe(true);
      expect([result.body.netAmount, result.body.nonDeductibleTax]).toEqual([undefined, undefined]);
    }
  });

  it.each<[string, string, string, InvoiceLocale]>([
    ['nhóm đứng trước dài hơn một nhóm', '–12 345 500 000', '500 000', 'vi'],
    ['số có phần lẻ', '–3 300.00', '300.00', 'en'],
  ])('VD-5am checks the sign of the full number: %s', (_label, printed, tail, locale) => {
    const result = read(
      [`Thuế ${printed}`],
      { currency: 'USD', subtotal: tail, taxTotal: tail, total: tail },
      [],
      locale,
    );
    expect(result.fields.taxTotal?.value).toBeNull();
    expect(result.signConflict).toBe(true);
  });
});

const discounted = (row: string, extra: string[] = []) =>
  read(
    [
      UNIT,
      'Phí dịch vụ 1 1.000.000 1.000.000',
      row,
      ...extra,
      'Cộng tiền hàng 800.000',
      'Thuế GTGT 80.000',
      'Tổng cộng 880.000',
    ],
    { subtotal: '800.000', taxTotal: '80.000', total: '880.000' },
    [
      ['Phí dịch vụ', '1', '1.000.000', '1.000.000'],
      ['Giảm giá', '1', '200.000', '200.000'],
    ],
  );
const DISCOUNT = 'Giảm giá 1 (200.000) (200.000)';

describe('invoice INV-90 rule 5 R5 clean row of a discount line (VD-5an)', () => {
  it.each([`2. ${DISCOUNT}`, `2) ${DISCOUNT}`, `#2 ${DISCOUNT}`, `| 2 | ${DISCOUNT}`, `2 | ${DISCOUNT}`])(
    'VD-5an accepts the line number in "%s"',
    (row) => {
      const result = discounted(row);
      expect(result.lines[1].amount).toEqual(ok('-200000'));
      expect(result.fields.total).toEqual(ok('880000'));
      expect(result.signConflict).toBeUndefined();
    },
  );

  it.each([
    ['dòng chỉ có số trong ngoặc', '(200.000) (200.000)'],
    ['dòng còn số khác', `${DISCOUNT} 20`],
  ])('VD-5an does not flip a discount on an unclean row: %s', (_label, row) => {
    const result = discounted(row);
    expect(result.lines[1].amount).toEqual(empty);
    expect(result.signConflict).toBe(true);
  });
});

describe('invoice INV-90 rule 5 R5 one doubtful cell (mutations MUT-12, MUT-14e, MUT-14f)', () => {
  it('VD-5ak keeps a refund empty when a unit price is also printed outside brackets', () => {
    const result = read(
      ['CREDIT NOTE', 'Seat list 50', 'Seat 2 (50) (100)', 'Subtotal (100)', 'Tax 0', 'Total (100)'],
      { currency: 'USD', subtotal: '100', taxTotal: '0', total: '100' },
      [['Seat', '2', '50', '100']],
      'en',
    );
    expectBlocked(result);
  });

  it('VD-5an flips no line when the total is also printed outside brackets', () => {
    const result = discounted(DISCOUNT, ['Tương đương (880.000)']);
    expect(result.lines[1].amount).toEqual(empty);
    expect(result.signConflict).toBe(true);
  });

  it('VD-5an accepts a bare tax rate on the discount row', () => {
    const result = read(
      [
        UNIT,
        'Phí dịch vụ 1 1.000.000 1.000.000',
        `${DISCOUNT} 10`,
        'Cộng tiền hàng 800.000',
        'Thuế 80.000',
        'Tổng cộng 880.000',
      ],
      { subtotal: '800.000', taxTotal: '80.000', total: '880.000', rate: '10' },
      [
        ['Phí dịch vụ', '1', '1.000.000', '1.000.000'],
        ['Giảm giá', '1', '200.000', '200.000'],
      ],
    );
    expect(result.lines[1].amount).toEqual(ok('-200000'));
    expect(result.signConflict).toBeUndefined();
  });
});

describe('invoice INV-90 rule 5 R5 every discount row must be clean', () => {
  it.each([
    ['dòng bẩn đứng sau', ['Giảm giá A 1 (200.000) (200.000)', 'Giảm giá B 1 (100.000) (100.000) 20']],
    ['dòng bẩn đứng trước', ['Giảm giá A 1 (200.000) (200.000) 20', 'Giảm giá B 1 (100.000) (100.000)']],
  ])('VD-5an flips no line when one of two discount rows is unclean: %s', (_label, rows) => {
    const result = read(
      [
        UNIT,
        'Phí dịch vụ 1 1.000.000 1.000.000',
        ...rows,
        'Cộng tiền hàng 700.000',
        'Thuế GTGT 70.000',
        'Tổng cộng 770.000',
      ],
      { subtotal: '700.000', taxTotal: '70.000', total: '770.000' },
      [
        ['Phí dịch vụ', '1', '1.000.000', '1.000.000'],
        ['Giảm giá A', '1', '200.000', '200.000'],
        ['Giảm giá B', '1', '100.000', '100.000'],
      ],
    );
    expect(result.lines[1].amount).toEqual(empty);
    expect(result.lines[2].amount).toEqual(empty);
    expect(result.signConflict).toBe(true);
  });
});
