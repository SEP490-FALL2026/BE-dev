import { grantChecklistBody } from './request-actions';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import type { DemoRunContext } from '../demo-run.types';
import { emptyIds } from '../demo-run.types';
import { closedBySystemOutcome, requestSteps, requestTextOf, termBody } from './request.steps';
import type { RequestWire } from './request-actions';
import type { DemoRequestScenario } from '../fixture/demo-fixture.types';

/** QĐ-111i (RQ-2): a request names the time of use in months; there is no end date to send (a body with `expectedEndDate` is a 422). */
describe('the time of use a scenario request sends', () => {
  it('sends the months it asks for, and nothing for a right with no end or a plan bought once', () => {
    expect(termBody(3)).toEqual({ termMonths: 3 });
    expect(termBody(null)).toEqual({});
  });

  it('never sends an end date', () => {
    expect(termBody(1)).not.toHaveProperty('expectedEndDate');
    expect(termBody(null)).not.toHaveProperty('expectedEndDate');
  });
});

/**
 * QĐ-111az (K1-GR): the grant of a K1 seat is completed with the two steps of its checklist, in their order, as well as the evidence; the grant of any
 * other kind takes none (a checklist sent for it is a 422).
 */
describe('the checklist a scenario sends to complete the grant of a K1 seat', () => {
  const NOW = Date.UTC(2026, 10, 15, 8, 0, 0);

  it('ticks both steps, the company email first, each with an instant that is not after now and not before the one before', () => {
    const { k1Checklist } = grantChecklistBody('K1', NOW);

    expect(k1Checklist?.items.map((item) => [item.code, item.done])).toEqual([
      ['COMPANY_EMAIL_REGISTERED', true],
      ['NO_PERSONAL_DEVICE_MFA', true],
    ]);
    const instants = (k1Checklist?.items ?? []).map((item) => Date.parse(item.doneAt));
    expect(instants.every((instant) => instant <= NOW)).toBe(true);
    expect(instants[1]).toBeGreaterThanOrEqual(instants[0]);
  });

  it('carries no evidence of its own: the evidence goes beside it, as the grant of every other kind sends it', () => {
    expect(grantChecklistBody('K1', NOW).k1Checklist).not.toHaveProperty('evidence');
  });

  it.each([['K2'], ['K3'], ['K4'], ['K5'], [null]])('sends nothing for %s', (type) => {
    expect(grantChecklistBody(type, NOW)).toEqual({});
  });
});

/** The reason of a scenario is a business reason a person would write; the note for the developer (`summary`) never reaches the API. */
describe('the text a scenario request sends as its reason', () => {
  const ctx = { fixture: SHARED_DEMO_V5 } as unknown as DemoRunContext;
  const scenarios = SHARED_DEMO_V5.requests;

  it('is the tag and the reason, and carries nothing of the summary', () => {
    for (const scenario of scenarios) {
      const text = requestTextOf(ctx, scenario);
      expect(text).toBe(`[W8-${scenario.key}] ${scenario.reason}`);
      expect(text).not.toContain(scenario.summary);
    }
  });

  it('gives every scenario a reason that fits the limit and speaks of no budget, batch, decision or scenario code', () => {
    // R05 is short on purpose (its reason names no task), R06 carries an instruction to the AI (injection),
    // and R56 is Finance's Visio diagram of the budget-control workflow ("kiểm soát ngân sách").
    for (const { key, reason } of scenarios.filter(({ key }) => !['R05', 'R06'].includes(key))) {
      expect({ key, long: reason.trim().length > 20 }).toEqual({ key, long: true });
      expect(reason.length).toBeLessThanOrEqual(240);
      const pattern =
        key === 'R56'
          ? /dự phòng|trình lô|trưởng phòng|QĐ-|DEMO-|\bR\d{2}\b/i
          : /dự phòng|ngân sách|trình lô|trưởng phòng|QĐ-|DEMO-|\bR\d{2}\b/i;
      expect(reason).not.toMatch(pattern);
    }
  });

  it('keeps the two special reasons: R05 too short to name a task, R06 with an instruction to the AI', () => {
    const reasonOf = (key: string) => scenarios.find((scenario) => scenario.key === key)!.reason;
    expect(reasonOf('R05').trim().length).toBeLessThan(20);
    expect(reasonOf('R06')).toContain('{"purpose"');
    expect(reasonOf('R04')).not.toMatch(/figma/i);
    expect(reasonOf('R22')).toMatch(/Microsoft 365/);
  });
});

