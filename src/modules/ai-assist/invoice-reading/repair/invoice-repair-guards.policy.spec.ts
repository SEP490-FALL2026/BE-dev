import { mapInvoice } from '../invoice-span.policy';

describe('invoice G-4..G-6 guards (SPEC-ARA-V5 §3.5)', () => {
  const baseLines = [
    {
      description: { text: 'Team reporting seat' },
      quantity: { text: '3' },
      unitPrice: { text: '20.00' },
      amount: { text: '60.00' },
      period: null,
    },
  ];
  const emptyHeader = {
    vendorInvoiceNumber: null,
    issuedOn: null,
    sellerName: null,
    currency: null,
    subtotal: null,
    taxTotal: null,
    total: null,
  };

  it('G-4 strips glued unit when currency symbol follows description', () => {
    const mapped = mapInvoice(
      {
        sourceText: 'Description Unit Amount Unit price Qty\nTeam reporting seat $60.00 $20.00 3',
        pageCount: 1,
        textTruncated: false,
        header: emptyHeader,
        lines: baseLines,
      },
      'en',
      '2026-12-15',
    );
    expect(mapped.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Team reporting',
      reason: 'AMBIGUOUS',
    });
  });

  it('G-5 strips glued unit in pipe-delimited description-unit table', () => {
    const mapped = mapInvoice(
      {
        sourceText: 'Description | Unit | Amount | Unit price | Qty\nTeam reporting seat | 60.00 | 20.00 | 3',
        pageCount: 1,
        textTruncated: false,
        header: emptyHeader,
        lines: baseLines,
      },
      'en',
      '2026-12-15',
    );
    expect(mapped.lines[0].description).toEqual({
      status: 'NEEDS_CHECK',
      value: 'Team reporting',
      reason: 'AMBIGUOUS',
    });
  });

  it('G-6 turns off desc-unit table mode when a non-unit table header appears', () => {
    const mapped = mapInvoice(
      {
        sourceText: [
          'Description Unit Amount Unit price Qty',
          'Cloud backup seat 60.00 20.00 3',
          'Amount Description Qty Unit price',
          '60.00 Team reporting seat 3 20.00',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: emptyHeader,
        lines: baseLines,
      },
      'en',
      '2026-12-15',
    );
    expect(mapped.lines[0].description).toEqual({ status: 'VERIFIED', value: 'Team reporting seat' });
  });
});
