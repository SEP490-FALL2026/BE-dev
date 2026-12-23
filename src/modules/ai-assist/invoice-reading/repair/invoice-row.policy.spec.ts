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
