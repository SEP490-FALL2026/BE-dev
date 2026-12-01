import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';

/** v5 counts no analysis level yet (S4 gives it the people who read the cards); the step is exercised on the heads and the Spending Approver. */
const fixture = { ...SHARED_DEMO_V5, aiSummaries: ['NV-ENGH', 'NV-CEO'] };
import { aiAnalysisSteps } from './ai-analysis.steps';

function context(call: jest.Mock, mode: 'plan' | 'apply' = 'apply') {
  return {
    fixture,
    mode,
    superAdminEmail: 'admin@example.test',
    ids: emptyIds(),
    api: { call, signIn: jest.fn() },
  } as unknown as DemoRunContext;
}

describe('decision analysis demo steps', () => {
  const steps = aiAnalysisSteps(fixture);
  const [policy, switches] = steps;
  const report = steps[steps.length - 1];

  it('publishes both canonical checklist additions through the policy API', async () => {
    const prior = {
      applicableRoles: ['MANAGER'],
      content: {
        sections: [],
        steps: [
          { code: '1.2', title: 'Need', checklist: [] },
          { code: '1.7', title: 'Spend', checklist: [] },
        ],
      },
    };
    const call = jest.fn().mockResolvedValueOnce(prior).mockResolvedValueOnce(null).mockResolvedValue({});
    await expect(policy.run(context(call))).resolves.toMatchObject({ status: 'done' });
    expect(call).toHaveBeenCalledWith('admin@example.test', 'PUT', '/policies/POL-MF1/draft', {
      content: {
        sections: [],
        steps: [
          { code: '1.2', title: 'Need', checklist: [expect.objectContaining({ code: '1.2-08', check: 'PERSON' })] },
          { code: '1.7', title: 'Spend', checklist: [expect.objectContaining({ code: '1.7-08', check: 'PERSON' })] },
        ],
      },
    });
    expect(call).toHaveBeenCalledWith(
      'admin@example.test',
      'POST',
      '/policies/POL-MF1/draft/publish',
      expect.objectContaining({ applicableRoles: ['MANAGER'], requiresReacknowledgement: false }),
    );
  });

  it('never enables AI or requests analysis when MODEL is selected', async () => {
    const call = jest.fn().mockResolvedValue({ items: [{ key: 'AI_PROVIDER_MODE', value: 'MODEL' }] });
    await expect(switches.run(context(call))).resolves.toMatchObject({ status: 'conflict' });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('creates a tagged demo Request that stays below the 20-character rule threshold', async () => {
    const call = jest.fn((_email: string, method: string) =>
      Promise.resolve(
        method === 'GET'
          ? { items: [] }
          : { request: { id: 'short-request', state: 'PENDING', plan: { planId: 'portal' } } },
      ),
    );
    const ctx = context(call);
    ctx.ids.appUsers.set('NV-ENG3', 'account');
    ctx.ids.plans.set('hr-portal-access', 'portal');
    const short = steps[2];
    await expect(short.run(ctx)).resolves.toMatchObject({ status: 'done', detail: 'PENDING' });
    expect(call).toHaveBeenCalledWith(expect.any(String), 'POST', '/access-requests', {
      planId: 'portal',
      businessReason: '[W5A-S] Báo cáo',
    });
    expect(ctx.ids.requests.get('S')).toBe('short-request');
  });

  it('counts ASK_MORE over distinct scoped rows and uses the supported page size', async () => {
    const call = jest.fn((_email: string, _method: string, path: string) =>
      Promise.resolve(
        path === '/operating-parameters'
          ? { items: [{ key: 'AI_PROVIDER_MODE', value: 'SIMULATED' }] }
          : {
              items: [
                { requestId: 'group', employeeId: 'a', level: 'ASK_MORE' },
                { requestId: 'group', employeeId: 'b', level: 'CONSIDER' },
              ],
              pagination: { totalPages: 1 },
            },
      ),
    );
    const ctx = context(call);
    ctx.ids.requests.set('demo', 'group');
    await expect(report.run(ctx)).resolves.toMatchObject({
      status: 'present',
      detail: 'ASK_MORE 1/2 (50%)',
    });
    expect(call).toHaveBeenCalledWith(expect.any(String), 'GET', '/decision-analyses?page=1&pageSize=20');
    for (const request of fixture.requests) expect(report.needs).toContain('requests.' + request.key);
  });
});
