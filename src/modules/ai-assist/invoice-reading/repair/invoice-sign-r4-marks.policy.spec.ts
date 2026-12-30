import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';
import { buildInvoicePrefill } from '../prefill/invoice-prefill.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const empty = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
const ok = (value: string) => ({ value, status: 'VERIFIED' });
type Row = [string, string, string, string];
type Money = { currency: string; subtotal: string; taxTotal: string; total: string };

function read(sourceLines: string[], money: Money, rows: Row[], locale: InvoiceLocale = 'en') {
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
  const mapped = mapInvoice(parsed, locale, '2026-12-15', 'PDF_TEXT');
  const prefill = buildInvoicePrefill({
    result: mapped,
    textSource: 'PDF_TEXT',
    target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
    ...(money.currency === 'VND'
      ? {}
      : { exchangeRate: { currency: money.currency, rate: '25000', rateDate: '2026-12-01' } }),
    cardFeeBp: 0,
    signConflict: mapped.signConflict === true,
  });
  return { mapped, body: prefill.body };
}

/** Không ô tiền nào ra số, và không tự điền tiền. */
function expectNothing({ mapped, body }: ReturnType<typeof read>) {
  for (const field of [mapped.fields.subtotal, mapped.fields.taxTotal, mapped.fields.total]) {
    expect(field).toEqual(empty);
  }
  expect(mapped.signConflict).toBe(true);
  expect(body.netAmount).toBeUndefined();
  expect(body.nonDeductibleTax).toBeUndefined();
}

const ZOOM: Money = { currency: 'VND', subtotal: '3 000 000', taxTotal: '300 000', total: '3 300 000' };
const zoom = (printed: (n: string) => string, currency = 'VND') =>
  read(
    [
      'HÓA ĐƠN ĐIỀU CHỈNH GIẢM',
      `Đơn vị tiền: ${currency}`,
      `Phí dịch vụ 2 ${printed('1 500 000')} ${printed('3 000 000')}`,
      `Cộng tiền hàng ${printed('3 000 000')}`,
      `Thuế GTGT ${printed('300 000')}`,
      `Tổng cộng ${printed('3 300 000')}`,
    ],
    { ...ZOOM, currency },
    [['Phí dịch vụ', '2', '1 500 000', '3 000 000']],
    'vi',
  );

describe('invoice INV-90 rule 5 R4 space-grouped tail of a longer number (VD-5ae)', () => {
  it.each<[string, (n: string) => string, string]>([
    ['–n', (n) => `–${n}`, 'VND'],
    ['(VND n)', (n) => `(VND${n})`, 'VND'],
    ['(¥ n)', (n) => `(¥ ${n})`, 'JPY'],
  ])('VD-5ae never verifies the tax as positive: %s', (_label, printed, currency) => {
    const { mapped, body } = zoom(printed, currency);
    expect(mapped.fields.taxTotal).toEqual(empty);
    // Tiền hàng và tổng dính mã tiền (`VND3 000 000`) có thể là NOT_VERBATIM; điều cần giữ là không ra số.
    expect([mapped.fields.subtotal?.value, mapped.fields.total?.value]).toEqual([null, null]);
    expect(mapped.signConflict).toBe(true);
    expect([body.netAmount, body.nonDeductibleTax]).toEqual([undefined, undefined]);
  });
});

type Print = (n: string) => string;
const usd = (w: Print, over: { total?: string; tax?: string } = {}) =>
  read(
    [
      'Invoice',
      'Currency: USD',
      `Seat 2 ${w('30.00')} ${w('60.00')}`,
      `Subtotal ${w('60.00')}`,
      over.tax ?? `Tax ${w('6.00')}`,
      over.total ?? `Total ${w('66.00')}`,
    ],
    { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' },
    [['Seat', '2', '30.00', '60.00']],
  );
const vnd = (w: Print) =>
  read(
    [
      'Đơn vị tiền: VND',
      `Phí dịch vụ 2 ${w('1.500.000')} ${w('3.000.000')}`,
      `Cộng tiền hàng ${w('3.000.000')}`,
      `Thuế GTGT ${w('300.000')}`,
      `Tổng cộng ${w('3.300.000')}`,
    ],
    { currency: 'VND', subtotal: '3.000.000', taxTotal: '300.000', total: '3.300.000' },
    [['Phí dịch vụ', '2', '1.500.000', '3.000.000']],
    'vi',
  );

describe('invoice INV-90 rule 5 R4 dash after a money token (VD-5af)', () => {
  it.each(['CHF', 'USD'])('VD-5af blocks %s-n on every amount', (code) => {
    expectNothing(usd((n) => `${code}-${n}`));
  });

  it.each(['VND', 'đ'])('VD-5af blocks %s-n on every amount', (code) => {
    expectNothing(vnd((n) => `${code}-${n}`));
  });

  it('VD-5af blocks a trailing CR after two money tokens', () => {
    expectNothing(usd((n) => `${n} USD $ CR`));
  });

  it.each(['Tax GST-6.00', 'Tax A-6.00'])('VD-5af keeps "%s" positive', (tax) => {
    const { mapped } = usd((n) => n, { tax });
    expect(mapped.fields.taxTotal).toEqual(ok('6'));
    expect(mapped.signConflict).toBeUndefined();
  });

  it('VD-5af keeps "A-60.00" positive', () => {
    const { mapped } = usd((n) => (n === '60.00' ? `A-${n}` : n));
    expect(mapped.lines[0].amount).toEqual(ok('60'));
    expect(mapped.fields.subtotal).toEqual(ok('60'));
    expect(mapped.signConflict).toBeUndefined();
  });
});

const discounted = (printed: string, negative: string) =>
  read(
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
      ['Giảm giá', '1', negative, negative],
    ],
    'vi',
  );

