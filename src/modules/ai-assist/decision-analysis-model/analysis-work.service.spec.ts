import type { DecisionAnalysisInputsService } from '../decision-analysis/decision-analysis-inputs.service';
import type { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import type { ProviderModeService } from '../invocation/provider-mode.service';
import { AnalysisWorkService } from './analysis-work.service';

const step = {
  stepId: 'step',
  requestId: 'request',
  organizationId: 'org',
  stepKind: 'NEED',
  assigneeEmployeeId: 'employee',
  assigneeAppUserId: 'account',
  ticketId: null,
  isGroup: false,
  assignedAt: null,
};
const source = {
  requestId: 'request',
  stepId: 'step',
  ticketId: null,
  role: 'NEED',
  employeeId: 'employee',
  subjectKind: 'REQUEST',
  planId: 'plan',
  planName: 'Plan',
  softwareName: 'App',
  businessReason: 'Prepare the monthly reporting',
  replyNote: null,
  quantity: 1,
  facts: [],
  policyChecks: [],
};
function setup() {
  const latestFailed = jest.fn().mockResolvedValue(null);
  const insertPending = jest.fn().mockResolvedValue({ id: 'work' });
  const getValue = jest.fn().mockResolvedValue('ON');
  const service = new AnalysisWorkService(
    { getValue } as unknown as OperatingParametersApi,
    { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    { collect: jest.fn().mockResolvedValue([source]) } as unknown as DecisionAnalysisInputsService,
    {} as RequestsDecisionFactsApi,
    { latestFailed, insertPending } as unknown as RequestAnalysisRepo,
  );
  return { service, getValue, latestFailed, insertPending };
}

describe('analysis work admission', () => {
  it('does not queue work while a switch is off', async () => {
    const { service, getValue, insertPending } = setup();
    getValue.mockResolvedValue('OFF');
    await service.enqueueStep(step as Parameters<typeof service.enqueueStep>[0]);
    expect(insertPending).not.toHaveBeenCalled();
  });

  it('retries a transient failure once and does not enqueue after the second failure', async () => {
    const { service, latestFailed, insertPending } = setup();
    latestFailed.mockResolvedValueOnce({ attempt: 1, errorCode: 'AI.PROVIDER_TIMEOUT' });
    await service.enqueueStep(step as Parameters<typeof service.enqueueStep>[0]);
    expect(insertPending).toHaveBeenCalledWith(
      expect.objectContaining({
        subjectId: 'request',
        subjectKind: 'REQUEST',
        attempt: 2,
        providerMode: 'MODEL',
      }),
    );
    latestFailed.mockResolvedValueOnce({ attempt: 2, errorCode: 'AI.PROVIDER_TIMEOUT' });
    await service.enqueueStep(step as Parameters<typeof service.enqueueStep>[0]);
    expect(insertPending).toHaveBeenCalledTimes(1);
  });
});
