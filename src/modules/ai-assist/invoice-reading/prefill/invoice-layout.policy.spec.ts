import { loadInvoiceSamples } from '../../../../../test/fixtures/invoice-samples';
import { mapInvoice } from '../invoice-span.policy';
import { isPartialPeriodText } from '../repair/invoice-repair.policy';
import { classifyLine, layoutOf } from './invoice-layout.policy';
import { buildInvoicePrefill } from './invoice-prefill.policy';

const f = (value: string | null) => ({
  status: value === null ? ('NOT_FOUND' as const) : ('VERIFIED' as const),
  value,
});
const mkLine = (
  description: string,
  opts: {
    qty?: string | null;
    unit?: string | null;
    amount?: string | null;
    period?: string | null;
    subLineId?: string;
  } = {},
) => ({
  description: f(description),
  quantity: f(opts.qty === undefined ? '1' : opts.qty),
  unitPrice: f(opts.unit === undefined ? '100' : opts.unit),
  amount: f(opts.amount === undefined ? '100' : opts.amount),
  period: f(opts.period ?? null),
  ...(opts.subLineId ? { subscriptionLineId: opts.subLineId } : {}),
});

describe('invoice-layout.policy (B4)', () => {
  const baseCtx = {
    subtotal: '1000',
    taxTotal: '100',
    total: '1100',
    taxLineAmounts: ['100'],
    primaryPeriod: '2026-12',
    cycleMonths: 1,
  };

  it('R2-C1: preserves Vietnamese diacritics and whole-word matching', () => {
    expect(classifyLine(mkLine('Phí thuê bao Microsoft 365'), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('Khoản phí dịch vụ'), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('Microsoft 365 (từ ngày 01/12 đến ngày 31/12)'), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('Monthly plan (30 days)'), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('GBP plan'), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('Storage 5 GB'), baseCtx)).toBe('USAGE');
    expect(classifyLine(mkLine('Hoàn tiền seat'), baseCtx)).toBe('CREDIT');

    // TAX requires arithmetic match AND null quantity/unitPrice; non-matching line stays PLAN (R2-M1)
    expect(classifyLine(mkLine('Thuế GTGT 10%', { qty: null, unit: null, amount: '100' }), baseCtx)).toBe('TAX');
    expect(classifyLine(mkLine('Tax', { qty: null, unit: null, amount: '55' }), baseCtx)).toBe('PLAN');

    // M-9 / R2-M1: DISCOUNT beats amount < 0, partialPeriod -> PRORATION; invalid-qty/amount lines stay PLAN
    expect(classifyLine(mkLine('Discount -10%', { qty: null, unit: null, amount: '-12.00' }), baseCtx)).toBe(
      'DISCOUNT',
    );
    expect(isPartialPeriodText('May 15 - May 31')).toBe(true);
    expect(isPartialPeriodText('2026-12-15 - 2026-12-31')).toBe(true);
    expect(isPartialPeriodText('01/12/2026 - 31/12/2026')).toBe(false);
    expect(classifyLine({ ...mkLine('Seat fee'), partialPeriod: true }, baseCtx)).toBe('PRORATION');
    expect(classifyLine(mkLine('Zero qty line', { qty: '0', amount: '100' }), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('Zero amount line', { qty: '1', amount: '0' }), baseCtx)).toBe('PLAN');
  });

  it('R2-M1: keeps invalid-arithmetic lines as PLAN without USAGE_LINES and leaves quantity/unitPrice empty', () => {
    // Receipt with only total ("Canva Teams 300.000₫", quantity NOT_FOUND)
    const receiptOnlyTotal = [mkLine('Canva Teams 300.000₫', { qty: null, unit: null, amount: '300000' })];
    const receiptLayout = layoutOf(
      receiptOnlyTotal,
      { kind: 'SUBSCRIPTION' },
      { ...baseCtx, currency: 'VND', hasTax: false },
    );
    expect(receiptLayout.classified.map((c) => c.kind)).toEqual(['PLAN']);
    expect(receiptLayout.layout).toEqual(['D1']);
    expect(receiptLayout.reasons).not.toContain('USAGE_LINES');
    expect(receiptLayout.quantity).toBeUndefined();
    expect(receiptLayout.unitPrice).toBeUndefined();

    // Subscription D2 with one valid PLAN and one invalid PLAN -> MIXED_LINES, empty quantity/unitPrice
    const subMixed = layoutOf(
      [
        mkLine('Canva Teams', { qty: '5', unit: '300000', amount: '1500000', subLineId: 'line-1' }),
        mkLine('Zero qty line', { qty: '0', unit: '300000', amount: '300000', subLineId: 'line-2' }),
      ],
      { kind: 'SUBSCRIPTION' },
      { ...baseCtx, currency: 'VND', hasTax: false },
    );
    expect(subMixed.layout).toContain('D2');
    expect(subMixed.reasons).toContain('MIXED_LINES');
    expect(subMixed.reasons).not.toContain('USAGE_LINES');
    expect(subMixed.quantity).toBeUndefined();
    expect(subMixed.unitPrice).toBeUndefined();
  });

  it('R2-I5: classifies previous-period rebill as ADJUSTMENT, handles REQUEST D2 ambiguity, and scopes SEAT_PURCHASE_LIKELY to SUBSCRIPTION', () => {
    expect(classifyLine(mkLine('Previous charges rebill', { period: '2026-11' }), baseCtx)).toBe('ADJUSTMENT');

    const twoPlans = [
      mkLine('Pro Seat A', { qty: '5', unit: '10', amount: '50' }),
      mkLine('Pro Seat B', { qty: '2', unit: '10', amount: '20' }),
    ];
    const reqMixed = layoutOf(
      twoPlans,
      { kind: 'REQUEST', targetPlanName: 'Pro Seat' },
      { ...baseCtx, currency: 'USD', hasTax: false },
    );
    expect(reqMixed.quantity).toBeUndefined();
    expect(reqMixed.reasons).toContain('MIXED_LINES');

    const prorationOnly = [mkLine('Prorated seat', { qty: '2', unit: '10', amount: '15' })];
    const subLayout = layoutOf(prorationOnly, { kind: 'SUBSCRIPTION' }, { ...baseCtx, currency: 'USD', hasTax: false });
    expect(subLayout.warnings).toContain('SEAT_PURCHASE_LIKELY');
    const reqLayout = layoutOf(prorationOnly, { kind: 'REQUEST' }, { ...baseCtx, currency: 'USD', hasTax: false });
    expect(reqLayout.warnings).not.toContain('SEAT_PURCHASE_LIKELY');
  });

  it.each(['AMBIGUOUS', 'OCR', null] as const)(
    'M-3 target D2 excludes only ambiguous descriptions, preserving %s evidence',
    (reason) => {
      const visio = mkLine('Visio Plan', { qty: '2', unit: '400', amount: '800' });
      const description = reason ? { status: 'NEEDS_CHECK' as const, value: 'Visio Plan', reason } : visio.description;
      for (const kind of ['REQUEST', 'LICENSE_LOT'] as const) {
        const result = layoutOf(
          [{ ...visio, description }, mkLine('Other Plan')],
          { kind, targetPlanName: 'Visio Plan 1' },
          { ...baseCtx, currency: 'USD', hasTax: false },
        );
        expect(result.layout).toContain('D2');
        if (reason === 'AMBIGUOUS') {
          expect(result.quantity).toBeUndefined();
          expect(result.unitPrice).toBeUndefined();
          expect(result.reasons).toContain('MIXED_LINES');
        } else {
          expect(result.quantity).toBe(2);
          expect(result.unitPrice).toEqual({ amount: '400', currency: 'USD', derived: false, needsCheck: false });
          expect(result.reasons).not.toContain('MIXED_LINES');
        }
      }
    },
  );

  it('handles D0 (no lines) and all 17 canonical EV-01..EV-17 fixtures', () => {
    const d0 = layoutOf([], { kind: 'SUBSCRIPTION' }, { ...baseCtx, currency: 'VND', hasTax: false });
    expect(d0.layout).toEqual(['D0']);

    const samples = loadInvoiceSamples();
    expect(samples).toHaveLength(17);
    expect(samples.filter((s) => s.constructed).map((s) => s.id)).toEqual(['EV-15', 'EV-16', 'EV-17']);

    for (const sample of samples) {
      const mapped = mapInvoice(sample.parsed, sample.locale, '2026-12-15', sample.textSource);
      const res = layoutOf(
        mapped.lines,
        { kind: 'SUBSCRIPTION' },
        {
          subtotal: mapped.fields.netAmount.value ?? sample.expected.subtotal,
          taxTotal: mapped.fields.taxTotal?.value ?? null,
          total: sample.expected.total,
          taxLineAmounts: (mapped.taxLines ?? []).flatMap((t) => (t.amount.value ? [t.amount.value] : [])),
          cycleMonths: 1,
          currency: mapped.fields.currency.value,
          hasTax: (mapped.taxLines?.length ?? 0) > 0 || mapped.fields.taxTotal?.value !== null,
        },
      );
      expect(res.classified.map((c) => c.kind)).toEqual(sample.expected.lineKinds);
      expect(res.layout).toEqual(sample.expected.layouts);
      expect(res.warnings).toEqual(sample.expected.warnings);
      if (sample.id === 'EV-11') {
        expect(mapped.fields.currency).toEqual({ value: 'CAD', status: 'VERIFIED' });
        expect(res.layout).toEqual(['D1', 'D8']);
        expect(res.warnings).toEqual([]);
      }
      if (sample.expected.prefillBody) {
        const prefill = buildInvoicePrefill({
          result: mapped,
          textSource: sample.textSource,
          target: { kind: 'SUBSCRIPTION', subscriptionId: '00000000-0000-4000-8000-000000000020' },
          cardFeeBp: 0,
        });
        expect(prefill.body).toMatchObject(sample.expected.prefillBody);
      }
    }
    const diacriticSamples = samples.filter((s) =>
      /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s.text),
    );
    expect(diacriticSamples.length).toBeGreaterThanOrEqual(2);
  });

  it('sets quantityNeedsCheck when a single PLAN line or summed D2 subscription line has NEEDS_CHECK quantity', () => {
    const lineA = {
      description: { status: 'VERIFIED' as const, value: 'Plan A' },
      quantity: { status: 'VERIFIED' as const, value: '2' },
      unitPrice: { status: 'VERIFIED' as const, value: '100000' },
      amount: { status: 'VERIFIED' as const, value: '200000' },
      period: { status: 'NOT_FOUND' as const, value: null },
      subscriptionLineId: '00000000-0000-4000-8000-000000000001',
    };
    const lineB = {
      description: { status: 'VERIFIED' as const, value: 'Plan B' },
      quantity: { status: 'NEEDS_CHECK' as const, value: '3', reason: 'AMBIGUOUS' as const },
      unitPrice: { status: 'VERIFIED' as const, value: '100000' },
      amount: { status: 'VERIFIED' as const, value: '300000' },
      period: { status: 'NOT_FOUND' as const, value: null },
      subscriptionLineId: '00000000-0000-4000-8000-000000000002',
    };
    const single = layoutOf([lineB], { kind: 'REQUEST' }, { ...baseCtx, currency: 'VND', hasTax: false });
    expect(single.quantity).toBe(3);
    expect(single.quantityNeedsCheck).toBe(true);
    const summed = layoutOf([lineA, lineB], { kind: 'SUBSCRIPTION' }, { ...baseCtx, currency: 'VND', hasTax: false });
    expect(summed.quantity).toBe(5);
    expect(summed.quantityNeedsCheck).toBe(true);
  });
});
