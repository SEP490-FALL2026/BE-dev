import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { demoSteps } from '../seed-steps';
import { CATALOG_STEPS, subscriptionPrimaryPlan } from './catalog.steps';
import { renewalBody, RENEWAL_STEPS, type Adjustment } from './renewals.steps';

const adjustment: Adjustment = {
  subscriptionId: 'sub-1',
  renewalOn: '2026-11-26',
  target: 4,
  purchasedQuantity: 7,
  suggestedChoice: 'REDUCE',
  lines: [{ subscriptionLineId: 'line-1', plan: { id: 'plan-1', name: 'Plan 1' }, seatsToday: 7, need: 4, target: 4 }],
};
/** The renewals the dataset records are GitHub's and Canva's; a nextPeriod example on Figma is written here so every outcome of the body is covered. */
const RENEWALS = [
  ...fixture.renewals,
  {
    subscription: 'figma',
    by: 'NV-ITA2',
    outcome: 'AS_DECIDED' as const,
    nextPeriod: true,
    outcomeNote: '[W8-SBF20-FIGMA] Nhà cung cấp xác nhận số ghế cho kỳ tiếp theo.',
  },
];
const spec = (key: string) => {
  const renewal = RENEWALS.find((row) => row.subscription === key)!;
  const sub = fixture.subscriptions.find((row) => row.key === key)!;
  return { ...renewal, billingCycle: sub.billingCycle, unitPrice: sub.unitPrice, lines: sub.lines };
};

