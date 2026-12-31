import { buildInvoicePrefill } from './invoice-prefill.policy';

const ok = (value: string | null) => ({ status: 'OK' as const, value, reason: null });
const absent = { status: 'ABSENT' as const, value: null, reason: null };

describe('buildInvoicePrefill mixed-price subscription (SPEC M1)', () => {
  it('VD-M1k fills total plan quantity excluding refund lines and leaves unitPriceOriginal blank without marking it missing', () => {
    const out = buildInvoicePrefill({
      result: {
        schemaVersion: '1',
        fields: {
          vendorInvoiceNumber: ok('HD-M1K'),
          issuedOn: ok('2026-12-01'),
          currency: ok('VND'),
          subtotal: ok('6300000'),
          taxTotal: absent,
          total: ok('6300000'),
          sellerName: absent,
          netAmount: absent,
          taxAmount: absent,
          grossAmount: absent,
        },
        lines: [
          {
            description: ok('Standard'),
            quantity: ok('5'),
            unitPrice: ok('500000'),
            amount: ok('2500000'),
            period: ok('2026-12'),
            subscriptionLineId: 'line-std',
          },
          {
            description: ok('Premium'),
            quantity: ok('5'),
            unitPrice: ok('800000'),
            amount: ok('4000000'),
            period: ok('2026-12'),
            subscriptionLineId: 'line-prm',
          },
          {
            description: ok('Unused time credit'),
            quantity: ok('1'),
            unitPrice: ok('-200000'),
            amount: ok('-200000'),
            period: ok('2026-12'),
          },
        ],
        taxLines: [],
        checks: [],
      } as never,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
    });
    expect(out.body.quantity).toBe(10);
    expect(out.body.unitPriceOriginal).toBeUndefined();
    expect(out.missing).not.toContain('unitPriceOriginal');
    expect(out.cells.unitPriceOriginal.reasons).toContain('MIXED_LINES');
    expect(out.cells.unitPriceOriginal.review).toBe('CHECK');
  });

  it('adds CREDIT_NOTE reason to unitPriceOriginal on creditPaper even when left blank for mixed prices, keeping missing unchanged', () => {
    const out = buildInvoicePrefill({
      result: {
        schemaVersion: '1',
        fields: {
          vendorInvoiceNumber: ok('CN-MIX'),
          issuedOn: ok('2026-12-01'),
          currency: ok('VND'),
          subtotal: ok('6300000'),
          taxTotal: absent,
          total: ok('6300000'),
          sellerName: absent,
          netAmount: absent,
          taxAmount: absent,
          grossAmount: absent,
        },
        lines: [
          {
            description: ok('Standard'),
            quantity: ok('5'),
            unitPrice: ok('500000'),
            amount: ok('2500000'),
            period: ok('2026-12'),
            subscriptionLineId: 'line-std',
          },
          {
            description: ok('Premium'),
            quantity: ok('5'),
            unitPrice: ok('800000'),
            amount: ok('4000000'),
            period: ok('2026-12'),
            subscriptionLineId: 'line-prm',
          },
        ],
        taxLines: [],
        checks: [],
      } as never,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
      creditPaper: true,
    });
    expect(out.body.unitPriceOriginal).toBeUndefined();
    expect(out.missing).not.toContain('unitPriceOriginal');
    expect(out.cells.unitPriceOriginal.reasons).toContain('CREDIT_NOTE');
    expect(out.cells.unitPriceOriginal.reasons).toContain('MIXED_LINES');
    expect(out.cells.unitPriceOriginal.review).toBe('CHECK');
  });

  it('adds CREDIT_NOTE reason to unitPriceOriginal on creditPaper when unit price is not filled, keeping missing unchanged', () => {
    const out = buildInvoicePrefill({
      result: {
        schemaVersion: '1',
        fields: {
          vendorInvoiceNumber: ok('CN-EMPTY'),
          issuedOn: ok('2026-12-01'),
          currency: ok('VND'),
          subtotal: ok('1000000'),
          taxTotal: absent,
          total: ok('1000000'),
          sellerName: absent,
          netAmount: absent,
          taxAmount: absent,
          grossAmount: absent,
        },
        lines: [],
        taxLines: [],
        checks: [],
      } as never,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
      creditPaper: true,
    });
    expect(out.body.unitPriceOriginal).toBeUndefined();
    expect(out.missing).toContain('unitPriceOriginal');
    expect(out.cells.unitPriceOriginal.reasons).toContain('CREDIT_NOTE');
    expect(out.cells.unitPriceOriginal.review).toBe('CHECK');
  });
});
