import type { InvoiceParsedV2 } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice } from '../invoice-span.policy';
import { printedRowsOf } from './invoice-row.policy';

describe('printedRowsOf (H3)', () => {
  it('extracts proven rows with pipe cells keeping empty unit cell', () => {
    const source = [
      'Tên hàng | ĐVT | SL | Đơn giá | Thành tiền',
      'Cloud Backup Bộ | | 2 | 500.000 | 1.000.000',
      'Cloud Backup | Bộ | 2 | 500.000 | 1.000.000',
    ].join('\n');
    const rows = printedRowsOf(source);
    expect(rows).toEqual([
      {
        name: 'Cloud Backup Bộ',
        rawLine: 'Cloud Backup Bộ | | 2 | 500.000 | 1.000.000',
        hasNumberColBeforeQty: false,
        hasClearQtyPriceHeader: true,
        tokenBeforeQty: '',
        tail: ['2'],
        unit: null,
        exactCells: true,
        quantity: '2',
        unitPrice: '500.000',
        amount: '1.000.000',
        period: null,
      },
      {
        name: 'Cloud Backup',
        rawLine: 'Cloud Backup | Bộ | 2 | 500.000 | 1.000.000',
        hasNumberColBeforeQty: false,
        hasClearQtyPriceHeader: true,
        tokenBeforeQty: 'Bộ',
        tail: ['Bộ', '2'],
        unit: 'Bộ',
        exactCells: true,
        quantity: '2',
        unitPrice: '500.000',
        amount: '1.000.000',
        period: null,
      },
    ]);
  });

  it('rejects wrapped number-only lines that have no product name', () => {
    const source = 'Tên hàng Số lượng Đơn giá Thành tiền\nCloud Backup\n1 x 400.000 400.000';
    expect(printedRowsOf(source)).toEqual([]);
  });

  it('keeps unit words preceded by a number inside the product name', () => {
    const source = [
      'STT Tên hàng ĐVT Số lượng Đơn giá Thành tiền',
      'Bảo trì 12 tháng 2 500.000 1.000.000',
      '1 Gói 5 người dùng Gói 2 200.000 400.000',
    ].join('\n');
    const rows = printedRowsOf(source);
    expect(rows.map((r) => ({ name: r.name, unit: r.unit, qty: r.quantity }))).toEqual([
      { name: 'Bảo trì 12 tháng', unit: null, qty: '2' },
      { name: 'Gói 5 người dùng', unit: 'Gói', qty: '2' },
    ]);
  });

  it('skips inverted price-before-qty tables even when amount column is Total cost or Ext. price', () => {
    expect(printedRowsOf('Item | Unit price | Qty | Total cost\nBox | 20 | 5 | 100\nUSD')).toEqual([]);
    expect(printedRowsOf('Item | Price | Qty | Ext. price\nBox | 20 | 5 | 100\nUSD')).toEqual([]);
    const costCenterRows = printedRowsOf('Cost center | Item | Qty | Amount\nCC01 | Box | 5 | 20 | 100\nUSD');
    expect(costCenterRows).toHaveLength(1);
    expect(costCenterRows[0]?.quantity).toBe('5');
  });
});

describe('invoice MUT-W4 guards (SPEC 0.9 §12.3)', () => {
  const makeParsed = (
    sourceText: string,
    line: { description: string; quantity: string; unitPrice: string | null; amount: string },
  ): InvoiceParsedV2 => ({
    sourceText,
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: { text: 'VND' },
      subtotal: null,
      taxTotal: null,
      total: null,
      taxLines: [],
    },
    lines: [
      {
        description: { text: line.description },
        quantity: { text: line.quantity },
        unitPrice: line.unitPrice === null ? null : { text: line.unitPrice },
        amount: { text: line.amount },
        period: null,
      },
    ],
  });

  const baseLine = {
    description: 'Dịch vụ lưu trữ',
    quantity: '500.000',
    unitPrice: '500.000',
    amount: '1.000.000',
  };

  it('MUT-W4-3 ignores parenthesized text between qty and unit price headers', () => {
    const mapped = mapInvoice(
      makeParsed('Tên hàng SL (cái) Đơn giá Thành tiền\nDịch vụ lưu trữ 2 500.000 1.000.000\nVND', baseLine),
      'vi',
      '2026-12-18',
    );
    expect({ value: mapped.lines[0].quantity.value, status: mapped.lines[0].quantity.status }).toEqual({
      value: '2',
      status: 'NEEDS_CHECK',
    });
  });

  it('MUT-W4-4 ignores ISO currency code between qty and unit price headers', () => {
    const mapped = mapInvoice(
      makeParsed('Tên hàng SL EUR Đơn giá Thành tiền\nDịch vụ lưu trữ 2 500.000 1.000.000\nVND', baseLine),
      'vi',
      '2026-12-18',
    );
    expect({ value: mapped.lines[0].quantity.value, status: mapped.lines[0].quantity.status }).toEqual({
      value: '2',
      status: 'NEEDS_CHECK',
    });
  });

  it('MUT-W4-5 does not treat single-side match as swapped columns when qty and price headers are unclear', () => {
    const mapped = mapInvoice(
      makeParsed('Tên hàng SL Thành tiền\nDịch vụ lưu trữ 2 500.000 1.000.000\nVND', baseLine),
      'vi',
      '2026-12-18',
    );
    expect({ value: mapped.lines[0].quantity.value, status: mapped.lines[0].quantity.status }).toEqual({
      value: '2',
      status: 'NEEDS_CHECK',
    });
  });

  it('MUT-W4-6 keeps early return when quantity already matches in unclear-header table', () => {
    const mapped = mapInvoice(
      makeParsed('Tên hàng SL Thành tiền\nDịch vụ lưu trữ 24 24 500.000 12.000.000\nVND', {
        description: 'Dịch vụ lưu trữ 24',
        quantity: '24',
        unitPrice: null,
        amount: '12.000.000',
      }),
      'vi',
      '2026-12-18',
    );
    expect(mapped.lines[0].description.status).toBe('VERIFIED');
    expect({ value: mapped.lines[0].unitPrice.value, status: mapped.lines[0].unitPrice.status }).toEqual({
      value: '500000',
      status: 'NEEDS_CHECK',
    });
  });
});
