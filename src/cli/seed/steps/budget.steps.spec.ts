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

  it('types the reserve of a version as an amount: a tight department at its own share, ENG at the share its fixture names, both with a reason that starts with the tag of the dataset (budget-lite H1)', async () => {
    const fin = await run('FIN');
    const plan = tightPlanFor(F, 'FIN', '2026-11-17')!;

    expect(fin).toMatchObject({
      proposalId: 'proposal-1',
      reserve: { amount: String(Math.round((plan.base * plan.reservePercent) / 100)) },
    });
    expect(fin).not.toHaveProperty('reservePercent');
    expect(String(fin.reserveReason).startsWith('[W8-RESERVE]')).toBe(true);
    expect(fin.base).toEqual({ amount: String(plan.base) });
    const eng = await run('ENG');

    expect(eng).toMatchObject({ reserve: { amount: '6300000' } });
    expect(eng).not.toHaveProperty('reservePercent');
    expect(String(eng.reserveReason).startsWith('[W8-RESERVE]')).toBe(true);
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
    const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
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
        expect(body).toEqual({ formAttachmentId: 'uploaded-file-1' });
        events.push(`submit:${path}:${cycleLocked ? 'LOCKED' : 'OPEN'}`);
        const id = path.split('/')[2];
        const cc = id === 'ver-ENG' ? 'cc-ENG' : 'cc-DES';
        versions.set(cc, 'SENT');
      }
      if (method === 'POST' && path.endsWith('/decision')) {
        events.push(`decide:${path}:${cycleLocked ? 'LOCKED' : 'OPEN'}`);
        const id = path.split('/')[2];
        const cc = id === 'ver-ENG' ? 'cc-ENG' : 'cc-DES';
        versions.set(cc, 'APPROVED_AWAITING_ISSUE');
      }
      // budget-review-v2 R5: Finance issues the approved version with the code of its mail.
      if (path === '/budget-version-issuances/confirmation-challenges') {
        const [id] = (body as { versionIds: string[] }).versionIds;

        return Promise.resolve({ challengeId: `challenge-${id}`, statement: { version: 'BV-ISSUE-1' } });
      }
      if (method === 'POST' && path === '/budget-version-issuances') {
        const [id] = (body as { versionIds: string[] }).versionIds;
        events.push(`issue:${id}`);
        versions.set(id === 'ver-ENG' ? 'cc-ENG' : 'cc-DES', 'APPROVED');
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
      accounts: { lockBudgetCycle, readConfirmationCode: () => Promise.resolve('042719') },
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
      'issue:ver-ENG',
      'decide:/budget-versions/ver-DES/decision:LOCKED',
      'issue:ver-DES',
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
        if (method === 'POST' && path.endsWith('/decision')) currentState = 'APPROVED_AWAITING_ISSUE';
        if (path === '/budget-version-issuances/confirmation-challenges') {
          return Promise.resolve({ challengeId: 'challenge-1', statement: { version: 'BV-ISSUE-1' } });
        }
        if (method === 'POST' && path === '/budget-version-issuances') currentState = 'APPROVED';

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
      accounts: { lockBudgetCycle, readConfirmationCode: () => Promise.resolve('042719') },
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

  /**
   * Next year: ENG, DES and ITO are sent, FIN stays DRAFT, and HCN is returned from baseline.
   */
  const nextYearWorld = (
    options: {
      locked?: boolean;
      sent?: string[];
      versions?: Array<{ cc: string; number: number; state: string }>;
    } = {},
  ) => {
    const proposals: { cc: string; year: number; state: string }[] = (options.sent ?? []).map((cc) => ({
      cc,
      year: 2027,
      state: 'SUBMITTED',
    }));
    const versions: { id: string; cc: string; year: number; number: number; state: string }[] = (
      options.versions ?? []
    ).map((v) => ({ id: `ver-${v.cc}-v${v.number}`, year: 2027, ...v }));
    const posts: { path: string; body?: unknown }[] = [];
    const order: string[] = [];
    let locked = options.locked ?? false;
    const lockBudgetCycle = jest.fn(() => {
      order.push('lock');
      locked = true;

      return Promise.resolve();
    });
    const heads = ['cc-ENG', 'cc-DES', 'cc-FIN', 'cc-ITO'];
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
        order.push('proposal');
        proposals.push({ cc: heads[proposals.length], year: (body as { year: number }).year, state: 'SUBMITTED' });

        return Promise.resolve({ id: `prop-${heads[proposals.length - 1]}` });
      }
      if (path.startsWith('/budget-versions?')) {
        const y = yearOfPath(path);
        return Promise.resolve({
          items: versions
            .filter((v) => v.year === y)
            .map((v) => ({ id: v.id, state: v.state, number: v.number, costCenter: { id: v.cc } })),
          pagination: { totalPages: 1 },
        });
      }
      if (method === 'POST' && path === '/budget-versions') {
        const b = body as { proposalId?: string; costCenterId?: string };
        const cc = b.costCenterId ?? (b.proposalId ? b.proposalId.replace(/^prop-/, '') : '');
        const existing = versions.filter((v) => v.cc === cc && v.year === 2027);
        const number = existing.length + 1;
        const created = { id: `ver-${cc}-v${number}`, cc, year: 2027, number, state: 'DRAFT' };
        versions.push(created);
        order.push(`version:${cc}:v${number}`);
        return Promise.resolve({ id: created.id });
      }
      if (path.includes('/attachments'))
        return Promise.resolve({ items: [{ id: 'file-1' }], pagination: { totalPages: 1 } });
      if (method === 'POST' && path.endsWith('/submission')) {
        const id = path.split('/')[2];
        const found = versions.find((v) => v.id === id);
        if (found) found.state = 'SENT';
        order.push(`submit:${id}`);
      }
      if (method === 'POST' && path.endsWith('/decision')) {
        const id = path.split('/')[2];
        const found = versions.find((v) => v.id === id);
        const decision = (body as { decision?: string })?.decision;
        if (found) found.state = decision === 'RETURN' ? 'CHANGES_REQUESTED' : 'APPROVED_AWAITING_ISSUE';
        order.push(`decide:${id}:${decision}`);
      }
      if (path === '/budget-cycles/2027') return Promise.resolve({ year: 2027, status: locked ? 'LOCKED' : 'OPEN' });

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
          ['HCN', 'cc-HCN'],
        ]),
      },
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    return { ctx, posts, proposals, versions, order, lockBudgetCycle };
  };

  it('sends BM-10 for ENG, DES, FIN and ITO, locks the cycle once, and builds five Y+1 versions', async () => {
    const world = nextYearWorld();

    const outcome = await nextYearStep.run(world.ctx);

    expect(outcome.status).toBe('done');
    expect(world.proposals.map(({ cc, year }) => ({ cc, year }))).toEqual([
      { cc: 'cc-ENG', year: 2027 },
      { cc: 'cc-DES', year: 2027 },
      { cc: 'cc-FIN', year: 2027 },
      { cc: 'cc-ITO', year: 2027 },
    ]);
    expect(world.lockBudgetCycle).toHaveBeenCalledTimes(1);
    expect(world.lockBudgetCycle).toHaveBeenCalledWith(2027, '2026-11-16');
    expect(world.versions.map(({ cc, number, state }) => ({ cc, number, state }))).toEqual([
      { cc: 'cc-ENG', number: 1, state: 'SENT' },
      { cc: 'cc-DES', number: 1, state: 'SENT' },
      { cc: 'cc-FIN', number: 1, state: 'DRAFT' },
      { cc: 'cc-ITO', number: 1, state: 'SENT' },
      { cc: 'cc-HCN', number: 1, state: 'CHANGES_REQUESTED' },
    ]);
  });

  it('approves nothing in Y+1 and sends no proposal for the year after', async () => {
    const world = nextYearWorld();

    await nextYearStep.run(world.ctx);

    const decisions = world.posts
      .filter((post) => post.path.endsWith('/decision'))
      .map((post) => (post.body as { decision: string }).decision);
    expect(decisions).toEqual(['RETURN']);
    expect(world.proposals.every((proposal) => proposal.year === 2027)).toBe(true);
    const submitted = world.posts.filter((post) => post.path === '/budget-proposals');
    for (const post of submitted) {
      expect(post.body).toMatchObject({ attachmentIds: ['uploaded-file-1'], formAttachmentId: 'uploaded-file-1' });
    }
    expect(submitted.map((post) => (post.body as { year: number }).year)).toEqual([2027, 2027, 2027, 2027]);
  });

  it('is present, writing and locking nothing, when the proposals and target versions exist and the cycle is already locked (a rerun)', async () => {
    const world = nextYearWorld({
      locked: true,
      sent: ['cc-ENG', 'cc-DES', 'cc-FIN', 'cc-ITO'],
      versions: [
        { cc: 'cc-ENG', number: 1, state: 'SENT' },
        { cc: 'cc-DES', number: 1, state: 'SENT' },
        { cc: 'cc-FIN', number: 1, state: 'DRAFT' },
        { cc: 'cc-ITO', number: 1, state: 'SENT' },
        { cc: 'cc-HCN', number: 1, state: 'CHANGES_REQUESTED' },
      ],
    });

    const outcome = await nextYearStep.run(world.ctx);

    expect(outcome.status).toBe('present');
    expect(world.posts).toEqual([]);
    expect(world.lockBudgetCycle).not.toHaveBeenCalled();
  });

  it('writes and locks nothing in a plan run', async () => {
    const world = nextYearWorld();
    (world.ctx as { mode: string }).mode = 'plan';

    const outcome = await nextYearStep.run(world.ctx);

    expect(outcome.status).toBe('planned');
    expect(world.posts).toEqual([]);
    expect(world.lockBudgetCycle).not.toHaveBeenCalled();
  });
});

