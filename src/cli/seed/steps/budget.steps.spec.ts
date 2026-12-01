jest.mock('./budget-files', () => ({
  proposalFile: jest.fn().mockResolvedValue({ name: 'proposal.xlsx', content: Buffer.from('x') }),
  versionFile: jest.fn().mockResolvedValue({ name: 'version.xlsx', content: Buffer.from('x') }),
}));
jest.mock('./file-kit', () => ({
  uploadBudgetFile: jest.fn().mockResolvedValue('uploaded-file-1'),
}));
jest.mock('./checklist-kit', () => ({
  yesChecklist: jest.fn().mockResolvedValue({ policyVersionId: 'pv-1', answers: [{ itemCode: 'C1', answer: 'YES' }] }),
}));

import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { baseFor, tightPlanFor } from './budget-targets';
import { budgetSteps, yearPlanOf } from './budget.steps';

const budget = (department: string) => F.budgets.find((candidate) => candidate.department === department)!;

describe('the base of the budget of the year (T9b)', () => {
  const ctx = { fixture: F, today: '2026-11-17' } as unknown as DemoRunContext;

  it('is counted from the day of the seed for ITO (a light), by tightPlanFor for DES and FIN (tight on purpose), and static for ENG', () => {
    expect(yearPlanOf(ctx, budget('ITO')).base).toBe(String(baseFor(F, 'ITO', '2026-11-17')!.base));
    for (const department of ['DES', 'FIN']) {
      const plan = tightPlanFor(F, department, '2026-11-17')!;
      expect(yearPlanOf(ctx, budget(department))).toEqual({
        base: String(plan.base),
        reservePercent: plan.reservePercent,
        label: ` (chặt: dự phòng ${plan.reservePercent}%)`,
      });
    }
    expect(yearPlanOf(ctx, budget('ENG'))).toEqual({ base: budget('ENG').base, label: '' });
  });

  it('names the light in the label for ITO', () => {
    expect(yearPlanOf(ctx, budget('ITO')).label).toMatch(/đèn GREEN/);
  });
});

