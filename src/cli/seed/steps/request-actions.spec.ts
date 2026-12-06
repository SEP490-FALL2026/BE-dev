import { DemoApiError } from '../demo-api-client';
import type { DemoRunContext } from '../demo-run.types';
import type { DemoRequestScenario } from '../fixture/demo-fixture.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import {
  assessmentRejectBody,
  assessmentReturnBody,
  grantedBeneficiaries,
  lineSpendBody,
  needBody,
  perform,
  spendBody,
  type RequestWire,
} from './request-actions';
import { findScenarioRequest } from './request.steps';

const CHECKLIST = { policyVersionId: 'v1', answers: [{ itemCode: 'A', answer: 'YES' as const }] };

const scenarioOf = (overrides: Partial<DemoRequestScenario> = {}): DemoRequestScenario => ({
  key: 'R99',
  requester: 'NV-DEV1',
  plan: 'jira-standard',
  termMonths: null,
  target: 'COMPLETED',
  summary: 'x',
  reason: 'x',
  ...overrides,
});

const ctxOf = (overrides: Record<string, unknown> = {}) =>
  ({
    fixture: SHARED_DEMO_V5,
    today: '2026-11-17',
    mode: 'apply',
    superAdminEmail: 'sa@example.test',
    demoPassword: 'pw',
    ...overrides,
  }) as unknown as DemoRunContext;

describe('the bodies of the decisions a scenario takes (T11, S10a)', () => {
  it('sends an approval of the need with its checklist and no reason, and a return or a refusal with a reason that carries the tag', () => {
    expect(needBody(ctxOf(), scenarioOf(), 'APPROVE', CHECKLIST)).toEqual({
      decision: 'APPROVE',
      checklist: CHECKLIST,
    });
    const returned = needBody(ctxOf(), scenarioOf(), 'RETURN', CHECKLIST);
    expect(returned.decision).toBe('RETURN');
    expect(returned.reason?.startsWith('[W8-R99]')).toBe(true);
    expect(needBody(ctxOf(), scenarioOf(), 'REJECT', CHECKLIST).reason?.startsWith('[W8-R99]')).toBe(true);
  });

  it('refuses a proposal as not eligible and points at the plan of the scenario instead', () => {
    const body = assessmentRejectBody(ctxOf(), scenarioOf(), CHECKLIST, 'plan-uuid');

    expect(body).toMatchObject({ decision: 'REJECT', kind: 'NOT_ELIGIBLE', alternativePlanId: 'plan-uuid' });
    expect(body.reason.startsWith('[W8-R99]')).toBe(true);
    expect(assessmentRejectBody(ctxOf(), scenarioOf(), CHECKLIST, undefined)).not.toHaveProperty('alternativePlanId');
  });

  it('sends a proposal back with a reason and no kind of refusal', () => {
    const body = assessmentReturnBody(ctxOf(), scenarioOf(), CHECKLIST);

    expect(body.decision).toBe('RETURN');
    expect(body).not.toHaveProperty('kind');
    expect(body.reason.startsWith('[W8-R99]')).toBe(true);
  });

  it('gives the spending approver a reason for a refusal and for a return, and none for an approval', () => {
    expect(spendBody(ctxOf(), scenarioOf(), 'APPROVE', CHECKLIST)).not.toHaveProperty('reason');
    expect(spendBody(ctxOf(), scenarioOf(), 'REJECT', CHECKLIST).reason?.startsWith('[W8-R99]')).toBe(true);
    expect(spendBody(ctxOf(), scenarioOf(), 'RETURN', CHECKLIST).reason?.startsWith('[W8-R99]')).toBe(true);
  });

  it('refuses the people the scenario names line by line and approves the others', () => {
    const ids = new Map([
      ['NV-BOD1', 'id-1'],
      ['NV-BOD2', 'id-2'],
    ]);
    const body = lineSpendBody(
      ctxOf({ ids: { employees: ids } }),
      scenarioOf({ beneficiaries: ['NV-BOD1', 'NV-BOD2'], rejectedLines: ['NV-BOD2'] }),
      CHECKLIST,
    );

    expect(body.lines[0]).toEqual({ employeeId: 'id-1', decision: 'APPROVE' });
    expect(body.lines[1]).toMatchObject({ employeeId: 'id-2', decision: 'REJECT' });
    expect((body.lines[1] as { reason?: string }).reason?.startsWith('[W8-R99]')).toBe(true);
  });

  it('opens a task of grant for the people who are not refused, and for the one person of a request that names none', () => {
    expect(
      grantedBeneficiaries(scenarioOf({ beneficiaries: ['NV-BOD1', 'NV-BOD2'], rejectedLines: ['NV-BOD2'] })),
    ).toEqual(['NV-BOD1']);
    expect(grantedBeneficiaries(scenarioOf())).toEqual([null]);
  });
});

