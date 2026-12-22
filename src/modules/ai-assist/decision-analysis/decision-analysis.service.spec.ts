import type { DecisionAnalysisReadRepo } from './decision-analysis-read.repo';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { AnalysisFactsService } from './facts/analysis-facts.service';
import type { AnalysisFacts } from './analysis-facts.types';
import { DecisionAnalysisService } from './decision-analysis.service';
import { DecisionAnalysisError } from './decision-analysis.errors';

const caller: AuthenticatedPrincipal = {
  employeeId: 'employee',
  appUserId: 'user',
  roles: [],
  directRoles: [],
  sessionId: 'session',
  subject: 'user',
} as const;
const fixture: AnalysisFacts = {
  requestId: 'request',
  stepId: 'step',
  role: 'NEED',
  ticketId: null,
  employeeId: 'beneficiary',
  subjectKind: 'REQUEST',
  planId: 'plan',
  planName: 'Plan',
  softwareName: 'Application',
  businessReason: 'Detailed project reporting work',
  replyNote: null,
  quantity: 1,
  facts: [],
  policyChecks: [],
};

function setup() {
  const collect = jest.fn().mockResolvedValue([fixture]);
  const requestExists = jest.fn().mockResolvedValue(true);
  const ticketRequestIds = jest.fn().mockResolvedValue(['request']);
  const openStepsPage = jest.fn().mockResolvedValue({ items: [{ requestId: 'request' }], total: 1 });
  const getValue = jest.fn().mockResolvedValue('OFF');
  const current = jest.fn().mockResolvedValue(null);
  const service = new DecisionAnalysisService(
    { collect } as unknown as AnalysisFactsService,
    { requestExists, ticketRequestIds, openStepsPage } as unknown as RequestsDecisionFactsApi,
    { getValue } as unknown as OperatingParametersApi,
    { current } as unknown as DecisionAnalysisReadRepo,
  );
  return { service, collect, requestExists, getValue, openStepsPage, current, ticketRequestIds };
}