describe('budget.year and budget.next-year (T9b)', () => {
  const yearStep = budgetSteps().find((candidate) => candidate.key === 'budget.year')!;
  const nextYearStep = budgetSteps().find((candidate) => candidate.key === 'budget.next-year')!;

  const run = async (department: string) => {
    const only = { ...F, budgets: [budget(department)] };
    const posts: { path: string; body: Record<string, unknown> }[] = [];
    const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
      if (method === 'POST') posts.push({ path, body: body as Record<string, unknown> });
      if (path.startsWith('/budget-proposals?')) {
        return Promise.resolve({
          items: [{ id: 'proposal-1', state: 'SUBMITTED', costCenter: { id: `cc-${department}` } }],
          pagination: { totalPages: 1 },
        });
      }
      if (path.startsWith('/budget-versions?')) return Promise.resolve({ items: [], pagination: { totalPages: 1 } });

      return Promise.resolve({});
    });
    const ctx = {
      fixture: only,
      today: '2026-11-17',
      mode: 'apply',
      api: { call, signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle: jest.fn(() => Promise.resolve()) },
      ids: { costCenters: new Map([[department, `cc-${department}`]]) },
      demoPassword: 'x',
    } as unknown as DemoRunContext;
    await yearStep.run(ctx);

    return posts.find((post) => post.path === '/budget-versions')!.body;
  };

  it('asks Finance for the reserve a tight department needs, with a reason that starts with the tag of the dataset; ENG asks none', async () => {
    const fin = await run('FIN');
    const plan = tightPlanFor(F, 'FIN', '2026-11-17')!;

    expect(fin).toMatchObject({ proposalId: 'proposal-1', reservePercent: plan.reservePercent });
    expect(String(fin.reserveReason).startsWith('[W8-RESERVE]')).toBe(true);
    expect(fin.base).toEqual({ amount: String(plan.base) });
    const eng = await run('ENG');

    expect(eng).not.toHaveProperty('reservePercent');
    expect(eng).not.toHaveProperty('reserveReason');
  });

  it('submits all proposals and drafts across departments while OPEN, locks the cycle once and for good before the drafts are sent, then decides in the cycle that stays locked', async () => {
    const events: string[] = [];
    const lockedCalls: { year: number; deadline: string }[] = [];
    const versions = new Map<string, string>([
      ['cc-ENG', 'DRAFT'],
      ['cc-DES', 'DRAFT'],
    ]);
    let cycleLocked = false;
    const only = { ...F, budgets: [budget('ENG'), budget('DES')] };
    const call = jest.fn((...[, method, path]: [string, string, string, unknown?]): Promise<unknown> => {
      if (path.startsWith('/budget-proposals?')) {
        return Promise.resolve({
          items: [
            { id: 'prop-ENG', state: 'SUBMITTED', costCenter: { id: 'cc-ENG' } },
            { id: 'prop-DES', state: 'SUBMITTED', costCenter: { id: 'cc-DES' } },
          ],
          pagination: { totalPages: 1 },
        });
      }
      if (path.startsWith('/budget-versions?') && path.includes('year=2026')) {
        return Promise.resolve({
          items: [
            { id: 'ver-ENG', state: versions.get('cc-ENG'), number: 1, costCenter: { id: 'cc-ENG' } },
            { id: 'ver-DES', state: versions.get('cc-DES'), number: 1, costCenter: { id: 'cc-DES' } },
          ],
          pagination: { totalPages: 1 },
        });
      }
      if (path.includes('/attachments'))
        return Promise.resolve({ items: [{ id: 'file-1' }], pagination: { totalPages: 1 } });
      if (path === '/budget-cycles/2026') {
        return Promise.resolve({ year: 2026, status: cycleLocked ? 'LOCKED' : 'OPEN' });
      }
      if (method === 'POST' && path.endsWith('/submission')) {
        events.push(`submit:${path}:${cycleLocked ? 'LOCKED' : 'OPEN'}`);
        const id = path.split('/')[2];
        const cc = id === 'ver-ENG' ? 'cc-ENG' : 'cc-DES';
        versions.set(cc, 'SENT');
      }
      if (method === 'POST' && path.endsWith('/decision')) {
        events.push(`decide:${path}:${cycleLocked ? 'LOCKED' : 'OPEN'}`);
        const id = path.split('/')[2];
        const cc = id === 'ver-ENG' ? 'cc-ENG' : 'cc-DES';
        versions.set(cc, 'APPROVED');
      }

      return Promise.resolve({});
    });
    const lockBudgetCycle = jest.fn((year: number, deadline: string) => {
      lockedCalls.push({ year, deadline });
      cycleLocked = true;
      events.push(`lock:${year}:${deadline}`);

      return Promise.resolve();
    });
    const ctx = {
      fixture: only,
      today: '2026-11-17',
      mode: 'apply',
      api: { call, signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle },
      ids: {
        costCenters: new Map([
          ['ENG', 'cc-ENG'],
          ['DES', 'cc-DES'],
        ]),
      },
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    const outcome = await yearStep.run(ctx);

    expect(outcome.status).toBe('done');
    expect(lockedCalls).toEqual([{ year: 2026, deadline: '2026-11-16' }]);
    expect(events).toEqual([
      'lock:2026:2026-11-16',
      'submit:/budget-versions/ver-ENG/submission:LOCKED',
      'submit:/budget-versions/ver-DES/submission:LOCKED',
      'decide:/budget-versions/ver-ENG/decision:LOCKED',
      'decide:/budget-versions/ver-DES/decision:LOCKED',
    ]);
  });

  it('does not lock the cycle in plan mode, when already LOCKED, or when versions are already settled', async () => {
    const lockBudgetCycle = jest.fn(() => Promise.resolve());
    const callFor = (cycleStatus: 'OPEN' | 'LOCKED', initialVersionState: string) => {
      let currentState = initialVersionState;
      return jest.fn((...[, method, path]: [string, string, string, unknown?]): Promise<unknown> => {
        if (path.startsWith('/budget-versions?')) {
          return Promise.resolve({
            items: [{ id: 'ver-ENG', state: currentState, number: 1, costCenter: { id: 'cc-ENG' } }],
            pagination: { totalPages: 1 },
          });
        }
        if (path.includes('/attachments'))
          return Promise.resolve({ items: [{ id: 'file-1' }], pagination: { totalPages: 1 } });
        if (path === '/budget-cycles/2026') return Promise.resolve({ year: 2026, status: cycleStatus });
        if (method === 'POST' && path.endsWith('/submission')) currentState = 'SENT';
        if (method === 'POST' && path.endsWith('/decision')) currentState = 'APPROVED';

        return Promise.resolve({});
      });
    };

    const planOutcome = await yearStep.run({
      fixture: { ...F, budgets: [budget('ENG')] },
      today: '2026-11-17',
      mode: 'plan',
      api: { call: callFor('OPEN', 'DRAFT'), signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle },
      ids: { costCenters: new Map([['ENG', 'cc-ENG']]) },
      demoPassword: 'x',
    } as unknown as DemoRunContext);
    expect(planOutcome.status).toBe('planned');
    expect(lockBudgetCycle).not.toHaveBeenCalled();

    const lockedApply = await yearStep.run({
      fixture: { ...F, budgets: [budget('ENG')] },
      today: '2026-11-17',
      mode: 'apply',
      api: { call: callFor('LOCKED', 'DRAFT'), signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle },
      ids: { costCenters: new Map([['ENG', 'cc-ENG']]) },
      demoPassword: 'x',
    } as unknown as DemoRunContext);
    expect(lockedApply.status).toBe('done');
    expect(lockBudgetCycle).not.toHaveBeenCalled();

    const rerunOutcome = await yearStep.run({
      fixture: { ...F, budgets: [budget('ENG')] },
      today: '2026-11-17',
      mode: 'apply',
      api: { call: callFor('OPEN', 'APPROVED'), signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle },
      ids: { costCenters: new Map([['ENG', 'cc-ENG']]) },
      demoPassword: 'x',
    } as unknown as DemoRunContext);
    expect(rerunOutcome.status).toBe('present');
    expect(lockBudgetCycle).not.toHaveBeenCalled();
  });

  it('locks the cycle of the next year once, gives a proposal back, sends the version of FIN and builds the version of ITO (no head) from the baseline', async () => {
    const proposals: { cc: string; year: number; state: string }[] = [];
    const posts: { path: string; body?: unknown }[] = [];
    const versions = new Map<string, string>();
    let locked = false;
    const lockBudgetCycle = jest.fn(() => {
      locked = true;

      return Promise.resolve();
    });
    // The heads send in the order the step runs: ENG and FIN for the next year (locked), then DES for the year after (open: the proposal Finance gives
    // back must still be editable and sendable again); ITO has no head.
    const heads = ['cc-ENG', 'cc-FIN', 'cc-DES'];
    const yearOfPath = (path: string) => Number(/year=(\d+)/.exec(path)?.[1]);
    const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
      if (method === 'POST') posts.push({ path, body });
      if (path.startsWith('/budget-proposals?')) {
        return Promise.resolve({
          items: proposals
            .filter((proposal) => proposal.year === yearOfPath(path))
            .map((proposal) => ({ id: `prop-${proposal.cc}`, state: proposal.state, costCenter: { id: proposal.cc } })),
          pagination: { totalPages: 1 },
        });
      }
      if (method === 'POST' && path === '/budget-proposals/attachments') return Promise.resolve({ id: 'prop-file' });
      if (method === 'POST' && path === '/budget-proposals') {
        proposals.push({ cc: heads[proposals.length], year: (body as { year: number }).year, state: 'SUBMITTED' });

        return Promise.resolve({ id: `prop-${heads[proposals.length - 1]}` });
      }
      if (method === 'POST' && path.endsWith('/return')) {
        proposals.find((proposal) => `prop-${proposal.cc}` === path.split('/')[2])!.state = 'RETURNED';
      }
      if (path.startsWith('/budget-versions?')) {
        return Promise.resolve({
          items:
            yearOfPath(path) === 2027
              ? [...versions.entries()].map(([cc, state]) => ({
                  id: `ver-${cc}`,
                  state,
                  number: 1,
                  costCenter: { id: cc },
                }))
              : [],
          pagination: { totalPages: 1 },
        });
      }
      if (method === 'POST' && path === '/budget-versions') {
        const source = (body as { source?: string }).source;
        const cc = source === 'BASELINE' ? 'cc-ITO' : 'cc-FIN';
        versions.set(cc, 'DRAFT');

        return Promise.resolve({ id: `ver-${cc}` });
      }
      if (path.includes('/attachments'))
        return Promise.resolve({ items: [{ id: 'file-1' }], pagination: { totalPages: 1 } });
      if (path === '/budget-cycles/2027') return Promise.resolve({ year: 2027, status: locked ? 'LOCKED' : 'OPEN' });
      if (method === 'POST' && path.endsWith('/submission'))
        versions.set(path.split('/')[2].replace('ver-', ''), 'SENT');

      return Promise.resolve({});
    });
    const ctx = {
      fixture: F,
      today: '2026-11-17',
      mode: 'apply',
      api: { call, signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle },
      ids: {
        costCenters: new Map([
          ['ENG', 'cc-ENG'],
          ['DES', 'cc-DES'],
          ['FIN', 'cc-FIN'],
          ['ITO', 'cc-ITO'],
        ]),
      },
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    const outcome = await nextYearStep.run(ctx);

    expect(outcome.status).toBe('done');
    expect(lockBudgetCycle).toHaveBeenCalledTimes(1);
    expect(lockBudgetCycle).toHaveBeenCalledWith(2027, '2026-11-16');
    expect(proposals.map(({ cc, year }) => ({ cc, year }))).toEqual([
      { cc: 'cc-ENG', year: 2027 },
      { cc: 'cc-FIN', year: 2027 },
      { cc: 'cc-DES', year: 2028 },
    ]);
    expect(posts.some((post) => post.path === '/budget-proposals/prop-cc-DES/return')).toBe(true);
    const baseline = posts.find(
      (post) => post.path === '/budget-versions' && (post.body as { source?: string }).source === 'BASELINE',
    )!;
    expect(baseline.body).toMatchObject({ source: 'BASELINE', costCenterId: 'cc-ITO', year: 2027 });
    expect(posts.filter((post) => post.path.endsWith('/submission')).map((post) => post.path)).toEqual([
      '/budget-versions/ver-cc-FIN/submission',
      '/budget-versions/ver-cc-ITO/submission',
    ]);
  });
});
