import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import type { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import type { AnalysisRunService } from './analysis-run.job';
import type { AnalysisWorkService } from './analysis-work.service';
import { AnalysisModelViewService } from './analysis-model-view.service';

describe('the model result of a group', () => {
  it('maps the readings to the employee who supplied the fact', async () => {
    const first = { subjectKind: 'GROUP', stepId: 'step', requestId: 'group', employeeId: 'a' } as AnalysisFacts;
    const second = { ...first, employeeId: 'b' };
    const unread = { ...first, employeeId: 'beyond-cap' };
    const step = { stepId: first.stepId, assignedAt: null };
    const record = {
      id: 'analysis',
      invocationId: 'invocation',
      stepId: first.stepId,
      status: 'DONE',
      providerMode: 'MODEL',
      readings: {
        tasks: [{ requestId: 'group', lineEmployeeId: 'a', purpose: 'STATES_TASK' }],
        relations: [
          { requestId: 'group', lineEmployeeId: 'b', factCode: 'SAME_GROUP_HELD', relation: 'SILENT', quote: null },
          {
            requestId: 'group',
            lineEmployeeId: unread.employeeId,
            factCode: 'SAME_GROUP_HELD',
            relation: 'CONTRADICTS',
            quote: 'chưa dùng công cụ thiết kế nào',
            deterministic: true,
          },
        ],
        questions: [],
        pairs: [],
      },
    };
    const view = new AnalysisModelViewService(
      { openAnalysisStep: jest.fn().mockResolvedValue(step) } as unknown as RequestsDecisionFactsApi,
      {
        mode: jest.fn().mockResolvedValue('MODEL'),
        prepare: jest.fn().mockResolvedValue({ work: { stepId: first.stepId }, facts: [first, second, unread] }),
      } as unknown as AnalysisWorkService,
      { findLive: jest.fn().mockResolvedValue(record) } as unknown as RequestAnalysisRepo,
      {} as AnalysisRunService,
    );
    const model = await view.resolve('GROUP', first.requestId, [first, second, unread]);
    expect(model.readings.has('group:beyond-cap')).toBe(false);
    expect(model.readings.get('group:a')).toMatchObject({ reason: 'STATES_TASK', facts: [] });
    expect(model.readings.get('group:b')).toMatchObject({
      facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'SILENT' }],
    });
  });

  it('resolves paged ticket items through a single ticket view', async () => {
    const first = {
      subjectKind: 'REQUEST',
      requestId: 'first',
      stepId: 'first-step',
      ticketId: 'ticket',
    } as AnalysisFacts;
    const second = { ...first, requestId: 'second', stepId: 'second-step' };
    const prepare = jest
      .fn()
      .mockResolvedValue({ work: { subjectKind: 'TICKET', stepId: first.stepId }, facts: [first, second] });
    const findLiveFor = jest.fn().mockResolvedValue([]);
    const findLive = jest.fn().mockResolvedValue({ id: 'ticket-analysis', stepId: first.stepId, status: 'PENDING' });
    const view = new AnalysisModelViewService(
      {
        openAnalysisStep: jest.fn().mockResolvedValue({ stepId: first.stepId, assignedAt: null }),
      } as unknown as RequestsDecisionFactsApi,
      { mode: jest.fn().mockResolvedValue('MODEL'), prepare } as unknown as AnalysisWorkService,
      { findLiveFor, findLive } as unknown as RequestAnalysisRepo,
      { wake: jest.fn() } as unknown as AnalysisRunService,
    );
    const models = await view.resolveRequests([first, second]);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledWith(
      expect.objectContaining({ stepId: first.stepId }),
      'MODEL',
      { kind: 'TICKET', id: 'ticket' },
      undefined,
    );
    expect(findLiveFor).not.toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ subjectKind: 'REQUEST' })]),
    );
    expect(models.get(first.requestId)?.analysisId).toBe('ticket-analysis');
    expect(models.get(second.requestId)?.analysisId).toBe('ticket-analysis');
  });

  it('resolves at most four tickets concurrently and returns a result for every item', async () => {
    const facts = Array.from(
      { length: 9 },
      (_, index) =>
        ({
          subjectKind: 'REQUEST',
          requestId: `request-${index}`,
          stepId: `step-${index}`,
          ticketId: `ticket-${index}`,
        }) as AnalysisFacts,
    );
    let active = 0;
    let peak = 0;
    const openAnalysisStep = jest.fn(async (stepId: string) => {
      active += 1;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active -= 1;
      return { stepId, assignedAt: null };
    });
    const prepare = jest.fn().mockResolvedValue(null);
    const view = new AnalysisModelViewService(
      { openAnalysisStep } as unknown as RequestsDecisionFactsApi,
      { mode: jest.fn().mockResolvedValue('MODEL'), prepare } as unknown as AnalysisWorkService,
      { findLiveFor: jest.fn().mockResolvedValue([]) } as unknown as RequestAnalysisRepo,
      {} as AnalysisRunService,
    );
    const models = await view.resolveRequests(facts);
    expect(peak).toBe(4);
    expect(models.size).toBe(facts.length);
  });
});