describe('the issuing of a version of the year (budget-review-v2 R5)', () => {
  const yearStep = budgetSteps().find((candidate) => candidate.key === 'budget.year')!;
  const runFrom = async (state: string) => {
    let current = state;
    const posts: { path: string; body?: unknown }[] = [];
    const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
      if (method === 'POST') posts.push({ path, body });
      if (path.startsWith('/budget-versions?')) {
        return Promise.resolve({
          items: [{ id: 'ver-ENG', state: current, number: 1, costCenter: { id: 'cc-ENG' } }],
          pagination: { totalPages: 1 },
        });
      }
      if (path === '/budget-version-issuances/confirmation-challenges') {
        return Promise.resolve({ challengeId: 'challenge-1', statement: { version: 'BV-ISSUE-1' } });
      }
      if (path === '/budget-version-issuances') current = 'APPROVED';

      return Promise.resolve({});
    });
    const readConfirmationCode = jest.fn(() => Promise.resolve('042719'));
    const outcome = await yearStep.run({
      fixture: { ...F, budgets: [budget('ENG')] },
      today: '2026-11-17',
      mode: 'apply',
      api: { call, signIn: () => Promise.resolve() },
      accounts: { lockBudgetCycle: jest.fn(), readConfirmationCode },
      ids: { costCenters: new Map([['ENG', 'cc-ENG']]) },
      demoPassword: 'x',
    } as unknown as DemoRunContext);

    return { outcome, posts, readConfirmationCode };
  };

  it('issues a version that waits to be issued, with the code of its mail (a run that stopped between the decision and the issuing)', async () => {
    const { outcome, posts, readConfirmationCode } = await runFrom('APPROVED_AWAITING_ISSUE');

    expect(outcome.status).toBe('done');
    expect(readConfirmationCode).toHaveBeenCalledWith('challenge-1');
    expect(posts).toEqual([
      { path: '/budget-version-issuances/confirmation-challenges', body: { versionIds: ['ver-ENG'] } },
      {
        path: '/budget-version-issuances',
        body: {
          versionIds: ['ver-ENG'],
          challengeId: 'challenge-1',
          code: '042719',
          statementVersion: 'BV-ISSUE-1',
          statementAccepted: true,
        },
      },
    ]);
  });

  it('is present, writing nothing, when the version is already APPROVED', async () => {
    const { outcome, posts } = await runFrom('APPROVED');

    expect(outcome.status).toBe('present');
    expect(posts).toEqual([]);
  });
});