describe('the actions on a task of grant that fails (T11, C-3)', () => {
  const request = { id: 'req-1', state: 'EXECUTING', department: { code: 'ENG' } } as unknown as RequestWire;

  const run = (status: string, action: 'FAIL_TASK_OPEN' | 'FAIL_TASK_CLOSE') => {
    const calls: string[] = [];
    const call = jest.fn((...[, method, path]: [string, string, string, unknown?]) => {
      calls.push(`${method} ${path}`);
      if (path.startsWith('/provisioning-tasks?')) {
        return Promise.resolve({
          items: [{ id: 't1', kind: 'GRANT', status, requestId: 'req-1' }],
          pagination: { totalPages: 1 },
        });
      }
      return Promise.resolve({});
    });
    const ctx = ctxOf({ api: { call, signIn: jest.fn().mockResolvedValue(undefined) } });

    return { done: perform(ctx, scenarioOf({ target: 'FAILED' }), request, action), calls };
  };

  it('takes the queued task and reports it failed', async () => {
    const { done, calls } = run('QUEUED', 'FAIL_TASK_OPEN');
    await done;

    expect(calls.filter((entry) => entry.startsWith('POST'))).toEqual([
      'POST /provisioning-tasks/t1/claim',
      'POST /provisioning-tasks/t1/report-failure',
    ]);
  });

  it('leaves a task that failed already, as an earlier run left it', async () => {
    const { done, calls } = run('FAILED', 'FAIL_TASK_OPEN');
    await done;

    expect(calls.filter((entry) => entry.startsWith('POST'))).toEqual([]);
  });

  it('closes only the task that failed', async () => {
    const { done, calls } = run('FAILED', 'FAIL_TASK_CLOSE');
    await done;

    expect(calls.filter((entry) => entry.startsWith('POST'))).toEqual(['POST /provisioning-tasks/t1/close-failed']);
  });
});

