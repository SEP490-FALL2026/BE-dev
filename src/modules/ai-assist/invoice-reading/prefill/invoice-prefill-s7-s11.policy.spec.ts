import { emptyInvoice } from '../invoice-span.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';

const v = (value: string) => ({ status: 'VERIFIED' as const, value });
const miss = { status: 'NOT_FOUND' as const, value: null };

function taxReading(opts: {
  taxLines?: Array<{ label: string; rate?: string | null; amount: string }>;
  lines?: Array<{ desc: string; amount: string; qty?: string | null; unit?: string | null }>;
  subtotal?: string | null;
  taxTotal?: string | null;
  total?: string | null;
  currency?: string;
  exchangeRate?: { currency: string; rate: string; rateDate: string } | null;
}) {
  const base = emptyInvoice();
  base.fields.currency = v(opts.currency ?? 'VND');
  if (opts.subtotal !== undefined && opts.subtotal !== null) {
    base.fields.subtotal = v(opts.subtotal);
    base.fields.netAmount = v(opts.subtotal);
  }
  if (opts.taxTotal !== undefined && opts.taxTotal !== null) base.fields.taxTotal = v(opts.taxTotal);
  if (opts.total !== undefined && opts.total !== null) base.fields.total = v(opts.total);
  base.taxLines = (opts.taxLines ?? []).map((t) => ({
    label: v(t.label),
    rate: t.rate ? v(t.rate) : miss,
    amount: v(t.amount),
  }));
  base.lines = (opts.lines ?? []).map((l) => ({
    description: v(l.desc),
    quantity: l.qty ? v(l.qty) : miss,
    unitPrice: l.unit ? v(l.unit) : miss,
    amount: v(l.amount),
    period: miss,
  }));
  return buildInvoicePrefill({
    result: base,
    textSource: 'PDF_TEXT',
    target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
    exchangeRate: opts.exchangeRate,
    cardFeeBp: 0,
  });
}

describe('S7 double-counted tax deduplication (VD-S7a..l)', () => {
  it('VD-S7a deduplicates matching tax table + tax line when taxTotal and total are absent', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'VAT 10%', amount: '30000' }],
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
  });

  it('VD-S7b keeps single tax without TAX_MISMATCH when taxTotal equals table sum', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'VAT 10%', amount: '30000' }],
      taxTotal: '30000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
    expect(p.cells.nonDeductibleTax.reasons).not.toContain('TAX_MISMATCH');
  });

  it('VD-S7c sums both sources when total - subtotal equals A + B', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'PST tax', amount: '30000' }],
      subtotal: '300000',
      total: '360000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '60000' });
  });

  it('VD-S7d pairs one-to-one and keeps leftover line tax when no total or taxTotal exists', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [
        { desc: 'VAT 10%', amount: '30000' },
        { desc: 'PST tax', amount: '30000' },
      ],
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '60000' });
  });

  it('VD-S7e derives netAmount from total minus deduplicated tax when subtotal is missing', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'VAT 10%', amount: '30000' }],
      total: '330000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
    expect(p.body.netAmount).toEqual({ amount: '300000' });
  });

  it('VD-S7f picks tax table sum when split table rows equal total - subtotal and duplicate a combined line', () => {
    const p = taxReading({
      taxLines: [
        { label: 'VAT A', amount: '20000' },
        { label: 'VAT B', amount: '10000' },
      ],
      lines: [{ desc: 'VAT', amount: '30000' }],
      subtotal: '300000',
      total: '330000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
  });

  it('VD-S7g keeps single-source tax table untouched even when total equals subtotal', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      subtotal: '330000',
      total: '330000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
    expect(p.cells.nonDeductibleTax.review).toBe('CHECK');
  });

  it('VD-S7h sums both sources without TAX_MISMATCH when taxTotal equals A + B', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'PST tax', amount: '30000' }],
      taxTotal: '60000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '60000' });
    expect(p.cells.nonDeductibleTax.reasons).not.toContain('TAX_MISMATCH');
  });

  it('VD-S7i uses step 2 match (30,000) with TAX_MISMATCH instead of preferTotal when taxTotal is 33,000', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'VAT 10%', amount: '30000' }],
      taxTotal: '33000',
      subtotal: '300000',
      total: '330000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
    expect(p.cells.nonDeductibleTax.reasons).toContain('TAX_MISMATCH');
  });

  it('VD-S7k keeps preferTotal at step 3 when neither taxTotal nor total-subtotal matches', () => {
    const p = taxReading({
      taxLines: [{ label: 'GST', amount: '15000' }],
      lines: [{ desc: 'GST 5%', amount: '15000' }],
      taxTotal: '36000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '36000' });
    expect(p.cells.nonDeductibleTax.reasons).toContain('TAX_MISMATCH');
  });

  it('VD-S7l flags TAX_MISMATCH at step 1 when taxTotal matches A but total - subtotal differs', () => {
    const p = taxReading({
      taxLines: [{ label: 'VAT', amount: '30000' }],
      lines: [{ desc: 'PST tax', amount: '30000' }],
      taxTotal: '30000',
      subtotal: '300000',
      total: '360000',
    });
    expect(p.body.nonDeductibleTax).toEqual({ amount: '30000' });
    expect(p.cells.nonDeductibleTax.reasons).toContain('TAX_MISMATCH');
  });

  it('VD-S7m collapses >4 tax lines into one line equal to taxTotalOriginal for both two-source and single-source invoices', () => {
    const fiveLineTax = taxReading({
      taxLines: Array.from({ length: 3 }, () => ({ label: 'VAT 10%', amount: '10000' })),
      lines: Array.from({ length: 5 }, () => ({ desc: 'VAT 10%', amount: '10000' })),
      taxTotal: '50000',
      total: '550000',
    });
    expect(fiveLineTax.body.nonDeductibleTax).toEqual({ amount: '50000' });
    expect(fiveLineTax.cells.nonDeductibleTax.reasons).not.toContain('TAX_MISMATCH');
    expect(fiveLineTax.taxes).toHaveLength(1);

    const sixTableTax = taxReading({
      taxLines: Array.from({ length: 6 }, () => ({ label: 'VAT', amount: '10000' })),
      lines: [],
      subtotal: '600000',
      total: '660000',
    });
    expect(sixTableTax.body.nonDeductibleTax).toEqual({ amount: '60000' });
    expect(sixTableTax.taxes).toHaveLength(1);
  });

  it('collapses >4 tax lines into one line even on foreign-currency invoices missing an exchange rate', () => {
    const p = taxReading({
      currency: 'USD',
      exchangeRate: null,
      taxLines: Array.from({ length: 5 }, () => ({ label: 'VAT', amount: '10' })),
      subtotal: '500',
      total: '550',
    });
    expect(p.taxes).toEqual([expect.objectContaining({ amountOriginal: '50', amountVnd: null })]);
    expect(p.cells.exchange.reasons).toContain('EXCHANGE_RATE_MISSING');
  });
});
