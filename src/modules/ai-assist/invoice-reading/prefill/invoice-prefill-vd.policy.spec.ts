import { readFileSync } from 'node:fs';
import { mapInvoice } from '../invoice-span.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';

describe('buildInvoicePrefill VD-7b & VD-S2a', () => {
  it('VD-7b leaves netAmount empty with CREDIT_NOTE (or EXCHANGE_RATE_MISSING without rate) for VD-5a', () => {
    const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as {
      invoice: Array<{
        id: string;
        locale: 'vi' | 'en';
        textSource: 'PDF_TEXT' | 'OCR';
        businessDate: string;
        sourceText: string;
        header: Record<string, string | null>;
        lines: Array<Record<string, string | null>>;
        taxLines: Array<Record<string, string | null>>;
      }>;
    };
    const c = vd.invoice.find((item) => item.id === 'VD-5a')!;
    const span = (text: string | null) => (text === null ? null : { text });
    const mapped = mapInvoice(
      {
        sourceText: c.sourceText,
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: span(c.header.vendorInvoiceNumber),
          issuedOn: span(c.header.issuedOn),
          sellerName: null,
          currency: span(c.header.currency),
          subtotal: span(c.header.subtotal),
          taxTotal: span(c.header.taxTotal),
          total: span(c.header.total),
          taxLines: c.taxLines.map((t) => ({ label: span(t.label), rate: span(t.rate), amount: span(t.amount) })),
        },
        lines: c.lines.map((l) => ({
          description: span(l.description),
          quantity: span(l.quantity),
          unitPrice: span(l.unitPrice),
          amount: span(l.amount),
          period: span(l.period),
        })),
      },
      c.locale,
      c.businessDate,
      c.textSource,
    );
    const withRate = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '25000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(withRate.body.netAmount).toBeUndefined();
    expect(withRate.cells.netAmount.reasons).toContain('CREDIT_NOTE');

    const withoutRate = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(withoutRate.body.netAmount).toBeUndefined();
    expect(withoutRate.cells.netAmount.reasons).toContain('EXCHANGE_RATE_MISSING');
  });

  it('VD-S2a does not prefill netAmount when refund amounts are printed as ($60.00 USD)', () => {
    const span = (text: string | null) => (text === null ? null : { text });
    const mapped = mapInvoice(
      {
        sourceText: [
          'Currency: USD',
          'Seat 2 ($30.00 USD) ($60.00 USD)',
          'Subtotal ($60.00 USD)',
          'Tax ($6.00 USD)',
          'Total ($66.00 USD)',
        ].join('\n'),
        pageCount: 1,
        textTruncated: false,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('USD'),
          subtotal: span('60.00'),
          taxTotal: span('6.00'),
          total: span('66.00'),
        },
        lines: [
          {
            description: span('Seat'),
            quantity: span('2'),
            unitPrice: span('30.00'),
            amount: span('60.00'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    const out = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
      exchangeRate: { currency: 'USD', rate: '25000', rateDate: '2026-12-01' },
      cardFeeBp: 0,
      signConflict: mapped.signConflict === true,
    });
    expect(mapped.signConflict).toBe(true);
    expect(out.body.netAmount).toBeUndefined();
    expect(out.body.deductibleTax).toBeUndefined();
  });
});
