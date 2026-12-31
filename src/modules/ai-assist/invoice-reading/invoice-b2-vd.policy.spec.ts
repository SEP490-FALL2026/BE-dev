import { mapInvoice } from './invoice-span.policy';
import { buildInvoicePrefill } from './prefill/invoice-prefill.policy';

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

describe('invoice B2 VD-5..VD-7 (SPEC 0.4 §4.2, §4.3)', () => {
  it('VD-5 rejects positive total when source has negative sign and blocks prefill money/tax', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nTổng thanh toán: -100.000 đ',
        header: { ...parsed.header, currency: span('VND'), subtotal: null, taxTotal: null, total: span('100.000') },
        lines: [],
      },
      'vi',
      today,
    );
    expect(reading.fields.total).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(reading.signConflict).toBe(true);
    const prefill = buildInvoicePrefill({
      result: reading,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: 'req-1' },
      cardFeeBp: 0,
      signConflict: reading.signConflict === true,
    });
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.body.deductibleTax).toBeUndefined();
    expect(prefill.body.nonDeductibleTax).toBeUndefined();
    expect(prefill.cells.netAmount.review).toBe('CHECK');
    expect(prefill.cells.nonDeductibleTax.review).toBe('CHECK');
  });

  it('VD-5b sets signConflict when any occurrence of line amount is negative', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nGiảm giá: -100.000\nThành tiền: 100.000',
        header: { ...parsed.header, currency: span('VND'), subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            ...parsed.lines[0],
            description: span('Thành tiền'),
            quantity: null,
            unitPrice: null,
            amount: span('100.000'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(reading.signConflict).toBe(true);
  });

  it('VD-5d blocks derived netAmount (total - tax) and tax in prefill on subtotal signConflict', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nCộng tiền hàng: -100.000 đ\nThuế GTGT 10%: 10.000 đ\nTổng thanh toán: 110.000 đ',
        header: {
          ...parsed.header,
          currency: span('VND'),
          subtotal: span('100.000'),
          taxTotal: span('10.000'),
          total: span('110.000'),
          taxLines: [{ label: span('Thuế GTGT 10%'), rate: span('10'), amount: span('10.000') }],
        },
        lines: [],
      },
      'vi',
      today,
    );
    expect(reading.fields.subtotal).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(reading.signConflict).toBe(true);
    const prefill = buildInvoicePrefill({
      result: reading,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: 'req-1' },
      cardFeeBp: 0,
      signConflict: reading.signConflict === true,
    });
    expect(prefill.body.netAmount).toBeUndefined();
    expect(prefill.body.deductibleTax).toBeUndefined();
    expect(prefill.body.nonDeductibleTax).toBeUndefined();
    expect(prefill.taxes).toEqual([]);
  });

  it('VD-5c does not treat date hyphens as negative signs', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nNgày 01-12-2026\nTổng: 100.000',
        header: { ...parsed.header, currency: span('VND'), subtotal: null, taxTotal: null, total: span('100.000') },
        lines: [],
      },
      'vi',
      today,
    );
    expect(reading.fields.total).toEqual({ status: 'VERIFIED', value: '100000' });
    expect(reading.signConflict).toBeUndefined();
  });

  it('VD-5f rejects line amount and sets signConflict when source has parenthesized negative', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nGiảm trừ: (100.000)\nThành tiền: 100.000',
        header: { ...parsed.header, currency: span('VND'), subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            ...parsed.lines[0],
            description: span('Thành tiền'),
            quantity: null,
            unitPrice: null,
            amount: span('100.000'),
            period: null,
          },
        ],
      },
      'vi',
      today,
    );
    expect(reading.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: null, reason: 'AMBIGUOUS' });
    expect(reading.signConflict).toBe(true);
  });

  it('VD-6 keeps all three real tax lines when none has a total-tax label', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nThuế GTGT 10% 50.000\nThuế TTĐB 30.000\nPhí BVMT 20.000',
        header: {
          ...parsed.header,
          currency: span('VND'),
          taxTotal: null,
          taxLines: [
            { label: span('Thuế GTGT 10%'), rate: span('10'), amount: span('50.000') },
            { label: span('Thuế TTĐB'), rate: null, amount: span('30.000') },
            { label: span('Phí BVMT'), rate: null, amount: span('20.000') },
          ],
        },
        lines: [],
      },
      'vi',
      today,
    );
    expect(reading.taxLines?.map((line) => line.amount.value)).toEqual(['50000', '30000', '20000']);
  });

  it('VD-7 removes aggregate tax row labeled Tổng tiền thuế and keeps detail rows', () => {
    const reading = mapInvoice(
      {
        ...parsed,
        sourceText: 'VND\nThuế GTGT 10% 20.000\nThuế TTĐB 30.000\nTổng tiền thuế 50.000',
        header: {
          ...parsed.header,
          currency: span('VND'),
          taxTotal: span('50.000'),
          taxLines: [
            { label: span('Thuế GTGT 10%'), rate: span('10'), amount: span('20.000') },
            { label: span('Thuế TTĐB'), rate: null, amount: span('30.000') },
            { label: span('Tổng tiền thuế'), rate: null, amount: span('50.000') },
          ],
        },
        lines: [],
      },
      'vi',
      today,
    );
    expect(reading.taxLines?.map((line) => line.amount.value)).toEqual(['20000', '30000']);
  });

  it('VD-K8 suppresses TOTAL_MISMATCH only when total line states incl./including GST and equals subtotal', () => {
    const baseGst = {
      ...parsed,
      sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal incl. GST 118.10',
      header: {
        ...parsed.header,
        currency: null,
        vendorInvoiceNumber: null,
        issuedOn: null,
        subtotal: span('118.10'),
        taxTotal: span('5.62'),
        total: span('118.10'),
        taxLines: [{ label: span('GST 5%'), rate: span('5'), amount: span('5.62') }],
      },
      lines: [],
    };
    expect(mapInvoice(baseGst, 'en', today).checks).not.toContain('TOTAL_MISMATCH');
    expect(
      mapInvoice({ ...baseGst, sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal including GST 118.10' }, 'en', today)
        .checks,
    ).not.toContain('TOTAL_MISMATCH');

    const mismatch = {
      ...baseGst,
      sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal incl. GST 130.00',
      header: { ...baseGst.header, total: span('130.00') },
    };
    expect(mapInvoice(mismatch, 'en', today).checks).toContain('TOTAL_MISMATCH');

    expect(
      mapInvoice(
        { ...baseGst, sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal not including GST 118.10' },
        'en',
        today,
      ).checks,
    ).toContain('TOTAL_MISMATCH');
    expect(
      mapInvoice({ ...baseGst, sourceText: 'Subtotal 118.10\nGST 5% 5.62\nTotal not incl. GST 118.10' }, 'en', today)
        .checks,
    ).toContain('TOTAL_MISMATCH');
  });

  it('D6-K #11 handles pcs. unit column, tax rate column, and empty template safely', () => {
    const pcs = mapInvoice(
      {
        ...parsed,
        sourceText: 'Description Qty Unit Price Amount\nMouse 2 pcs. 10.00 20.00',
        header: { ...parsed.header, currency: null, subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            description: span('Mouse'),
            quantity: span('2'),
            unitPrice: span('10.00'),
            amount: span('20.00'),
            period: null,
          },
        ],
      },
      'en',
      today,
    );
    expect(pcs.lines[0].description.value).toBe('Mouse');
    expect(pcs.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '10' });
    expect(pcs.lines[0].amount).toEqual({ status: 'VERIFIED', value: '20' });

    const taxCol = mapInvoice(
      {
        ...parsed,
        sourceText: 'Description Qty Price Tax Amount\nMouse 2 10.00 8% 20.00',
        header: { ...parsed.header, currency: null, subtotal: null, taxTotal: null, total: null },
        lines: [
          {
            description: span('Mouse'),
            quantity: span('2'),
            unitPrice: span('10.00'),
            amount: span('20.00'),
            period: null,
          },
        ],
      },
      'en',
      today,
    );
    expect(taxCol.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '10' });
    expect(taxCol.lines[0].amount).toEqual({ status: 'VERIFIED', value: '20' });

    const empty = mapInvoice(
      {
        sourceText: '',
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: null,
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [],
      },
      'en',
      today,
    );
    expect(empty.fields.total).toEqual({ status: 'NOT_FOUND', value: null });
    expect(empty.fields.subtotal).toEqual({ status: 'NOT_FOUND', value: null });
    expect(empty.checks).toEqual([]);
  });
});
