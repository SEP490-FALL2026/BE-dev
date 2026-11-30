import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import type { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import type { AnalysisRunService } from './analysis-run.service';
import type { AnalysisWorkService } from './analysis-work.service';
import { AnalysisModelViewService } from './analysis-model-view.service';

describe('the model result of a group', () => {
  it('maps the readings to the employee who supplied the fact', async () => {
    const first = { subjectKind: 'GROUP', stepId: 'step', requestId: 'group', employeeId: 'a' } as AnalysisFacts;
    const second = { ...first, employeeId: 'b' };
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
        ],
        questions: [],
        pairs: [],
      },
    };
    const view = new AnalysisModelViewService(
      { openAnalysisStep: jest.fn().mockResolvedValue(step) } as unknown as RequestsDecisionFactsApi,
      {
        mode: jest.fn().mockResolvedValue('MODEL'),
        prepare: jest.fn().mockResolvedValue({ work: {} }),
      } as unknown as AnalysisWorkService,
      { findLive: jest.fn().mockResolvedValue(record) } as unknown as RequestAnalysisRepo,
      {} as AnalysisRunService,
    );
    const model = await view.resolve('GROUP', first.requestId, [first, second]);
    expect(model.readings.get('group:a')).toMatchObject({ reason: 'STATES_TASK', facts: [] });
    expect(model.readings.get('group:b')).toMatchObject({
      facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'SILENT' }],
    });
  });
});
