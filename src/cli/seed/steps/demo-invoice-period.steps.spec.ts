import { subscriptionPaymentPeriods } from '../../../modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy';
import { addMonths, dayOffset } from '../demo-dates';
import { INVOICE_PERIOD_SEEDS } from '../fixture/shared-demo-v5/invoice-period';
import { subscriptionStartDate } from './catalog.steps';
import type { DemoRunContext } from '../demo-run.types';
import { emptyIds } from '../demo-run.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { DEMO_INVOICE_PERIOD_STEPS, selectSeedPeriods, type MissingPeriodRow } from './demo-invoice-period.steps';

jest.mock('./file-kit', () => ({
  uploadDocument: jest.fn().mockResolvedValue('doc-pdf-1'),
}));

jest.mock('./pdf-builders', () => ({
  invoicePdf: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4 mock')),
}));

const [step] = DEMO_INVOICE_PERIOD_STEPS;

function period(subscriptionId: string, paymentDate: string, dueDate: string): MissingPeriodRow {
  return {
    linkKind: 'SUBSCRIPTION',
    subscriptionId,
    servicePeriodMonth: paymentDate.slice(0, 7),
    paymentDate,
    dueDate,
  };
}

function makeContext(opts: {
  today: string;
  mode?: 'plan' | 'apply';
  createdAt?: string;
  missingPeriods?: MissingPeriodRow[];
  existingInvoices?: Array<{ id: string; state: string; vendorInvoiceNumber: string }>;
  openReturnsFalse?: boolean;
  omitOpenInvoiceTask?: boolean;
}) {
  const ids = emptyIds();
  ids.subscriptions.set('github', 'sub-github');
  ids.subscriptions.set('jira', 'sub-jira');

  const createdAt = opts.createdAt ?? `${opts.today}T02:00:00.000Z`;
  const existingInvoices = [...(opts.existingInvoices ?? [])];
  const missingPeriods = opts.missingPeriods ?? [];

  const posts: Array<{ path: string; body: unknown }> = [];
  let seq = 1;

  const call = jest.fn((_email: string, method: string, path: string, body?: unknown) => {
    if (method === 'GET' && path.startsWith('/purchase-invoices/missing-periods')) {
      return Promise.resolve({ items: missingPeriods, pagination: { totalPages: 1 } });
    }
    if (method === 'GET' && path.startsWith('/purchase-invoices')) {
      return Promise.resolve({ items: existingInvoices, pagination: { totalPages: 1 } });
    }
    if (method === 'GET' && path.startsWith('/subscriptions/')) {
      return Promise.resolve({ id: path.slice('/subscriptions/'.length), createdAt });
    }
    if (method === 'POST' && path === '/purchase-invoices') {
      posts.push({ path, body });
      const b = body as { vendorInvoiceNumber: string };
      const created = { id: `inv-${seq++}`, state: 'SUBMITTED', vendorInvoiceNumber: b.vendorInvoiceNumber };
      existingInvoices.push(created);
      return Promise.resolve(created);
    }
    if (method === 'POST' && path.endsWith('/return')) {
      posts.push({ path, body });
      const id = path.split('/')[2];
      const found = existingInvoices.find((row) => row.id === id);
      if (found) found.state = 'RETURNED';
      return Promise.resolve({ ok: true });
    }
    return Promise.reject(new Error(`Unexpected API call: ${method} ${path}`));
  });

  const backdateSubscription = jest.fn().mockResolvedValue(undefined);
  const openInvoiceTask = jest.fn().mockResolvedValue(opts.openReturnsFalse ? false : true);

  const ctx: DemoRunContext = {
    mode: opts.mode ?? 'apply',
    fixture: SHARED_DEMO_V5,
    api: {
      signIn: jest.fn().mockResolvedValue(undefined),
      call,
      signOutAll: jest.fn().mockResolvedValue(undefined),
    } as unknown as DemoRunContext['api'],
    today: opts.today,
    superAdminEmail: 'system.admin@saoviet.example',
    demoPassword: 'demo-password-123',
    ids,
    accounts: {
      findEmployees: jest.fn(),
      describe: jest.fn(),
      create: jest.fn(),
      lockBudgetCycle: jest.fn(),
      backdatePlacement: jest.fn(),
      backdateSubscription,
      openInvoiceTask: opts.omitOpenInvoiceTask ? undefined : openInvoiceTask,
    },
  };

  return { ctx, call, posts, backdateSubscription, openInvoiceTask };
}

