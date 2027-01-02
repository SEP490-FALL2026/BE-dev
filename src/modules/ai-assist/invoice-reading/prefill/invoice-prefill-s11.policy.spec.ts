import { emptyInvoice, invoiceFieldsSchema, mapInvoice } from '../invoice-span.policy';
import { isPartialPeriodText, partialPeriodInfoOf } from '../repair/invoice-repair.policy';
import { layoutOf } from './invoice-layout.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';

const v = (value: string) => ({ status: 'VERIFIED' as const, value });
const miss = { status: 'NOT_FOUND' as const, value: null };
const span = (text: string) => ({ text });

describe('S11 mid-period seat purchase lines (VD-S11a..p)', () => {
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

  it('VD-S11k fills READ/CHECK month for same-month partial ranges not starting on day 1 while keeping period.value intact', () => {
    for (const period of [
      '15/12/2026 – 31/12/2026',
      '12/15/2026 – 12/31/2026',
      'Dec 15 – Dec 31, 2026',
      '2026-12-15 - 2026-12-31',
    ]) {
      const mapped = mkParsed(`VND\nFigma Pro 2 100.000 100.000 ${period}`, [
        { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '100.000', period },
      ]);
      expect(mapped.lines[0].period.value).toBeNull();
      expect(mapped.lines[0].partialPeriod).toBe(true);
      const p = buildInvoicePrefill({
        result: mapped,
        textSource: 'PDF_TEXT',
        target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
        earliestDuePeriod: '2026-11',
        cardFeeBp: 0,
      });
      expect(p.body.servicePeriodMonth).toBe('2026-12');
      expect(p.cells.servicePeriodMonth).toMatchObject({ origin: 'READ', review: 'CHECK' });
    }
    const legacy = emptyInvoice();
    legacy.lines = [
      {
        description: v('Seat'),
        quantity: v('1'),
        unitPrice: v('10'),
        amount: v('10'),
        period: miss,
        partialPeriod: true,
      },
    ];
    expect(invoiceFieldsSchema.parse(legacy).lines[0].partialPeriodMonth).toBeUndefined();
  });

  it('VD-S11m falls back to FROM_DUE_PERIOD for cross-month, yearless, ambiguous-month, or multi-month proration lines', () => {
    const reqTarget = { kind: 'REQUEST' as const, requestId: '00000000-0000-4000-8000-000000000001' };
    for (const period of ['20/12/2026 – 05/01/2027', '15/12 – 31/12', '05/06/2026 – 05/06/2026']) {
      const mapped = mkParsed(`VND\nFigma Pro 2 100.000 100.000 ${period}`, [
        { desc: 'Figma Pro', qty: '2', unit: '100.000', amt: '100.000', period },
      ]);
      const p = buildInvoicePrefill({
        result: mapped,
        textSource: 'PDF_TEXT',
        target: reqTarget,
        earliestDuePeriod: '2026-11',
        cardFeeBp: 0,
      });
      expect(p.body.servicePeriodMonth).toBe('2026-11');
      expect(p.cells.servicePeriodMonth).toMatchObject({
        origin: 'DERIVED',
        review: 'CHECK',
        reasons: ['FROM_DUE_PERIOD'],
      });
    }
    const twoMonths = mkParsed(
      'VND\nProrated Figma 2 100.000 100.000 15/12/2026 – 31/12/2026\nProrated Canva 2 100.000 100.000 01/01/2027 – 15/01/2027',
      [
        { desc: 'Prorated Figma', qty: '2', unit: '100.000', amt: '100.000', period: '15/12/2026 – 31/12/2026' },
        { desc: 'Prorated Canva', qty: '2', unit: '100.000', amt: '100.000', period: '01/01/2027 – 15/01/2027' },
      ],
    );
    const pTwo = buildInvoicePrefill({
      result: twoMonths,
      textSource: 'PDF_TEXT',
      target: reqTarget,
      earliestDuePeriod: '2026-11',
      cardFeeBp: 0,
    });
    expect(pTwo.body.servicePeriodMonth).toBe('2026-11');
    expect(pTwo.cells.servicePeriodMonth).toMatchObject({
      origin: 'DERIVED',
      review: 'CHECK',
      reasons: ['FROM_DUE_PERIOD'],
    });
  });

  it('does not borrow PRORATION month when a PLAN line exists without a period, and enforces dot/ISO/month-name anchors', () => {
    const withPlan = mkParsed(
      'VND\nFigma Pro 3 100.000 300.000\nProrated seats 1 50.000 50.000 01/01/2027 – 15/01/2027',
      [
        { desc: 'Figma Pro', qty: '3', unit: '100.000', amt: '300.000', period: '' },
        { desc: 'Prorated seats', qty: '1', unit: '50.000', amt: '50.000', period: '01/01/2027 – 15/01/2027' },
      ],
    );
    const p = buildInvoicePrefill({
      result: withPlan,
      textSource: 'PDF_TEXT',
      target: { kind: 'REQUEST', requestId: '00000000-0000-4000-8000-000000000001' },
      earliestDuePeriod: '2026-12',
      cardFeeBp: 0,
    });
    expect(p.lines.map((l) => l.kind)).toEqual(['PLAN', 'PRORATION']);
    expect(p.body.servicePeriodMonth).toBe('2026-12');
    expect(p.cells.servicePeriodMonth.reasons).toContain('FROM_DUE_PERIOD');

    expect(isPartialPeriodText('15.12.2026 – 31.12.2026')).toBe(true);
    expect(isPartialPeriodText('115.12.2026 – 31.12.2026')).toBe(false);
    expect(isPartialPeriodText('15.12.2026 – 31.12.20261')).toBe(false);
    expect(isPartialPeriodText('2026-12-15 – 2026-12-31')).toBe(true);
    expect(isPartialPeriodText('12026-12-15 – 2026-12-31')).toBe(false);
    expect(isPartialPeriodText('2026-12-15 – 2026-12-311')).toBe(false);
    expect(isPartialPeriodText('Dec 15 – Dec 31, 26')).toBe(false);
    expect(isPartialPeriodText('Dec 15 – Dec 31, 20261')).toBe(false);
    expect(isPartialPeriodText('Nov 1 – Nov 2 100.000')).toBe(true);
  });

  it('VD-S11n detects partial month-name ranges followed by amounts/counts and rejects 2-digit years', () => {
    expect(partialPeriodInfoOf('Dec 15 – Dec 31, 2026 50.000')).toEqual({ month: '2026-12' });
    expect(partialPeriodInfoOf('Dec 15 – Dec 31, 2026 12 50.000')).toEqual({ month: '2026-12' });
    expect(partialPeriodInfoOf('Dec 15 – Dec 31 50.000')).toEqual({ month: null });
    expect(partialPeriodInfoOf('Dec 15 – Dec 31, 26')).toBeNull();
    expect(partialPeriodInfoOf('Dec 15 – Dec 31 26')).toBeNull();
  });

  it('VD-S11p does not read a 4-digit decimal amount as a year while keeping comma-separated year', () => {
    expect(partialPeriodInfoOf('Dec 15 – Dec 31 1200.00')).toEqual({ month: null });
    expect(partialPeriodInfoOf('Dec 15 – Dec 31 1200,00')).toEqual({ month: null });
    expect(partialPeriodInfoOf('Dec 15 – Dec 31, 2026, 5 seats')).toEqual({ month: '2026-12' });
  });

  it('VD-S11q limits month-name year to 2000-2099 and rejects apostrophe 2-digit year', () => {
    expect(partialPeriodInfoOf('Jan 5 – Jan 20 1500 VND')).toEqual({ month: null });
    expect(partialPeriodInfoOf("Dec 15 – Dec 31 '26")).toBeNull();
    expect(partialPeriodInfoOf('Dec 15 – Dec 31 ‘26')).toBeNull();
    expect(partialPeriodInfoOf('Dec 15 – Dec 31 ’26')).toBeNull();
  });

  it('VD-S11r rejects non-20xx 4-digit year on the start date of a month-name range', () => {
    expect(partialPeriodInfoOf('Jan 5, 1500 – Jan 20')).toBeNull();
    expect(isPartialPeriodText('Jan 5, 1500 – Jan 20')).toBe(false);
  });
});