describe('finding the request of a scenario whose requester can no longer sign in (T11, C-2)', () => {
  it('reads it as the person the scenario names, and never signs the requester in', async () => {
    const signedIn: string[] = [];
    const call = jest.fn((...[email, method, path]: [string, string, string, unknown?]) => {
      if (path.startsWith('/audit-events')) {
        return Promise.resolve({ items: [{ resourceId: 'req-9' }], pagination: { totalPages: 1 } });
      }
      if (method === 'GET' && path === '/access-requests/req-9') {
        if (email.startsWith('hieu.dang')) return Promise.reject(new DemoApiError(method, path, 401, 'AUTH.BLOCKED'));
        return Promise.resolve({ request: { id: 'req-9', state: 'CANCELLED', businessReason: '[W8-R57] x' } });
      }
      return Promise.reject(new Error(`unexpected ${method} ${path}`));
    });
    const signIn = jest.fn((email: string) => {
      signedIn.push(email);
      return Promise.resolve();
    });
    const ctx = ctxOf({
      api: { call, signIn },
      ids: { appUsers: new Map([['NV-DEV7', 'u-7']]), requests: new Map() },
    });
    const scenario = scenarioOf({
      key: 'R57',
      requester: 'NV-DEV7',
      readAs: 'NV-ENGH',
      target: 'PENDING_OR_CANCELLED',
    });

    const found = await findScenarioRequest(ctx, scenario);

    expect(found?.state).toBe('CANCELLED');
    expect(signedIn).toEqual(['cuong.le@saoviet.example']);
  });

  it('creates a REQUEST license lot and imports a key before completing a K4 grant with purchase (W3-28)', async () => {
    const writes: Array<{ method: string; path: string; body: unknown }> = [];
    const call = jest.fn((_email: string, method: string, path: string, body?: unknown) => {
      if (method === 'GET' && path.startsWith('/provisioning-tasks?')) {
        return Promise.resolve({
          items: [{ id: 'task-k4', kind: 'GRANT', status: 'IN_PROGRESS', requestId: 'req-k4' }],
          pagination: { totalPages: 1 },
        });
      }
      if (method === 'GET' && path.startsWith('/license-lots?')) {
        return Promise.resolve({ items: [], pagination: { totalPages: 1 } });
      }
      if (method === 'GET' && path.startsWith('/license-keys?')) {
        const hasImported = writes.some((entry) => entry.path === '/license-lots/lot-req-1/keys');
        return Promise.resolve({
          items: hasImported ? [{ id: 'key-req-1' }] : [],
          pagination: { totalPages: 1 },
        });
      }
      writes.push({ method, path, body });
      if (path === '/documents')
        return Promise.resolve({
          document: { id: 'grant-proof' },
          upload: { url: 'https://files.example/upload', headers: {} },
        });
      if (method === 'POST' && path === '/license-lots') return Promise.resolve({ id: 'lot-req-1' });
      return Promise.resolve({});
    });
    const ctx = ctxOf({
      api: { call, putFile: jest.fn().mockResolvedValue(undefined), signIn: jest.fn().mockResolvedValue(undefined) },
      ids: {
        plans: new Map([['m365-visio-2024', 'plan-visio']]),
        lots: new Map(),
      },
    });
    const req = { id: 'req-k4', state: 'EXECUTING', department: { code: 'ITO' } } as unknown as RequestWire;
    await perform(
      ctx,
      scenarioOf({ key: 'R62', plan: 'm365-visio-2024', grant: 'PURCHASE', target: 'COMPLETED' }),
      req,
      'COMPLETE_TASK',
    );

    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/license-lots',
        body: {
          planId: 'plan-visio',
          purchasedOn: '2026-11-17',
          licenseCount: 1,
          unitPrice: { amount: '7750000', currency: 'VND' },
          purpose: 'REQUEST',
          requestId: 'req-k4',
        },
      },
      {
        method: 'POST',
        path: '/license-lots/lot-req-1/keys',
        body: { keys: ['REQ-R62-7Q2K-X9M4-0001'] },
      },
      {
        method: 'POST',
        path: '/documents',
        body: expect.objectContaining({ purpose: 'PROVISIONING_EVIDENCE', contentType: 'application/pdf' }) as unknown,
      },
      { method: 'POST', path: '/documents/grant-proof/complete', body: undefined },
      {
        method: 'POST',
        path: '/provisioning-tasks/task-k4/complete',
        body: {
          evidenceDocumentIds: ['grant-proof'],
          evidence: '[W8-R62] Đã cấp quyền cho người dùng.',
          licenseKeyId: 'key-req-1',
        },
      },
    ]);
    expect(ctx.ids.lots.get('request:R62')).toBe('lot-req-1');
  });

  it('signs nobody in when the requester has sent nothing yet', async () => {
    const signIn = jest.fn();
    const call = jest.fn().mockResolvedValue({ items: [], pagination: { totalPages: 1 } });
    const ctx = ctxOf({ api: { call, signIn }, ids: { appUsers: new Map([['NV-DEV1', 'u-1']]), requests: new Map() } });

    expect(await findScenarioRequest(ctx, scenarioOf())).toBeNull();
    expect(signIn).not.toHaveBeenCalled();
  });
});