describe('invoice INV-90 rule 5 R4 AI amount signed by a dash after a money token (VD-5af)', () => {
  it('VD-5af accepts AI -60.00 printed as CHF-60.00', () => {
    const { mapped } = read(
      ['Currency: USD', 'Seat 2 CHF-30.00 CHF-60.00', 'Subtotal CHF-60.00', 'Tax CHF-6.00', 'Total CHF-66.00'],
      { currency: 'USD', subtotal: '-60.00', taxTotal: '-6.00', total: '-66.00' },
      [['Seat', '2', '-30.00', '-60.00']],
    );
    expect(mapped.lines[0].amount).toEqual(ok('-60'));
    expect(mapped.fields.total).toEqual(ok('-66'));
  });
});

describe('invoice INV-90 rule 5 R4 negative amount returned by the AI (VD-5ag)', () => {
  it.each(['-500.000', '(500.000)'])('VD-5ag accepts AI %s printed as (500.000⏎đ)', (negative) => {
    expect(discounted('(500.000\nđ)', negative).mapped.lines[1].amount).toEqual(ok('-500000'));
  });

  it('VD-5ag still accepts AI -500.000 printed as -US$500.000', () => {
    expect(discounted('-US$500.000', '-500.000').mapped.lines[1].amount).toEqual(ok('-500000'));
  });
});

describe('invoice INV-90 rule 5 R4 guards of the unclean occurrence (mutations N1, N2, N4, N7, N9, N16)', () => {
  const expectTotal = (result: ReturnType<typeof read>) => {
    expect(result.mapped.fields.total).toEqual(ok('66'));
    expect(result.mapped.signConflict).toBeUndefined();
  };

  it('N1 drops a lone dash cell line by line before joining the lines', () => {
    expectTotal(usd((n) => n, { total: 'Total\n-\n66.00' }));
  });

  it('N2 does not read five capitals before a symbol as a money token', () => {
    expectTotal(usd((n) => n, { total: 'Total - EUROS$66.00' }));
  });

  it('N4 looks past at most two money tokens before the number', () => {
    expectTotal(usd((n) => n, { total: 'Total - USD US$ $66.00' }));
  });

  it('N4 looks past at most two money tokens after the number', () => {
    expectTotal(usd((n) => n, { total: 'Total 66.00 USD $ USD CR' }));
  });

  it.each(['Total 66.00 CR-2026-014', 'Total 66.00 CR_14'])('N7 does not read "%s" as a credit mark', (total) => {
    expectTotal(usd((n) => n, { total }));
  });

  it('N9 keeps looking for the bracket further than twenty characters', () => {
    const { mapped } = usd((n) => n, { total: 'Total (refund issued to the original card: 66.00)' });
    expect(mapped.fields.total).toEqual(empty);
    expect(mapped.signConflict).toBe(true);
  });

  it('N16 ignores a written date without a year on a real refund', () => {
    const { mapped } = read(
      [
        'HÓA ĐƠN ĐIỀU CHỈNH GIẢM',
        'Ngày 10 tháng 11',
        'Đơn vị tiền: VND',
        'Phí dịch vụ 2 (1.500.000) (3.000.000)',
        'Cộng tiền hàng (3.000.000)',
        'Thuế GTGT (300.000)',
        'Tổng cộng (3.300.000)',
      ],
      { currency: 'VND', subtotal: '3.000.000', taxTotal: '300.000', total: '3.300.000' },
      [['Phí dịch vụ', '2', '1.500.000', '3.000.000']],
      'vi',
    );
    expect(mapped.fields.total).toEqual(ok('-3300000'));
    expect(mapped.signConflict).toBeUndefined();
  });
});