describe('DecisionAnalysisService', () => {
  it('reads rules while the model is off', async () => {
    const { service } = setup();
    await expect(service.forRequest(caller, 'request')).resolves.toMatchObject({
      analysis: { requestId: 'request', modelStatus: 'OFF', provisional: true, level: 'NO_ISSUE_FOUND' },
    });
  });

  it('localizes rule text without changing the classification or the quoted reason', async () => {
    const { service, collect } = setup();
    collect.mockResolvedValue([
      {
        ...fixture,
        businessReason: 'Cần phần mềm để lập báo cáo trong hai tháng',
        facts: [
          {
            code: 'TERM',
            label: 'Xin 12 tháng',
            value: 12,
            source: 'requests',
            observedAt: '2026-12-01T00:00:00Z',
          },
        ],
      },
    ]);
    const vi = await service.forRequest(caller, 'request');
    const en = await service.forRequest(caller, 'request', undefined, 'en');
    expect(vi.analysis).toMatchObject({ level: 'ASK_MORE', levelLabel: 'Cần hỏi thêm' });
    expect(en.analysis).toMatchObject({
      level: 'ASK_MORE',
      levelLabel: 'Ask for more information',
      questions: [
        { findingCode: 'REASON_CONTRADICTS_DATA', text: 'How long do you need the software?', byModel: false },
      ],
      findings: [
        {
          aiReading: { quote: 'hai tháng' },
          sentence: 'The duration stated in the reason differs from the requested term.',
        },
      ],
    });
    expect(en.analysis.findings[0].aiReading).toEqual(vi.analysis.findings[0].aiReading);
  });

  it('counts only the cross-check result and displays the hard system check separately', async () => {
    const { service, collect } = setup();
    collect.mockResolvedValue([
      {
        ...fixture,
        policyChecks: [
          { questionCode: '1.2-01', systemResult: 'SYSTEM_CHECKED', factCode: null },
          { questionCode: '1.2-08', systemResult: 'FAIL', factCode: 'SAME_GROUP_HELD' },
        ],
      },
    ]);
    await expect(service.forRequest(caller, 'request')).resolves.toMatchObject({
      analysis: {
        policyPassed: { passed: 0, total: 1 },
        policyChecks: [
          { questionCode: '1.2-01', result: 'SYSTEM_CHECKED', factCode: null },
          { questionCode: '1.2-08', result: 'FAIL', factCode: 'SAME_GROUP_HELD' },
        ],
      },
    });
  });

  it('shows pending when both switches are on and no analysis is ready', async () => {
    const { service, getValue } = setup();
    getValue.mockResolvedValue('ON');
    await expect(service.forRequest(caller, 'request')).resolves.toMatchObject({
      analysis: { modelStatus: 'PENDING', provisional: true, analysisId: null },
    });
  });

  it('reads the analysis id from a queued row for the current step and provider', async () => {
    const { service, getValue, current } = setup();
    getValue.mockResolvedValue('ON');
    current.mockResolvedValue({ id: 'analysis-id', invocationId: null, status: 'PENDING', providerMode: 'SIMULATED' });
    await expect(service.forRequest(caller, 'request')).resolves.toMatchObject({
      analysis: { modelStatus: 'PENDING', provisional: true, analysisId: 'analysis-id', simulated: true },
    });
    expect(current).toHaveBeenCalledWith('REQUEST', 'request', ['step'], 'SIMULATED');
  });

  it.each([
    [true, 'NOT_STEP_HOLDER'],
    [false, 'NOT_FOUND'],
  ])('rejects a request outside the current assignment (exists %s)', async (exists, reason) => {
    const { service, requestExists, collect } = setup();
    collect.mockResolvedValue([]);
    requestExists.mockResolvedValue(exists);
    const action = service.forRequest(caller, 'request');
    await expect(action).rejects.toBeInstanceOf(DecisionAnalysisError);
    await expect(action).rejects.toMatchObject({ reason });
  });

  it('filters by severity before paging and reports a truncated scan', async () => {
    const { service, collect, openStepsPage } = setup();
    openStepsPage.mockResolvedValue({ items: [{ requestId: 'first' }, { requestId: 'next' }], total: 201 });
    collect.mockResolvedValue([
      { ...fixture, requestId: 'first' },
      { ...fixture, requestId: 'next', businessReason: 'Short' },
    ]);
    await expect(service.list(caller, { page: 1, pageSize: 1, levels: ['CONSIDER'] })).resolves.toMatchObject({
      items: [{ requestId: 'next', level: 'CONSIDER' }],
      pagination: { totalItems: 1 },
      truncated: true,
    });
    expect(openStepsPage).toHaveBeenCalledWith('employee', 0, 200);
  });

  it('reads the named group line and refuses a different employee', async () => {
    const { service, collect } = setup();
    const first = { ...fixture, subjectKind: 'GROUP', employeeId: 'member-a' };
    const second = { ...first, employeeId: 'member-b', businessReason: 'Short' };
    collect.mockResolvedValue([first, second]);
    await expect(service.forRequest(caller, 'request')).rejects.toMatchObject({ reason: 'EMPLOYEE_REQUIRED' });
    await expect(service.forRequest(caller, 'request', 'stranger')).rejects.toMatchObject({ reason: 'NOT_FOUND' });
    await expect(service.forRequest(caller, 'request', 'member-b')).resolves.toMatchObject({
      analysis: { employeeId: 'member-b', level: 'CONSIDER' },
    });
  });

  it('rejects an explicit employee on a personal Request', async () => {
    const { service } = setup();
    await expect(service.forRequest(caller, 'request', 'beneficiary')).rejects.toMatchObject({
      reason: 'UNEXPECTED_EMPLOYEE',
    });
  });

  it('reads a ticket request using the analysis of all ticket steps the caller holds', async () => {
    const { service, collect, current, ticketRequestIds, getValue } = setup();
    const requested = { ...fixture, ticketId: 'ticket' };
    const first = { ...requested, requestId: 'first', stepId: 'first-step' };
    collect.mockResolvedValueOnce([requested]).mockResolvedValueOnce([first, requested]);
    ticketRequestIds.mockResolvedValue([first.requestId, requested.requestId]);
    getValue.mockResolvedValue('ON');
    current.mockResolvedValue({ id: 'ticket-analysis', status: 'PENDING' });
    await expect(service.forRequest(caller, requested.requestId)).resolves.toMatchObject({
      analysis: { requestId: requested.requestId, stepId: requested.stepId, analysisId: 'ticket-analysis' },
    });
    expect(collect).toHaveBeenLastCalledWith(caller, [first.requestId, requested.requestId]);
    expect(current).toHaveBeenCalledWith('TICKET', 'ticket', [first.stepId, requested.stepId], 'SIMULATED');
  });

  it('VD-31 uses D18-S template question with byModel false even when model returned a suggestion', async () => {
    const collect = jest.fn().mockResolvedValue([
      {
        ...fixture,
        facts: [
          {
            code: 'SAME_GROUP_HELD',
            planId: 'plan-held',
            label: 'Figma',
            source: 'licensing',
            observedAt: '2026-12-18T00:00:00Z',
          },
          {
            code: 'EXISTING_UNUSED',
            planId: 'plan-held',
            label: 'Unused seat',
            source: 'optimization',
            observedAt: '2026-12-18T00:00:00Z',
          },
        ],
      },
    ]);
    const modelPort = {
      resolve: jest.fn().mockResolvedValue({
        analysisId: 'a-1',
        invocationId: 'i-1',
        modelStatus: 'DONE' as const,
        simulated: false,
        readings: new Map(),
        pairs: [],
        questions: [
          {
            requestId: 'request',
            findingCode: 'DUP_HELD_UNUSED',
            lineEmployeeId: null,
            text: 'Vì sao phòng đã hủy gói đang dùng?',
          },
        ],
      }),
      resolveRequests: jest.fn(),
    };
    const service = new DecisionAnalysisService(
      { collect } as unknown as AnalysisFactsService,
      {
        requestExists: jest.fn(),
        ticketRequestIds: jest.fn(),
        openStepsPage: jest.fn(),
      } as unknown as RequestsDecisionFactsApi,
      { getValue: jest.fn() } as unknown as OperatingParametersApi,
      { current: jest.fn() } as unknown as DecisionAnalysisReadRepo,
      modelPort,
    );

    const vi = await service.forRequest(caller, 'request', undefined, 'vi');
    expect(vi.analysis.questions).toContainEqual({
      findingCode: 'DUP_HELD_UNUSED',
      text: 'Quyền đang giữ đáp ứng được phần nào của công việc này?',
      byModel: false,
    });
    const en = await service.forRequest(caller, 'request', undefined, 'en');
    expect(en.analysis.questions).toContainEqual({
      findingCode: 'DUP_HELD_UNUSED',
      text: 'Which parts of this work can the current entitlement cover?',
      byModel: false,
    });
  });
});