describe('seed approvals confirm only the cross-check pairs the API refused (D-40)', () => {
  const requestId = '11111111-1111-4111-8111-111111111111';
  const approvedId = '22222222-2222-4222-8222-222222222222';
  const rejectedId = '33333333-3333-4333-8333-333333333333';
  const fixture = (
    kind: 'need' | 'spend' | 'group',
    details?: unknown,
    repeat = false,
    code = 'POLICY.CROSS_CHECK_UNCONFIRMED',
    status = 422,
    clean = false,
  ) => {
    const questionCode = kind === 'need' ? '1.2-08' : '1.7-08';
    const mismatch = {
      requestId,
      questionCode,
      factCode: 'SAME_GROUP_HELD',
      ...(kind === 'group' ? { employeeId: approvedId } : {}),
    };
    const error = new DemoApiError('POST', '/decision', status, code, details ?? { mismatches: [mismatch] });
    const writes: Record<string, unknown>[] = [];
    const call = jest.fn((_email: string, method: string, _path: string, body?: unknown) => {
      if (method === 'GET')
        return Promise.resolve({
          policyVersionId: 'v1',
          step: { checklist: [{ code: questionCode, check: 'PERSON' }] },
        });
      writes.push(body as Record<string, unknown>);
      if (!clean && (writes.length === 1 || repeat)) return Promise.reject(error);
      return Promise.resolve({});
    });
    const ctx = ctxOf({
      api: { call, signIn: jest.fn() },
      ids: {
        employees: new Map([
          ['NV-BOD1', approvedId],
          ['NV-BOD2', rejectedId],
        ]),
      },
    });
    const scenario = scenarioOf(
      kind === 'group' ? { beneficiaries: ['NV-BOD1', 'NV-BOD2'], rejectedLines: ['NV-BOD2'] } : {},
    );
    const req = { id: requestId, needStep: { assignee: { employeeCode: ctx.fixture.people[0].code } } } as RequestWire;
    const action = kind === 'need' ? 'NEED_APPROVE' : 'APPROVE_SPEND';
    return {
      error,
      writes,
      mismatch,
      run: (asked: Parameters<typeof perform>[3] = action) => perform(ctx, scenario, req, asked),
    };
  };
  it.each(['need', 'spend', 'group'] as const)(
    'confirms %s once with the exact pair and a dataset note',
    async (kind) => {
      const f = fixture(kind);
      await f.run();
      expect(f.writes).toHaveLength(2);
      expect(f.writes[0]).not.toHaveProperty('confirmations');
      const expected =
        kind === 'group'
          ? { employeeId: approvedId, questionCode: '1.7-08' }
          : { requestId, questionCode: f.mismatch.questionCode };
      expect(f.writes[1].confirmations).toEqual([
        { ...expected, note: expect.stringContaining('[W8-R99]') as unknown },
      ]);
      expect(f.writes[1]).toMatchObject(f.writes[0]);
    },
  );
  it.each([
    {
      mismatches: [
        {
          requestId: '44444444-4444-4444-8444-444444444444',
          questionCode: '1.7-08',
          factCode: 'SAME_GROUP_HELD',
          employeeId: approvedId,
        },
      ],
    },
    { mismatches: [{ requestId, questionCode: '1.2-08', factCode: 'SAME_GROUP_HELD', employeeId: approvedId }] },
    { mismatches: [{ requestId, questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', employeeId: rejectedId }] },
    { mismatches: [] },
    { mismatches: 'invalid' },
  ])('does not confirm unrelated, rejected or malformed evidence %j', async (details) => {
    const f = fixture('group', details);
    await expect(f.run()).rejects.toBe(f.error);
    expect(f.writes).toHaveLength(1);
  });
  it.each(['NEED_REJECT', 'NEED_RETURN', 'REJECT_SPEND', 'RETURN_SPEND'] as const)(
    'does not retry %s',
    async (action) => {
      const f = fixture(action.startsWith('NEED_') ? 'need' : 'spend');
      await expect(f.run(action)).rejects.toBe(f.error);
      expect(f.writes).toHaveLength(1);
    },
  );
  it('propagates a second conflict without a third POST', async () => {
    const f = fixture('need', undefined, true);
    await expect(f.run()).rejects.toBe(f.error);
    expect(f.writes).toHaveLength(2);
  });
  it('leaves a clean approval at exactly one POST with no confirmation', async () => {
    const f = fixture('need', undefined, false, 'POLICY.CROSS_CHECK_UNCONFIRMED', 422, true);
    await f.run();
    expect(f.writes).toHaveLength(1);
    expect(f.writes[0]).not.toHaveProperty('confirmations');
  });
  it.each([409, 500])('does not retry status %s even with a matching error code', async (status) => {
    const f = fixture('need', undefined, false, 'POLICY.CROSS_CHECK_UNCONFIRMED', status);
    await expect(f.run()).rejects.toBe(f.error);
    expect(f.writes).toHaveLength(1);
  });
  it('keeps every other API refusal unchanged', async () => {
    const f = fixture('need', undefined, false, 'POLICY.CHECKLIST_HAS_NO');
    await expect(f.run()).rejects.toBe(f.error);
    expect(f.writes).toHaveLength(1);
  });
});
