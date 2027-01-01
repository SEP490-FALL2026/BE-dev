import { emptyInvoice, mapInvoice } from '../invoice-span.policy';
import { isPartialPeriodText } from '../repair/invoice-repair.policy';
import { layoutOf } from './invoice-layout.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';

const v = (value: string) => ({ status: 'VERIFIED' as const, value });
const miss = { status: 'NOT_FOUND' as const, value: null };
const span = (text: string) => ({ text });

function taxReading(opts: {
  taxLines?: Array<{ label: string; rate?: string | null; amount: string }>;
  lines?: Array<{ desc: string; amount: string; qty?: string | null; unit?: string | null }>;
  subtotal?: string | null;
  taxTotal?: string | null;
  total?: string | null;
}) {
  const base = emptyInvoice();
  base.fields.currency = v('VND');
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
});

describe('S11 mid-period seat purchase lines (VD-S11a..h)', () => {
  const mkParsed = (
    sourceText: string,
    lines: Array<{ desc: string; qty: string; unit: string; amt: string; period: string }>,
  ) =>
    mapInvoice(
      {
        sourceText,
        textTruncated: false,
        pageCount: 1,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('VND'),
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: lines.map((l) => ({
          description: span(l.desc),
          quantity: span(l.qty),
          unitPrice: span(l.unit),
          amount: span(l.amt),
          period: span(l.period),
        })),
      },
      'vi',
      '2026-12-31',
    );

  it('VD-S11a classifies mid-period line as PRORATION and prefills qty/unitPrice from the PLAN line', () => {
    const mapped = mkParsed(
      'VND\nFigma Pro 3 100.000 300.000 12/2026\nFigma Pro seats 2 50.000 100.000 15/12/2026 – 31/12/2026',
      [
        { desc: 'Figma Pro', qty: '3', unit: '100.000', amt: '300.000', period: '12/2026' },
        { desc: 'Figma Pro seats', qty: '2', unit: '50.000', amt: '100.000', period: '15/12/2026 – 31/12/2026' },
      ],
    );
    expect(mapped.lines[1].partialPeriod).toBe(true);
    const p = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000001' },
      cardFeeBp: 0,
    });
    expect(p.lines.map((l) => l.kind)).toEqual(['PLAN', 'PRORATION']);
    expect(p.body.quantity).toBe(3);
    expect(p.body.unitPriceOriginal).toEqual({ amount: '100000', currency: 'VND' });
    expect(p.cells.quantity.reasons).toContain('PRORATION');
  });

  it('VD-S11b detects partial periods across DMY, Mon, MDY, and year-crossing formats', () => {
    for (const text of [
      '15/12 – 31/12',
      'Dec 15 – Dec 31, 2026',
      '12/15/2026 – 12/31/2026',
      '20/12 – 05/01',
      '20/12 – 05/01/2027',
    ]) {
      expect(isPartialPeriodText(text)).toBe(true);
    }
  });

  it('VD-S11c ignores full-month, >=28-day, month-only, and ambiguous date ranges', () => {
    for (const text of [
      '01/12/2026 – 31/12/2026',
      '15/12/2026 – 14/01/2027',
      '12/2026',
      '05/12/2026 – 10/12/2026',
      '01/02/2027 – 28/02/2027',
    ]) {
      expect(isPartialPeriodText(text)).toBe(false);
    }
  });

  it('VD-S11d does not set partialPeriod when AI period text is not verbatim in sourceText', () => {
    const mapped = mkParsed('VND\nFigma Pro 2 100.000 200.000', [
      { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '200.000', period: '15/12/2026 – 31/12/2026' },
    ]);
    expect(mapped.lines[0].period.reason).toBe('NOT_VERBATIM');
    expect(mapped.lines[0].partialPeriod).toBeUndefined();
  });

  it('VD-S11e keeps single partial-period line as PRORATION and prefills printed qty/unitPrice as CHECK', () => {
    const mapped = mkParsed('VND\nFigma Pro 3 100.000 150.000 15/12/2026 – 31/12/2026', [
      { desc: 'Figma Pro', qty: '3', unit: '100.000', amt: '150.000', period: '15/12/2026 – 31/12/2026' },
    ]);
    const p = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
      cardFeeBp: 0,
    });
    expect(p.lines.map((l) => l.kind)).toEqual(['PRORATION']);
    expect(p.body.quantity).toBe(3);
    expect(p.body.unitPriceOriginal).toEqual({ amount: '100000', currency: 'VND' });
    expect(p.cells.quantity.review).toBe('CHECK');
    expect(p.cells.unitPriceOriginal.review).toBe('CHECK');
  });

  it('VD-S11f reclassifies multiple partial-period-only lines when no PLAN line exists so target plan matches', () => {
    const mapped = mkParsed(
      'VND\nFigma Pro 2 100.000 200.000 15/12/2026 – 31/12/2026\nCanva Pro 5 50.000 250.000 15/12/2026 – 31/12/2026',
      [
        { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '200.000', period: '15/12/2026 – 31/12/2026' },
        { desc: 'Canva Pro', qty: '5', unit: '50.000', amt: '250.000', period: '15/12/2026 – 31/12/2026' },
      ],
    );
    const p = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
      targetPlanName: 'Canva Pro',
      cardFeeBp: 0,
    });
    expect(p.lines.map((l) => l.kind)).toEqual(['PLAN', 'PLAN']);
    expect(p.body.quantity).toBe(5);
    expect(p.body.unitPriceOriginal).toEqual({ amount: '50000', currency: 'VND' });
  });

  it('VD-S11g reclassifies partial-period-only PLAN and USAGE lines preserving USAGE classification', () => {
    const mapped = mkParsed(
      'VND\nFigma Pro 2 100.000 200.000 15/12/2026 – 31/12/2026\nStorage 5 GB 1 20.000 20.000 15/12/2026 – 31/12/2026',
      [
        { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '200.000', period: '15/12/2026 – 31/12/2026' },
        { desc: 'Storage 5 GB', qty: '1', unit: '20.000', amt: '20.000', period: '15/12/2026 – 31/12/2026' },
      ],
    );
    const res = layoutOf(
      mapped.lines,
      { kind: 'SUBSCRIPTION' },
      {
        subtotal: null,
        taxTotal: null,
        total: null,
        taxLineAmounts: [],
        cycleMonths: 1,
        currency: 'VND',
        hasTax: false,
      },
    );
    expect(res.classified.map((c) => c.kind)).toEqual(['PLAN', 'USAGE']);
    expect(res.quantity).toBe(2);
    expect(res.unitPrice).toMatchObject({ amount: '100000', currency: 'VND' });
  });

  it('VD-S11h keeps keyword PRORATION line as PRORATION and reclassifies the partial-period-only line to PLAN', () => {
    const mapped = mkParsed(
      'VND\nProrated charge Canva 5 50.000 250.000 15/12/2026 – 31/12/2026\nFigma Pro 2 100.000 200.000 15/12/2026 – 31/12/2026',
      [
        { desc: 'Prorated charge Canva', qty: '5', unit: '50.000', amt: '250.000', period: '15/12/2026 – 31/12/2026' },
        { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '200.000', period: '15/12/2026 – 31/12/2026' },
      ],
    );
    const p = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
      targetPlanName: 'Figma Pro',
      cardFeeBp: 0,
    });
    expect(p.lines.map((l) => l.kind)).toEqual(['PRORATION', 'PLAN']);
    expect(p.body.quantity).toBe(2);
    expect(p.body.unitPriceOriginal).toEqual({ amount: '100000', currency: 'VND' });
  });

  it('VD-S11i uses shared PRORATION month (READ, CHECK) over earliestDuePeriod and ignores 2-digit year ranges', () => {
    expect(isPartialPeriodText('1/1/27 – 1/31/27')).toBe(false);
    expect(isPartialPeriodText('03/01/26 – 02/02/26')).toBe(false);

    const mapped = mkParsed('VND\nFigma Pro 2 100.000 100.000 01/01/2027 – 15/01/2027', [
      { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '100.000', period: '01/01/2027 – 15/01/2027' },
    ]);
    const p = buildInvoicePrefill({
      result: mapped,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
      earliestDuePeriod: '2026-12',
      cardFeeBp: 0,
    });
    expect(p.lines.map((l) => l.kind)).toEqual(['PRORATION']);
    expect(p.body.servicePeriodMonth).toBe('2027-01');
    expect(p.cells.servicePeriodMonth).toMatchObject({ origin: 'READ', review: 'CHECK' });
  });
});