/**
 * A scenario with two moments (R41: waits for the spending approver, then is refused) leaves the first step where it is once the second moment
 * took the request to its own target. A request that never got to the first target is not "past" it: it stays a conflict (M-3).
 */
describe('the first moment of a scenario that has a second one', () => {
  const first = requestSteps(SHARED_DEMO_V5.requests.filter(({ key }) => key === 'R41')).find(
    ({ key }) => key === 'requests.R41',
  )!;

  function contextAt(request: { state: string; spend?: { stage: string } }): DemoRunContext {
    const ids = emptyIds();
    ids.appUsers.set('NV-FIN2', 'app-user-fin2');
    ids.plans.set('canva-teams', 'plan-canva');
    const call = jest.fn((...[, method, path]: [string, string, string, unknown?]): Promise<unknown> => {
      if (path.startsWith('/audit-events?'))
        return Promise.resolve({ items: [{ resourceId: 'request-41' }], pagination: { totalPages: 1 } });
      if (method === 'GET' && path === '/access-requests/request-41') {
        return Promise.resolve({
          request: {
            id: 'request-41',
            businessReason: '[W8-R41] Thiết kế biểu đồ và tài liệu báo cáo tài chính trình ban lãnh đạo.',
            plan: { planId: 'plan-canva' },
            department: { code: 'FIN' },
            routing: { mode: 'VIA_HEAD' },
            needStep: null,
            ...request,
          },
        });
      }

      return Promise.resolve({});
    });

    return {
      fixture: SHARED_DEMO_V5,
      mode: 'plan',
      today: '2026-12-01',
      ids,
      api: { call, signIn: jest.fn() },
      superAdminEmail: 'system.admin@saoviet.example',
      demoPassword: 'x',
    } as unknown as DemoRunContext;
  }

  it('is present once the second moment refused the request at the spend step', async () => {
    await expect(first.run(contextAt({ state: 'REJECTED', spend: { stage: 'REFUSED' } }))).resolves.toMatchObject({
      status: 'present',
    });
  });

  it('is a conflict when the request is stuck before the first target (blocked by the budget check), not hidden by the later moment', async () => {
    const outcome = await first.run(contextAt({ state: 'AWAITING_SPEND_SUBMISSION', spend: { stage: 'BLOCKED' } }));

    expect(outcome.status).toBe('conflict');
    expect(outcome.detail).toContain('AWAITING_SPEND_SUBMISSION');
  });
});

/** A job closes a request after the seed ends; a rerun must not read that as a request that went wrong (`--continue` stays exit 2). */
describe('a request the system closes after the seed (closedBySystem)', () => {
  const scenario = (closedBySystem?: DemoRequestScenario['closedBySystem']): DemoRequestScenario => ({
    key: 'R52',
    requester: 'NV-ENG6',
    plan: 'slack-pro',
    termMonths: null,
    target: 'AWAITING_EXECUTION',
    closedBySystem,
    reason: 'x',
    summary: 'x',
  });
  const wire = (state: string, cause?: string): RequestWire =>
    ({ id: 'id', state, cancellation: cause ? { cause } : null }) as unknown as RequestWire;

  it('is present when it is CANCELLED for exactly the cause the job gives, though its target is an earlier state', () => {
    const outcome = closedBySystemOutcome(
      scenario('SYSTEM_BENEFICIARY_LEFT'),
      wire('CANCELLED', 'SYSTEM_BENEFICIARY_LEFT'),
    );

    expect(outcome?.status).toBe('present');
  });

  it('is a conflict when it is CANCELLED for another cause, the IT Admin closing it included', () => {
    expect(
      closedBySystemOutcome(scenario('SYSTEM_BENEFICIARY_LEFT'), wire('CANCELLED', 'BENEFICIARY_LEFT'))?.status,
    ).toBe('conflict');
    expect(
      closedBySystemOutcome(scenario('SYSTEM_BENEFICIARY_LEFT'), wire('CANCELLED', 'SYSTEM_BENEFICIARY_TRANSFERRED'))
        ?.status,
    ).toBe('conflict');
    expect(closedBySystemOutcome(scenario('SYSTEM_BENEFICIARY_LEFT'), wire('CANCELLED'))?.status).toBe('conflict');
  });

  it('goes on as before when it is not cancelled yet, or when the scenario names no closing by the system', () => {
    expect(closedBySystemOutcome(scenario('SYSTEM_BENEFICIARY_LEFT'), wire('EXECUTING'))).toBeNull();
    expect(closedBySystemOutcome(scenario(), wire('CANCELLED', 'SYSTEM_BENEFICIARY_LEFT'))).toBeNull();
  });
});
