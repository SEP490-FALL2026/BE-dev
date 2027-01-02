import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { withHistory } from '../fixture/shared-demo-v5/history';
import { demoSteps } from '../seed-steps';
import { HISTORY_INVOICES_STEP, HISTORY_SEATS_STEP, historyInvoiceMonths, pastBaseOf } from './history.steps';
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

  const historyNotificationsHarness = (options: { mode: 'plan' | 'apply'; includeNonHistInList?: boolean }) => {
    const today = '2027-01-08';
    const ids = emptyIds();
    const existingInvoices: Array<{
      id: string;
      state: string;
      vendorInvoiceNumber: string;
      subscriptionId: string;
      servicePeriodMonth: string;
    }> = [];
    for (const sub of H.subscriptions) {
      ids.subscriptions.set(sub.key, `sub-${sub.key}`);
      for (const month of historyInvoiceMonths({ fixture: H, today }, sub.key)) {
        const number = `HIST-${sub.key.toUpperCase()}-${month.replace('-', '')}`;
        existingInvoices.push({
          id: `inv-${number}`,
          state: 'CONFIRMED',
          vendorInvoiceNumber: number,
          subscriptionId: `sub-${sub.key}`,
          servicePeriodMonth: month,
        });
      }
    }
    if (options.includeNonHistInList) {
      existingInvoices.push({
        id: 'inv-W8-INV-01',
        state: 'CONFIRMED',
        vendorInvoiceNumber: 'W8-INV-01',
        subscriptionId: 'sub-m365',
        servicePeriodMonth: '2026-12',
      });
    }
    const histId = existingInvoices[0].id;
    const notifications = [
      { id: 'n-hist-1', params: { purchaseInvoiceId: histId }, read: false },
      { id: 'n-demo-1', params: { purchaseInvoiceId: 'inv-W8-INV-01' }, read: false },
    ];
    const readPosts: string[] = [];
    const call = jest.fn((_actor: string, method: string, path: string) => {
      if (method === 'GET' && path.startsWith('/purchase-invoices')) {
        return Promise.resolve({ items: existingInvoices, pagination: { totalPages: 1 } });
      }
      if (method === 'GET' && path.startsWith('/notifications')) {
        return Promise.resolve({
          items: notifications.filter((n) => !n.read),
          pagination: { totalPages: 1 },
        });
      }
      if (method === 'POST' && path.endsWith('/read')) {
        readPosts.push(path);
        const found = notifications.find((n) => path.includes(n.id));
        if (found) found.read = true;
        return Promise.resolve({});
      }
      return Promise.reject(new Error(`Unexpected ${method} ${path}`));
    });
    const ctx = {
      fixture: H,
      today,
      mode: options.mode,
      ids,
      api: { call, signIn: jest.fn(() => Promise.resolve('tok')) },
      accounts: {},
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    return { ctx, notifications, readPosts };
  };

  it('VD-7H15: marks unread HIST- notifications even when all HIST- invoices are already present, and does nothing on the third run', async () => {
    const { ctx, notifications, readPosts } = historyNotificationsHarness({ mode: 'apply' });

    const second = await HISTORY_INVOICES_STEP.run(ctx);
    expect(second.status).toBe('done');
    expect(readPosts).toEqual(['/notifications/n-hist-1/read']);
    expect(notifications[0].read).toBe(true);
    expect(notifications[1].read).toBe(false);

    readPosts.length = 0;
    const third = await HISTORY_INVOICES_STEP.run(ctx);
    expect(third.status).toBe('present');
    expect(readPosts).toEqual([]);
  });

  it('does not mark any notification read on --dry-run (plan)', async () => {
    const { ctx, notifications, readPosts } = historyNotificationsHarness({ mode: 'plan' });

    const outcome = await HISTORY_INVOICES_STEP.run(ctx);
    expect(outcome.status).toBe('present');
    expect(readPosts).toEqual([]);
    expect(notifications[0].read).toBe(false);
    expect(notifications[1].read).toBe(false);
  });

  it('keeps non-HIST- invoice notifications unread even when that invoice is present in /purchase-invoices', async () => {
    const { ctx, notifications, readPosts } = historyNotificationsHarness({
      mode: 'apply',
      includeNonHistInList: true,
    });

    const outcome = await HISTORY_INVOICES_STEP.run(ctx);
    expect(outcome.status).toBe('done');
    expect(readPosts).toEqual(['/notifications/n-hist-1/read']);
    expect(notifications[0].read).toBe(true);
    expect(notifications[1].read).toBe(false);
  });

  it('returns conflict when history.seats runs against a DB seeded without history (R2 / item 8)', async () => {
    const ids = emptyIds();
    ids.subscriptions.set('m365', 'sub-m365');
    ids.plans.set('m365-business-standard', 'plan-m365');
    ids.employees.set('NV-ITA1', 'emp-ita1');
    const recordSeatHistory = jest.fn(() => Promise.resolve(1));
    const call = jest.fn((_actor: string, method: string, path: string) => {
      if (method === 'GET' && path === '/subscriptions/sub-m365') {
        return Promise.resolve({
          startDate: '2026-10-01',
          lines: [{ id: 'line-m365', plan: { id: 'plan-m365' } }],
        });
      }
      return Promise.reject(new Error(`Unexpected ${method} ${path}`));
    });
    const ctx = {
      fixture: H,
      today: '2027-01-08',
      mode: 'apply',
      ids,
      api: { call, signIn: jest.fn(() => Promise.resolve('tok')) },
      accounts: { recordSeatHistory },
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    const outcome = await HISTORY_SEATS_STEP.run(ctx);
    expect(outcome).toEqual({
      status: 'conflict',
      detail: 'Database này nạp bằng bản chưa có lịch sử; phải xóa và nạp lại',
    });
    expect(recordSeatHistory).not.toHaveBeenCalled();
  });
});
