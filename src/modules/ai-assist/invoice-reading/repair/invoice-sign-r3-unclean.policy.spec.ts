import { readFileSync } from 'node:fs';
import type { InvoiceParsedV2, InvoiceTextSource } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';
import { buildInvoicePrefill } from '../prefill/invoice-prefill.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const empty = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };
const ok = (value: string) => ({ value, status: 'VERIFIED' });
type Row = [string, string | null, string | null, string | null];
type Money = { currency: string; subtotal: string | null; taxTotal: string; total: string };

function read(sourceLines: string[], money: Money, rows: Row[], locale: InvoiceLocale) {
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
  return { mapped, netAmount: prefill.body.netAmount };
}

type Print = (n: string) => string;
const plain: Print = (n) => n;
const USD: Money = { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' };
const USD_ROWS: Row[] = [['Seat', '2', '30.00', '60.00']];
const usd = (w: Print, over: { total?: string; tax?: string; note?: string } = {}) =>
  read(
    [
      'Invoice',
      'Currency: USD',
      ...(over.note ? [over.note] : []),
      `Seat 2 ${w('30.00')} ${w('60.00')}`,
      `Subtotal ${w('60.00')}`,
      over.tax ?? `Tax ${w('6.00')}`,
      `Total ${over.total ?? w('66.00')}`,
    ],
    USD,
    USD_ROWS,
    'en',
  );
const VND: Money = { currency: 'VND', subtotal: '3.000.000', taxTotal: '300.000', total: '3.300.000' };
const VND_ROWS: Row[] = [['Phí dịch vụ', '2', '1.500.000', '3.000.000']];
const vnd = (w: Print, over: { tax?: string } = {}) =>
  read(
    [
      'HÓA ĐƠN',
      'Đơn vị tiền: VND',
      `Phí dịch vụ 2 ${w('1.500.000')} ${w('3.000.000')}`,
      `Cộng tiền hàng ${w('3.000.000')}`,
      over.tax ?? `Thuế GTGT ${w('300.000')}`,
      `Tổng cộng ${w('3.300.000')}`,
    ],
    VND,
    VND_ROWS,
    'vi',
  );

function expectBlocked({ mapped, netAmount }: ReturnType<typeof read>) {
  for (const field of [mapped.fields.subtotal, mapped.fields.taxTotal, mapped.fields.total]) {
    expect(field).toEqual(empty);
  }
  expect(mapped.lines[0].unitPrice).toEqual(empty);
  expect(mapped.lines[0].amount).toEqual(empty);
  expect(mapped.signConflict).toBe(true);
  expect(netAmount).toBeUndefined();
}

function expectPositive({ mapped, netAmount }: ReturnType<typeof read>, money: Money) {
  const bare = (n: string) => (money.currency === 'VND' ? n.replaceAll('.', '') : String(Number(n)));
  expect(mapped.fields.taxTotal).toEqual(ok(bare(money.taxTotal)));
  expect(mapped.fields.total).toEqual(ok(bare(money.total)));
  expect(mapped.signConflict).toBeUndefined();
  expect(netAmount).toBeDefined();
}

describe('invoice INV-90 rule 5 R3 unclean occurrence on joined text (VD-U2)', () => {
  it.each<[string, Print]>([
    ['(n⏎USD)', (n) => `(${n}\nUSD)`],
    ['(USD⏎n)', (n) => `(USD\n${n})`],
    ['($n⏎USD)', (n) => `($${n}\nUSD)`],
  ])('VD-U2a blocks a parenthesis wrapped over two lines: %s', (_label, w) => {
    expectBlocked(usd(w));
  });

  it.each<[string, Print]>([
    ['(n⏎đồng)', (n) => `(${n}\nđồng)`],
    ['–⏎n', (n) => `–\n${n}`],
  ])('VD-U2b blocks a wrapped Vietnamese negative: %s', (_label, w) => {
    expectBlocked(vnd(w));
  });

  it('VD-U2c blocks a total wrapped as (66.00⏎USD) while other amounts print (n USD)', () => {
    const { mapped, netAmount } = usd((n) => `(${n} USD)`, { total: '(66.00\nUSD)' });
    expect(mapped.fields.total).toEqual(empty);
    expect(mapped.signConflict).toBe(true);
    expect(netAmount).toBeUndefined();
  });

  it.each<[string, Print]>([
    ['–đn', (n) => `–đ${n}`],
    ['–vnđ n', (n) => `–vnđ ${n}`],
    ['– đồng n', (n) => `– đồng ${n}`],
  ])('VD-U2d blocks a dash before a Vietnamese money token: %s', (_label, w) => {
    expectBlocked(vnd(w));
  });

  it.each<[string, Print]>([
    ['-USD $n', (n) => `-USD $${n}`],
    ['-US $n', (n) => `-US $${n}`],
    ['-AUD $n', (n) => `-AUD $${n}`],
    ['-usd n', (n) => `-usd ${n}`],
  ])('VD-U2e blocks a dash before two money tokens or a lowercase code: %s', (_label, w) => {
    expectBlocked(usd(w));
  });

  it.each<[string, Print]>([
    ['n Cr', (n) => `${n} Cr`],
    ['n USD CR', (n) => `${n} USD CR`],
    ['n USD-', (n) => `${n} USD-`],
    ['n (CR)', (n) => `${n} (CR)`],
    ['n⏎CR', (n) => `${n}\nCR`],
  ])('VD-U2f blocks a trailing sign after at most one money token: %s', (_label, w) => {
    expectBlocked(usd(w));
  });

  it('VD-U2g keeps "Tax - VAT $6.00" positive (uppercase word is not a money token)', () => {
    expectPositive(usd(plain, { tax: 'Tax - VAT $6.00' }), USD);
  });

  it('VD-U2g keeps "Tiền thuế - VAT 300.000" positive', () => {
    expectPositive(vnd(plain, { tax: 'Tiền thuế - VAT 300.000' }), VND);
  });

  it('VD-U2g keeps "Figma - PRO 60.00" positive', () => {
    const { mapped } = read(
      ['Invoice', 'Currency: USD', 'Figma - PRO 60.00', 'Total 66.00'],
      { currency: 'USD', subtotal: null, taxTotal: '6.00', total: '66.00' },
      [['Figma - PRO', null, null, '60.00']],
      'en',
    );
    expect(mapped.lines[0].amount).toEqual(ok('60'));
    expect(mapped.signConflict).toBeUndefined();
  });

  it('VD-U2g keeps "– gói 60.000" positive', () => {
    const { mapped } = read(
      ['Đơn vị tiền: VND', 'Phí dịch vụ 2 – gói 60.000 120.000', 'Tổng cộng 132.000'],
      { currency: 'VND', subtotal: null, taxTotal: '12.000', total: '132.000' },
      [['Phí dịch vụ', '2', '60.000', '120.000']],
      'vi',
    );
    expect(mapped.lines[0].unitPrice.value).toBe('60000');
    expect(mapped.signConflict).toBeUndefined();
  });

  it.each<[string, Parameters<typeof usd>[0], Parameters<typeof usd>[1]]>([
    ['Total 66.00 CR-2026-014', plain, { total: '66.00 CR-2026-014' }],
    ['Total 30.00–66.00', plain, { total: '30.00–66.00' }],
    ['Code A-60.00', (n) => (n === '60.00' ? `A-${n}` : n), {}],
    ['CR 60.00', (n) => (n === '60.00' ? `CR ${n}` : n === '30.00' ? `${n} each` : n), {}],
  ])('VD-U2h reads the only printed copy as positive: %s', (_note, w, over) => {
    const result = usd(w, over);
    expect(result.mapped.lines[0].amount).toEqual(ok('60'));
    expect(result.mapped.fields.subtotal).toEqual(ok('60'));
    expectPositive(result, USD);
  });
});

interface Vd {
  id: string;
  locale: InvoiceLocale;
  textSource: InvoiceTextSource;
  businessDate: string;
  sourceText: string;
  header: Record<string, string | null>;
  lines: Array<Record<string, string | null>>;
  taxLines: Array<Record<string, string | null>>;
  expect: Record<string, [string | null, string, string?]>;
  signConflict?: boolean;
}

describe('invoice INV-90 rule 5 R3 keeps the SPEC fixtures (VD-U2i)', () => {
  const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as { invoice: Vd[] };
  const spans = (row: Record<string, string | null>) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, toSpan(value)]));

  it.each(vd.invoice.map((c) => [c.id, c] as const))('VD-U2i keeps %s as before', (_id, c) => {
    const parsed = {
      sourceText: c.sourceText,
      pageCount: 1,
      textTruncated: false,
      header: { ...spans(c.header), sellerName: null, taxLines: c.taxLines.map(spans) },
      lines: c.lines.map(spans),
    } as unknown as InvoiceParsedV2;
    const mapped = mapInvoice(parsed, c.locale, c.businessDate, c.textSource);
    for (const [path, [value, status, reason]] of Object.entries(c.expect)) {
      const actual = path.split('.').reduce<unknown>((cur, key) => (cur as Record<string, unknown>)[key], mapped);
      expect(actual).toEqual(reason === undefined ? { value, status } : { value, status, reason });
    }
    if (c.signConflict !== undefined) expect(mapped.signConflict === true).toBe(c.signConflict);
  });
});
