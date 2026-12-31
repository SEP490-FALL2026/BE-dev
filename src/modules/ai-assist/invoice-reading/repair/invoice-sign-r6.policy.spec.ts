import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';
import { buildInvoicePrefill } from '../prefill/invoice-prefill.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
type Money = { currency: string; subtotal: string | null; taxTotal: string; total: string | null };
type Row = [string, string, string, string];

function read(source: string[], money: Money, rows: Row[], locale: InvoiceLocale = 'vi') {
  const parsed: InvoiceParsedV2 = {
    sourceText: source.join('\n'),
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
    creditPaper: mapped.creditPaper === true,
  });
  return { ...mapped, body: prefill.body, cells: prefill.cells, taxes: prefill.taxes };
}
type Read = ReturnType<typeof read>;
const totals = (result: Read) => [
  result.fields.subtotal?.value,
  result.fields.taxTotal?.value,
  result.fields.total?.value,
];
const autoFilled = ({ body }: Read) => [body.netAmount, body.nonDeductibleTax, body.unitPriceOriginal];

describe('invoice INV-90 rule 5 R6 dash cell before the quantity (VD-5ao)', () => {
  it('VD-5ao reads "Zoom Pro - 3 350.000 1.050.000" as a normal invoice', () => {
    const result = read(
      [
        'HÓA ĐƠN',
        'Đơn vị tiền: VND',
        'Zoom Pro - 3 350.000 1.050.000',
        'Cộng 1.050.000',
        'Thuế 105.000',
        'Tổng 1.155.000',
      ],
      { currency: 'VND', subtotal: '1.050.000', taxTotal: '105.000', total: '1.155.000' },
      [['Zoom Pro', '3', '350.000', '1.050.000']],
    );
    expect(result.lines[0].unitPrice).toEqual({ value: '350000', status: 'VERIFIED' });
    expect(result.signConflict).toBeUndefined();
    expect(result.body.netAmount).toEqual({ amount: '1050000' });
    expect(result.body.nonDeductibleTax).toEqual({ amount: '105000' });
  });
});

const usd = (printed: (n: string) => string, head: string, extra: string[] = []) =>
  read(
    [
      head,
      'Currency: USD',
      `Seat 2 ${printed('30.00')} ${printed('60.00')}`,
      `Subtotal ${printed('60.00')}`,
      `Tax ${printed('6.00')}`,
      `Total ${printed('66.00')}`,
      ...extra,
    ],
    { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' },
    [['Seat', '2', '30.00', '60.00']],
    'en',
  );
const asIs = (n: string) => n;
describe('invoice INV-90 rule 5 R6 credit paper printed with plain numbers (VD-5aq)', () => {
  const expectNotFilled = (result: Read) => {
    expect(autoFilled(result)).toEqual([undefined, undefined, undefined]);
    for (const cell of ['netAmount', 'deductibleTax', 'nonDeductibleTax', 'unitPriceOriginal'] as const) {
      expect(result.cells[cell]).toMatchObject({ origin: 'NONE', review: 'CHECK', reasons: ['CREDIT_NOTE'] });
    }
    expect(result.taxes).toEqual([]);
  };

  it.each(['CREDIT NOTE', 'Credit memo', 'HÓA ĐƠN ĐIỀU CHỈNH GIẢM'])(
    'VD-5aq fills no money for "%s" but still shows the printed amounts',
    (head) => {
      const result = usd(asIs, head);
      expect(totals(result)).toEqual(['60', '6', '66']);
      expectNotFilled(result);
    },
  );

  it('VD-5aq fills no money for "(66.00 USD)" next to a line repeating the original numbers', () => {
    expectNotFilled(usd((n) => `(${n} USD)`, 'CREDIT NOTE', ['Original invoice: 30.00 60.00 6.00 66.00']));
  });

  it('VD-5aq leaves a credit note with a negative total to the existing rule', () => {
    const result = usd((n) => `(${n})`, 'CREDIT NOTE');
    expect(totals(result)).toEqual(['-60', '-6', '-66']);
    expect(result.creditPaper).toBeUndefined();
  });

  it('VD-5aq uses the subtotal when the total is missing', () => {
    const result = read(
      ['CREDIT NOTE', 'Currency: USD', 'Seat 2 30.00 60.00', 'Subtotal 60.00', 'Tax 6.00'],
      { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: null },
      [['Seat', '2', '30.00', '60.00']],
      'en',
    );
    expectNotFilled(result);
  });

  it.each(['INVOICE - Refund within 30 days', 'Hoàn tiền trong 30 ngày', 'INVOICE (no credit note)'])(
    'VD-5aq fills money as usual for "%s"',
    (head) => {
      const result = usd(asIs, head);
      expect(result.body.netAmount).toEqual({ amount: '1500000' });
      expect(result.body.nonDeductibleTax).toEqual({ amount: '150000' });
      expect(result.body.unitPriceOriginal).toEqual({ amount: '30', currency: 'USD' });
    },
  );
});

// Mỗi ca giữ một điều kiện của phép _không còn số tiền dương nào_ và của chữ hoàn tiền (mã đột biến của review R5).
const refund = (extra: string, head = 'CREDIT NOTE', tax = 'Thuế GTGT (250.000)') =>
  read(
    [
      head,
      extra,
      'Đơn vị tiền: VND',
      'Slack 2 (1.250.000) (2.500.000)',
      'Cộng tiền hàng (2.500.000)',
      tax,
      'Tổng cộng (2.750.000)',
    ],
    { currency: 'VND', subtotal: '2.500.000', taxTotal: '250.000', total: '2.750.000' },
    [['Slack', '2', '1.250.000', '2.500.000']],
  );

describe('invoice INV-90 rule 5 R6 guards of the positive-money check (P2, P3, P4, P5, P7, P8, P11)', () => {
  it.each<[string, Read]>([
    ['P2 a zero payment is not positive money', refund('Đã thanh toán 0.00')],
    ['P3 a date is not money', refund('Ngày 10.11.2026')],
    ['P4 a percentage is not money', refund('', 'CREDIT NOTE', 'Thuế GTGT 10,00% (250.000)')],
  ])('%s', (_label, result) => {
    expect(result.fields.total?.value).toBe('-2750000');
  });

  it.each<[string, Read]>([
    ['P5 an ISO code on the left marks money', refund('Gốc USD 3000')],
    ['P7 a thousands-grouped number is money', refund('Gốc 3.100.000')],
    ['P8 a number with two decimals is money', refund('Gốc 110.00')],
    ['P11 "Xrefund" is not a refund word', refund('', 'Xrefund')],
  ])('%s', (_label, result) => {
    expect(result.fields.total?.value).toBeNull();
    expect(result.signConflict).toBe(true);
  });
});
