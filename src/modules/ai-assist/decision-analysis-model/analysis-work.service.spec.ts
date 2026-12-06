import type { DecisionAnalysisInputsService } from '../decision-analysis/decision-analysis-inputs.service';
import type { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import type { ProviderModeService } from '../invocation/provider-mode.service';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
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
function setup(rows: (Omit<typeof source, 'ticketId'> & { ticketId: string | null })[] = [source]) {
  const ticketRequestIds = jest.fn();
  const latestFailed = jest.fn().mockResolvedValue(null);
  const insertPending = jest.fn().mockResolvedValue({ id: 'work' });
  const getValue = jest.fn().mockResolvedValue('ON');
  const configured = jest.fn().mockReturnValue(true);
  const service = new AnalysisWorkService(
    { getValue } as unknown as OperatingParametersApi,
    { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    { collect: jest.fn().mockResolvedValue(rows) } as unknown as DecisionAnalysisInputsService,
    { ticketRequestIds } as unknown as RequestsDecisionFactsApi,
    { latestFailed, insertPending } as unknown as RequestAnalysisRepo,
    { forMode: () => ({ configured }) } as unknown as AiServiceClients,
  );
  return { service, configured, getValue, latestFailed, insertPending, ticketRequestIds };
}

describe('analysis work admission', () => {
  it('treats an unconfigured MODEL as disabled without queueing or falling back', async () => {
    const { service, configured, insertPending } = setup();
    configured.mockReturnValue(false);
    await expect(service.mode()).resolves.toBeNull();
    await expect(service.enqueueStep(step as Parameters<typeof service.enqueueStep>[0])).resolves.toBeNull();
    expect(insertPending).not.toHaveBeenCalled();
  });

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

  it('anchors a ticket on the first held position even when a later step triggers admission', async () => {
    const first = { ...source, ticketId: 'ticket' };
    const second = { ...first, requestId: 'second', stepId: 'later' };
    const { service, insertPending, ticketRequestIds } = setup([first, second]);
    ticketRequestIds.mockResolvedValue(['unheld', first.requestId, second.requestId]);
    await service.enqueueStep({
      ...step,
      requestId: second.requestId,
      stepId: second.stepId,
      ticketId: 'ticket',
    } as Parameters<typeof service.enqueueStep>[0]);
    expect(insertPending).toHaveBeenCalledWith(
      expect.objectContaining({ subjectKind: 'TICKET', stepId: first.stepId }),
    );
  });
});
