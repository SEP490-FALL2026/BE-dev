import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { AiServiceContextRejectedError } from '../ai-service/ai-service.errors';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import type { AnalysisInvocationService } from './analysis-invocation.service';
import type { AnalysisWorkService } from './analysis-work.service';
import { AnalysisRunService } from './analysis-run.service';

const row = {
  id: 'analysis',
  stepId: 'step',
  fingerprint: 'fingerprint',
  providerMode: 'SIMULATED',
  subjectKind: 'REQUEST',
  subjectId: 'request',
};
const source = { work: { stepId: 'step', fingerprint: 'fingerprint' }, context: { wire: {} } };

function setup(rejection: unknown) {
  const finish = jest.fn().mockResolvedValue(true);
  const analyzeAccessRequest = jest.fn().mockRejectedValue(rejection);
  const service = new AnalysisRunService(
    { get: () => undefined } as unknown as ConfigService,
    { now: () => new Date('2026-12-01T00:00:00Z') },
    {
      mode: () => Promise.resolve('SIMULATED'),
      currentStep: () => Promise.resolve({}),
      prepare: () => Promise.resolve(source),
    } as unknown as AnalysisWorkService,
    { claimNext: () => Promise.resolve(row) } as unknown as RequestAnalysisRepo,
    { admit: () => Promise.resolve('invocation'), finish } as unknown as AnalysisInvocationService,
    { forMode: () => ({ warmup: () => Promise.resolve(), analyzeAccessRequest }) } as unknown as AiServiceClients,
  );
  return { service, finish };
}

describe('decision analysis worker', () => {
  it('ends a call the service refused as a rejected context with AI.INTERNAL_ERROR and logs an operator line, not an Error object', async () => {
    const { service, finish } = setup(new AiServiceContextRejectedError(413, 'CONTEXT_TOO_LARGE'));
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await expect(service.runOnce()).resolves.toBe(true);
      const input = (finish.mock.calls[0] as [{ outcome: unknown; readings: unknown }])[0];
      expect(input.outcome).toMatchObject({ status: 'FAILED', errorCode: 'AI.INTERNAL_ERROR' });
      expect(input.readings).toBeNull();
      expect(error).toHaveBeenCalledTimes(1);
      const [line, trace] = error.mock.calls[0] as [unknown, unknown];
      expect(line).toEqual(expect.stringContaining('status=413 code=CONTEXT_TOO_LARGE'));
      expect(line).toEqual(expect.stringContaining('AiServiceContextRejectedError'));
      expect(trace === undefined || typeof trace === 'string').toBe(true);
    } finally {
      error.mockRestore();
    }
  });
});