describe('demo.invoice-period-tasks (SPEC S7.4)', () => {
  it.each([
    {
      today: '2026-12-07',
      rows: [
        period('sub-canva', '2026-09-27', '2026-10-02'),
        period('sub-canva', '2026-10-27', '2026-11-03'),
        period('sub-canva', '2026-11-27', '2026-12-04'),
      ],
      wantP3: '2026-09-27',
      wantP2: '2026-10-27',
    },
    {
      today: '2026-12-15',
      rows: [
        period('sub-canva', '2026-10-04', '2026-10-09'),
        period('sub-canva', '2026-11-04', '2026-11-11'),
        period('sub-canva', '2026-12-04', '2026-12-11'),
      ],
      wantP3: '2026-10-04',
      wantP2: '2026-11-04',
    },
    {
      today: '2026-12-28',
      rows: [
        period('sub-canva', '2026-10-17', '2026-10-23'),
        period('sub-canva', '2026-11-17', '2026-11-24'),
        period('sub-canva', '2026-12-17', '2026-12-24'),
      ],
      wantP3: '2026-10-17',
      wantP2: '2026-11-17',
    },
  ])('selects the two oldest periods outside D0 month for D0=$today', ({ today, rows, wantP3, wantP2 }) => {
    const picked = selectSeedPeriods(rows, 'sub-canva', today);

    expect(picked?.p3.missing?.paymentDate).toBe(wantP3);
    expect(picked?.p2?.missing?.paymentDate).toBe(wantP2);
  });

  it.each([
    {
      // 08/12/2026: Jira renewalDate=2026-12-28 (day 28), 2026-11 covered by W8-INV-02 -> 2 unpaid before D0 month.
      today: '2026-12-08',
      rows: [period('sub-jira', '2026-09-28', '2026-10-02'), period('sub-jira', '2026-10-28', '2026-11-03')],
      wantInvoice: 'W9-INV-JIRA-202609',
    },
    {
      // 13/12/2026: Jira renewalDate=2027-01-02 (day 02), 2026-09-02 < notBefore, 2026-11 covered by W8-INV-02,
      // 2026-12 is currentMonth -> only 2026-10-02 remains before D0 month, yet Jira only targets P3 (no p2Target).
      today: '2026-12-13',
      rows: [period('sub-jira', '2026-10-02', '2026-10-08'), period('sub-jira', '2026-12-02', '2026-12-08')],
      wantInvoice: 'W9-INV-JIRA-202610',
    },
    {
      // 05/01/2027: Jira has only one unpaid period before 2027-01 -> still submits Jira P3 without dropping it.
      today: '2027-01-05',
      rows: [period('sub-jira', '2026-11-25', '2026-12-01'), period('sub-jira', '2027-01-04', '2027-01-08')],
      wantInvoice: 'W9-INV-JIRA-202611',
    },
  ])(
    'submits Jira P3 even when only one unpaid period precedes D0 month (D0=$today)',
    async ({ today, rows, wantInvoice }) => {
      const { ctx, posts, openInvoiceTask } = makeContext({ today, missingPeriods: rows });

      const outcome = await step.run(ctx);

      expect(outcome.status).toBe('done');
      expect(openInvoiceTask).toHaveBeenCalledTimes(1);
      const submitted = posts
        .filter((p) => p.path === '/purchase-invoices')
        .map((p) => (p.body as { vendorInvoiceNumber: string }).vendorInvoiceNumber);
      expect(submitted).toEqual([wantInvoice]);
    },
  );

  it('returns conflict when openInvoiceTask writer is not wired (F-9)', async () => {
    const { ctx } = makeContext({ today: '2026-12-07', omitOpenInvoiceTask: true });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('conflict');
  });

  it('resumes cleanly after run 1 stopped right after GitHub P3 without shifting P2/P1 (F-10)', async () => {
    const missingPeriods = [
      // GitHub 2026-09 is already SUBMITTED so missing-periods only contains 2026-10 (P2) and 2026-11 (P1).
      period('sub-github', '2026-10-27', '2026-11-03'),
      period('sub-github', '2026-11-27', '2026-12-04'),
      period('sub-jira', '2026-09-27', '2026-10-02'),
      period('sub-jira', '2026-10-27', '2026-11-03'),
    ];
    const { ctx, posts } = makeContext({
      today: '2026-12-07',
      createdAt: '2026-08-08T02:00:00.000Z',
      existingInvoices: [{ id: 'inv-prior', state: 'SUBMITTED', vendorInvoiceNumber: 'W9-INV-GITHUB-202609' }],
      missingPeriods,
    });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('done');
    const submitted = posts
      .filter((p) => p.path === '/purchase-invoices')
      .map((p) => (p.body as { vendorInvoiceNumber: string }).vendorInvoiceNumber);
    expect(submitted).toEqual(['W9-INV-GITHUB-202610', 'W9-INV-JIRA-202609']);
    expect(submitted).not.toContain('W9-INV-GITHUB-202611');
  });

  it('backdates 2 subscriptions, opens 3 tasks, submits 3 invoices and returns GitHub P2', async () => {
    const missingPeriods = [
      period('sub-github', '2026-09-27', '2026-10-02'),
      period('sub-github', '2026-10-27', '2026-11-03'),
      period('sub-jira', '2026-09-27', '2026-10-02'),
      period('sub-jira', '2026-10-27', '2026-11-03'),
    ];
    const { ctx, posts, backdateSubscription, openInvoiceTask } = makeContext({
      today: '2026-12-07',
      missingPeriods,
    });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('done');
    expect(backdateSubscription).toHaveBeenCalledTimes(2);
    expect(backdateSubscription).toHaveBeenCalledWith('sub-github', 120);
    expect(backdateSubscription).toHaveBeenCalledWith('sub-jira', 80);
    expect(openInvoiceTask).toHaveBeenCalledTimes(3);
    expect(openInvoiceTask).toHaveBeenCalledWith({
      subjectKind: 'SUBSCRIPTION',
      subjectId: 'sub-github',
      paymentDate: '2026-09-27',
      dueOn: '2026-10-02',
    });
    expect(openInvoiceTask).toHaveBeenCalledWith({
      subjectKind: 'SUBSCRIPTION',
      subjectId: 'sub-github',
      paymentDate: '2026-10-27',
      dueOn: '2026-11-03',
    });
    expect(openInvoiceTask).toHaveBeenCalledWith({
      subjectKind: 'SUBSCRIPTION',
      subjectId: 'sub-jira',
      paymentDate: '2026-09-27',
      dueOn: '2026-10-02',
    });
    const submitted = posts
      .filter((p) => p.path === '/purchase-invoices')
      .map((p) => (p.body as { vendorInvoiceNumber: string }).vendorInvoiceNumber);
    expect(submitted).toEqual(['W9-INV-GITHUB-202609', 'W9-INV-GITHUB-202610', 'W9-INV-JIRA-202609']);
    const returned = posts.filter((p) => p.path.endsWith('/return'));
    expect(returned).toHaveLength(1);
  });

  it('continues without conflict when openInvoiceTask returns false (already opened by API sweep, N-5)', async () => {
    const missingPeriods = [
      period('sub-github', '2026-09-27', '2026-10-02'),
      period('sub-github', '2026-10-27', '2026-11-03'),
      period('sub-jira', '2026-09-27', '2026-10-02'),
      period('sub-jira', '2026-10-27', '2026-11-03'),
    ];
    const { ctx, posts } = makeContext({
      today: '2026-12-07',
      missingPeriods,
      openReturnsFalse: true,
    });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('done');
    expect(posts.filter((p) => p.path === '/purchase-invoices')).toHaveLength(3);
  });

  it('returns partial detail without error when D0=2027-02-15 has fewer than 2 periods before D0 month (Q-9)', async () => {
    const missingPeriods = [period('sub-github', '2027-01-07', '2027-01-14')];
    const { ctx } = makeContext({
      today: '2027-02-15',
      missingPeriods,
    });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('done');
    expect(outcome.detail).toContain('partial:');
  });

  it('makes zero write calls in plan mode', async () => {
    const { ctx, posts, backdateSubscription, openInvoiceTask } = makeContext({
      today: '2026-12-07',
      mode: 'plan',
    });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('planned');
    expect(backdateSubscription).not.toHaveBeenCalled();
    expect(openInvoiceTask).not.toHaveBeenCalled();
    expect(posts).toHaveLength(0);
  });

  it('returns present and makes zero writes on rerun when already backdated and 3 invoices exist', async () => {
    const { ctx, posts, backdateSubscription, openInvoiceTask } = makeContext({
      today: '2026-12-07',
      createdAt: '2026-08-08T02:00:00.000Z',
      existingInvoices: [
        { id: 'i1', state: 'SUBMITTED', vendorInvoiceNumber: 'W9-INV-GITHUB-202609' },
        { id: 'i2', state: 'RETURNED', vendorInvoiceNumber: 'W9-INV-GITHUB-202610' },
        { id: 'i3', state: 'SUBMITTED', vendorInvoiceNumber: 'W9-INV-JIRA-202609' },
      ],
    });

    const outcome = await step.run(ctx);

    expect(outcome.status).toBe('present');
    expect(backdateSubscription).not.toHaveBeenCalled();
    expect(openInvoiceTask).not.toHaveBeenCalled();
    expect(posts).toHaveLength(0);
  });
});

it('VD-L1 has the two GitHub invoice periods on every day of 2027', () => {
  const subscription = SHARED_DEMO_V5.subscriptions.find(({ key }) => key === 'github')!;
  const github = INVOICE_PERIOD_SEEDS.find(({ subscriptionKey }) => subscriptionKey === 'github')!;
  for (let offset = 0; offset < 365; offset += 1) {
    const today = dayOffset('2027-01-01', offset);
    const currentMonth = today.slice(0, 7);
    const lastMonth = addMonths(`${currentMonth}-01`, -1).slice(0, 7);
    const missing = subscriptionPaymentPeriods({
      billingCycle: 'MONTHLY',
      startDate: subscriptionStartDate({ today }, subscription),
      endDate: null,
      renewalDate: dayOffset(today, subscription.renewalInDays ?? 0),
      autoRenew: true,
      notBefore: dayOffset(today, -github.backdateDays),
      until: today,
    }).filter(({ serviceMonth }) => ![currentMonth, lastMonth].includes(serviceMonth.slice(0, 7)));
    expect(missing.map(({ serviceMonth }) => serviceMonth.slice(0, 7))).toEqual(
      [-3, -2].map((months) => addMonths(`${currentMonth}-01`, months).slice(0, 7)),
    );
  }
});
