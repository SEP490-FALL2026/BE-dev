import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { withHistory } from '../fixture/shared-demo-v5/history';
import { demoSteps } from '../seed-steps';
import { historyInvoiceMonths, pastBaseOf } from './history.steps';
import { historicalInvoiceSpecs, subscriptionExchangeFor } from './seat-history.policy';

describe('history.steps pure helpers and step wiring (Task 9)', () => {
  const H = withHistory(F);

  it('pastBaseOf applies ENG Y-1 exception (div 1.05 up to 100k) and 1.15 up to 1M otherwise', () => {
    expect(pastBaseOf('ENG', 1, 25_003_355)).toBe(23_900_000);
    expect(pastBaseOf('ENG', 2, 13_368_047)).toBe(16_000_000);
    expect(pastBaseOf('FIN', 1, 23_195_000)).toBe(27_000_000);
  });

  it('historyInvoiceMonths yields 117 periods on 2027-01-08 and excludes GitHub/Jira 2026-10 and 2026-11', () => {
    const ctx = { fixture: H, today: '2027-01-08' };
    const total = H.subscriptions.reduce((sum, sub) => sum + historyInvoiceMonths(ctx, sub.key).length, 0);
    expect(total).toBe(117);

    const github = historyInvoiceMonths(ctx, 'github');
    expect(github).not.toContain('2026-10');
    expect(github).not.toContain('2026-11');
    expect(github[0]).toBe('2025-03');

    const jira = historyInvoiceMonths(ctx, 'jira');
    expect(jira).not.toContain('2026-10');
    expect(jira).not.toContain('2026-11');
    expect(jira[0]).toBe('2025-03');

    expect(historyInvoiceMonths(ctx, 'claude')).toEqual([]);
    expect(historyInvoiceMonths(ctx, 'canva-annual')).toEqual([]);
    expect(historyInvoiceMonths({ fixture: F, today: '2027-01-08' }, 'm365')).toEqual([]);
  });

  it('demoSteps includes history steps only when the fixture has history, in exact dependency order', () => {
    const plain = demoSteps(F);
    expect(plain.some((s) => s.key.startsWith('history.'))).toBe(false);
    expect(plain.find((s) => s.key === 'catalog.baseline-seats')?.needs).not.toContain('history.seats');
    expect(plain.find((s) => s.key === 'demo.invoice-period-tasks')?.needs).not.toContain('history.invoices');

    const withH = demoSteps(H);
    const idx = (key: string) => withH.findIndex((s) => s.key === key);
    expect(idx('history.seats')).toBeGreaterThan(idx('catalog.subscriptions'));
    expect(idx('history.seats')).toBeLessThan(idx('catalog.baseline-seats'));
    expect(idx('history.budgets')).toBe(idx('budget.year') + 1);
    expect(idx('history.invoices')).toBeGreaterThan(idx('demo.purchase-invoices'));
    expect(idx('history.invoices')).toBeLessThan(idx('demo.invoice-period-tasks'));
    expect(withH.find((s) => s.key === 'catalog.baseline-seats')?.needs).toContain('history.seats');
    expect(withH.find((s) => s.key === 'demo.invoice-period-tasks')?.needs).toContain('history.invoices');
  });

  it('builds MANUAL USD exchange metadata for foreign-currency subscriptions (GitHub) and omits it for VND subscriptions', () => {
    const github = H.subscriptions.find((s) => s.key === 'github')!;
    const jira = H.subscriptions.find((s) => s.key === 'jira')!;
    expect(subscriptionExchangeFor(github, 6, '2026-10-31')).toEqual({
      currency: 'USD',
      rate: '25000',
      rateDate: '2026-10-31',
      source: 'MANUAL',
      unitPriceAmount: '4.00',
      netOriginalAmount: '24.00',
    });
    expect(subscriptionExchangeFor(jira, 5, '2026-10-31')).toBeUndefined();
    const ghHist = historicalInvoiceSpecs({ fixture: H, today: '2027-01-08' }).find((s) => s.subscription === 'github');
    expect(ghHist?.exchange).toMatchObject({ currency: 'USD', unitPriceAmount: '4.00', netOriginalAmount: '32.00' });
  });
});
