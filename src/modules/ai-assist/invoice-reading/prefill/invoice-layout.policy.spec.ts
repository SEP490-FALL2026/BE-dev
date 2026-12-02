import { loadInvoiceSamples } from '../../../../../test/fixtures/invoice-samples';
import { mapInvoice } from '../invoice-span.policy';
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

    // TAX requires arithmetic match AND null quantity/unitPrice; non-matching null-qty line is not TAX and not PLAN
    expect(classifyLine(mkLine('Thuế GTGT 10%', { qty: null, unit: null, amount: '100' }), baseCtx)).toBe('TAX');
    expect(classifyLine(mkLine('Tax', { qty: null, unit: null, amount: '55' }), baseCtx)).toBe('USAGE');

    // M-9: DISCOUNT beats amount < 0, short period (<28 days) -> PRORATION, PLAN requires int qty >= 1 and amount > 0
    expect(classifyLine(mkLine('Discount -10%', { qty: null, unit: null, amount: '-12.00' }), baseCtx)).toBe(
      'DISCOUNT',
    );
    expect(classifyLine(mkLine('Seat fee', { period: 'May 15 - May 31' }), baseCtx)).toBe('PRORATION');
    expect(classifyLine(mkLine('Seat fee', { period: '2026-12-15 - 2026-12-31' }), baseCtx)).toBe('PRORATION');
    expect(classifyLine(mkLine('Seat fee', { period: '01/12/2026 - 31/12/2026' }), baseCtx)).toBe('PLAN');
    expect(classifyLine(mkLine('Zero qty line', { qty: '0', amount: '100' }), baseCtx)).toBe('USAGE');
    expect(classifyLine(mkLine('Zero amount line', { qty: '1', amount: '0' }), baseCtx)).toBe('USAGE');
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
});