describe('the recorded subscription adjustments', () => {
  it('unwraps the adjustment resource returned by the API before recording it', async () => {
    const writes: unknown[] = [];
    const call = jest.fn((_email: string, method: string, path: string, body?: unknown) => {
      if (method === 'POST') writes.push(body);
      return Promise.resolve(path.startsWith('/subscription-renewals?') ? { items: [] } : { adjustment });
    });
    const ctx = {
      fixture: { ...fixture, renewals: [RENEWALS[2]] },
      mode: 'apply',
      ids: { subscriptions: new Map([['figma', 'sub-1']]), plans: new Map([['figma-professional', 'plan-1']]) },
      api: { call, signIn: jest.fn().mockResolvedValue(undefined) },
    } as unknown as DemoRunContext;
    await expect(RENEWAL_STEPS[0].run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      subscriptionId: 'sub-1',
      choice: 'REDUCE',
      lines: [{ subscriptionLineId: 'line-1', quantity: 4 }],
    });
  });
  it('uses per-line target quantities and preserves line monthly unit prices in nextPeriod (W3-21)', () => {
    expect(renewalBody(adjustment, spec('figma'), new Map([['figma-professional', 'plan-1']]))).toMatchObject({
      subscriptionId: 'sub-1',
      choice: 'REDUCE',
      lines: [{ subscriptionLineId: 'line-1', quantity: 4 }],
      outcome: 'AS_DECIDED',
      nextPeriod: {
        lines: [
          {
            subscriptionLineId: 'line-1',
            quantity: 4,
            monthlyUnitPrice: { amount: '500000', currency: 'VND' },
          },
        ],
        startDate: '2026-11-26',
        endDate: '2027-11-25',
        renewalDate: '2027-11-26',
        billingCycle: 'ANNUAL',
        autoRenew: true,
        allowsMidTermReduction: false,
      },
    });
  });
  it('records a provider refusal with tagged evidence and no next period', () => {
    const body = renewalBody(
      {
        ...adjustment,
        target: 5,
        suggestedChoice: 'RENEW',
        lines: [
          { subscriptionLineId: 'line-1', plan: { id: 'plan-g', name: 'GitHub' }, seatsToday: 5, need: 5, target: 5 },
        ],
      },
      spec('github'),
    );
    expect(body).toMatchObject({
      choice: 'RENEW',
      lines: [{ subscriptionLineId: 'line-1', quantity: 5 }],
      outcome: 'VENDOR_REFUSED',
    });
    expect(body.outcomeNote).toContain('[W8-SBF20-GITHUB]');
    expect(body).not.toHaveProperty('nextPeriod');
  });
  it('refuses an unsupported cancellation, missing lines, or an unknown server choice', () => {
    expect(() => renewalBody({ ...adjustment, target: 0, suggestedChoice: 'CANCEL' }, spec('figma'))).toThrow(
      /target|cancel/i,
    );
    expect(() => renewalBody({ ...adjustment, suggestedChoice: null }, spec('figma'))).toThrow(/choice/i);
    expect(() => renewalBody({ ...adjustment, lines: [] }, spec('figma'))).toThrow(/lines/i);
  });
  it('records each renewal by the IT Admin responsible for its subscription, and runs after the rules and decisions', async () => {
    expect(fixture.renewals.map(({ subscription, by }) => [subscription, by])).toEqual([
      ['github', 'NV-ITA1'],
      ['canva', 'NV-ITA2'],
    ]);
    expect(fixture.subscriptions.find((row) => row.key === 'github')!.responsible).toBe('NV-ITA1');
    expect(fixture.subscriptions.find((row) => row.key === 'canva')!.responsible).toBe('NV-ITA2');
    const keys = demoSteps(fixture).map(({ key }) => key);
    expect(keys.indexOf(RENEWAL_STEPS[0].key)).toBeGreaterThan(keys.indexOf('ghost.decisions'));

    const call = jest.fn().mockImplementation((_email: string, method: string, path: string) => {
      if (path === '/documents')
        return Promise.resolve({
          document: { id: 'renewal-proof' },
          upload: { url: 'https://files.example/upload', headers: {} },
        });
      return Promise.resolve(method === 'GET' ? { items: [], adjustment } : {});
    });
    const githubSub = fixture.subscriptions.find((row) => row.key === 'github')!;
    const ctx = {
      fixture: {
        ...fixture,
        subscriptions: [githubSub],
        renewals: [{ ...spec('github'), by: 'NV-ITA1' }],
      },
      mode: 'apply',
      today: '2026-12-03',
      ids: { subscriptions: new Map([['github', 'github-id']]), plans: new Map([['github-team', 'plan-g']]) },
      api: { call, putFile: jest.fn().mockResolvedValue(undefined), signIn: jest.fn().mockResolvedValue(undefined) },
    } as unknown as DemoRunContext;
    await expect(RENEWAL_STEPS[0].run(ctx)).resolves.toMatchObject({ status: 'done' });
    const admin = fixture.people.find((person) => person.code === githubSub.responsible)!;
    const email = `${admin.email}@${fixture.emailDomain}`;
    expect(call).toHaveBeenCalledWith(
      email,
      'POST',
      '/documents',
      expect.objectContaining({ purpose: 'RENEWAL_EVIDENCE' }),
    );
    expect(call).toHaveBeenCalledWith(
      email,
      'POST',
      '/subscription-renewals',
      expect.objectContaining({ evidenceDocumentIds: ['renewal-proof'] }),
    );
  });
  it('leaves already recorded periods alone', async () => {
    const call = jest.fn().mockResolvedValue({ items: [{ id: 'renewal-1' }] });
    const ctx = {
      fixture,
      mode: 'apply',
      ids: {
        subscriptions: new Map([
          ['github', 'github'],
          ['canva', 'canva'],
        ]),
        plans: new Map(),
      },
      api: { call, signIn: jest.fn().mockResolvedValue(undefined) },
    } as unknown as DemoRunContext;
    await expect(RENEWAL_STEPS[0].run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(call.mock.calls.every(([, method]) => method === 'GET')).toBe(true);
  });
});

describe('selecting the original subscription after recording a renewal', () => {
  it('keeps rows[0] and never creates, patches or completes a period when two active periods exist', async () => {
    const subscription = fixture.subscriptions.find((row) => row.key === 'figma')!;
    const call = jest.fn().mockResolvedValue({
      items: [
        { id: 'original', status: 'ACTIVE' },
        { id: 'next-period', status: 'ACTIVE' },
      ],
    });
    const ids = emptyIds();
    ids.plans.set(subscriptionPrimaryPlan(subscription), 'plan-1');
    const ctx = {
      fixture: { ...fixture, subscriptions: [subscription] },
      mode: 'apply',
      ids,
      api: { call, signIn: jest.fn().mockResolvedValue(undefined) },
    } as unknown as DemoRunContext;
    await expect(CATALOG_STEPS.find(({ key }) => key === 'catalog.subscriptions')!.run(ctx)).resolves.toMatchObject({
      status: 'present',
    });
    expect(ids.subscriptions.get(subscription.key)).toBe('original');
    expect(call.mock.calls.every(([, method]) => method === 'GET')).toBe(true);
  });
});
