import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { AiServiceClients } from '../ai-service/ai-service-clients.service';
import {
  AiServiceContextRejectedError,
  AiServiceNotConfiguredError,
  AiServiceUnavailableError,
} from '../ai-service/ai-service.errors';
import { ProviderBreaker } from '../ai-service/provider-breaker.policy';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import type { AnalysisInvocationService } from './analysis-invocation.service';
import type { AnalysisWorkService } from './analysis-work.service';
import { AnalysisRunService, type InvoiceWorkConsumer } from './analysis-run.job';

const row = {
  id: 'analysis',
  stepId: 'step',
  fingerprint: 'fingerprint',
  providerMode: 'SIMULATED',
  subjectKind: 'REQUEST',
  subjectId: 'request',
};
const source = { work: { stepId: 'step', fingerprint: 'fingerprint' }, context: { wire: {} } };

function setup(rejection: unknown, invoices?: InvoiceWorkConsumer) {
  const claimNext = jest.fn().mockResolvedValue(row);
  const finish = jest.fn<Promise<boolean>, Parameters<AnalysisInvocationService['finish']>>().mockResolvedValue(true);
  const analyzeAccessRequest = jest.fn().mockRejectedValue(rejection);
  const service = new AnalysisRunService(
    { get: () => undefined } as unknown as ConfigService,
    { now: () => new Date('2026-12-01T00:00:00Z') },
    {
      mode: () => Promise.resolve('SIMULATED'),
      currentStep: () => Promise.resolve({}),
      prepare: () => Promise.resolve(source),
    } as unknown as AnalysisWorkService,
    { claimNext } as unknown as RequestAnalysisRepo,
    { admit: () => Promise.resolve('invocation'), finish } as unknown as AnalysisInvocationService,
    {
      forMode: () => ({ warmup: () => Promise.resolve(), analyzeAccessRequest }),
      timeoutMs: () => 120_000,
    } as unknown as AiServiceClients,
    invoices,
  );
  return { service, finish, claimNext };
}

function loopWith(values: Record<string, string | undefined>) {
  const service = new AnalysisRunService(
    { get: (key: string) => values[key] } as unknown as ConfigService,
    { now: () => new Date('2026-12-01T00:00:00Z') },
    {} as unknown as AnalysisWorkService,
    {} as unknown as RequestAnalysisRepo,
    {} as unknown as AnalysisInvocationService,
    {} as unknown as AiServiceClients,
  );
  const schedule = jest.spyOn(service as unknown as { schedule: (delay: number) => void }, 'schedule');
  schedule.mockImplementation(() => undefined);
  return { service, schedule };
}

describe('the background loop of the decision analysis is on by default', () => {
  it('schedules the loop in the test environment when AI_ANALYSIS_LOOP_ENABLED is not set', () => {
    const { service, schedule } = loopWith({ NODE_ENV: 'test' });
    service.onModuleInit();
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['0', 'the variable is 0'],
    ['false', 'the variable is false'],
  ])('does not schedule the loop when %s (%s)', (value) => {
    const { service, schedule } = loopWith({ NODE_ENV: 'test', AI_ANALYSIS_LOOP_ENABLED: value });
    service.onModuleInit();
    expect(schedule).not.toHaveBeenCalled();
  });

  it('schedules the loop in production when the variable is not set', () => {
    const { service, schedule } = loopWith({ NODE_ENV: 'production' });
    service.onModuleInit();
    expect(schedule).toHaveBeenCalledTimes(1);
  });
});

describe('decision analysis worker', () => {
  it('fails pending F4 readings on an open circuit without claiming analysis or calling the provider', async () => {
    const invoices = { runOnce: jest.fn(), runWithOpenCircuit: jest.fn().mockResolvedValue(false) };
    const { service, claimNext } = setup(new Error('unexpected provider call'), invoices);
    const allows = jest.spyOn(ProviderBreaker.prototype, 'allows').mockReturnValue('DENIED');
    try {
      await expect(service.runOnce()).resolves.toBe(false);
      expect(invoices.runWithOpenCircuit).toHaveBeenCalledTimes(1);
      expect(invoices.runOnce).not.toHaveBeenCalled();
      expect(claimNext).not.toHaveBeenCalled();
    } finally {
      allows.mockRestore();
    }
  });
  it.each([
    new AiServiceUnavailableError(401, 'UNAUTHORIZED'),
    new AiServiceUnavailableError(404, null),
    new AiServiceUnavailableError(200, null),
    new AiServiceNotConfiguredError(),
  ])('defers a configuration refusal without scheduling another attempt', async (providerError) => {
    const { service, finish } = setup(providerError);
    await expect(service.runOnce()).resolves.toBe(true);
    expect(finish.mock.calls[0][0]).toMatchObject({
      deferSeconds: 300,
      outcome: { status: 'FAILED', errorCode: 'AI.PROVIDER_UNAVAILABLE' },
    });
  });

  it('defers a transient database error as a backend failure', async () => {
    const { service, finish } = setup(new Error('Query read timeout'));
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await expect(service.runOnce()).resolves.toBe(true);
      expect(finish.mock.calls[0][0]).toMatchObject({
        deferSeconds: 30,
        outcome: { status: 'FAILED', errorCode: 'AI.INTERNAL_ERROR' },
      });
    } finally {
      error.mockRestore();
    }
  });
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

  it('VD-23 alternates invoice then analysis when both queues have work', async () => {
    const invoices = { runOnce: jest.fn().mockResolvedValue(true), runWithOpenCircuit: jest.fn() };
    const { service, claimNext } = setup(new AiServiceUnavailableError(503, 'BUSY'), invoices);

    await expect(service.runOnce()).resolves.toBe(true);
    expect(invoices.runOnce).toHaveBeenCalledTimes(1);
    expect(claimNext).not.toHaveBeenCalled();

    await expect(service.runOnce()).resolves.toBe(true);
    expect(claimNext).toHaveBeenCalledTimes(1);
    expect(invoices.runOnce).toHaveBeenCalledTimes(1);
  });

  it('VD-23b handles invoice on both turns when analysis queue is empty', async () => {
    const invoices = { runOnce: jest.fn().mockResolvedValue(true), runWithOpenCircuit: jest.fn() };
    const { service, claimNext } = setup(new Error('unexpected'), invoices);
    claimNext.mockResolvedValue(null);

    await expect(service.runOnce()).resolves.toBe(true);
    await expect(service.runOnce()).resolves.toBe(true);
    expect(invoices.runOnce).toHaveBeenCalledTimes(2);
    expect(claimNext).toHaveBeenCalledTimes(1);
  });
});
