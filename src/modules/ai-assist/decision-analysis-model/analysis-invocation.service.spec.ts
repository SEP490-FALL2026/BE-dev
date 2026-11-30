import { Logger } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { AiInvocationHistoryStore } from '../invocation/invocation-history-store.types';
import type { AiInvocationRepo } from '../invocation/invocation.repo';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import { AnalysisInvocationService } from './analysis-invocation.service';
import type { AnalysisWorkService } from './analysis-work.service';

describe('analysis invocation admission', () => {
  it.each([
    { modelName: 'AiInvocation' },
    { target: 'ai_invocations_active_per_revision' },
    { target: ['ai_invocations_active_per_revision'] },
  ])('ends the claim if insertRunning hits P2002 on AiInvocation (%j)', async (meta) => {
    const error = new Prisma.PrismaClientKnownRequestError('unique violation', {
      code: 'P2002',
      clientVersion: 'test',
      meta,
    });
    const finish = jest.fn().mockResolvedValue(true);
    const insertRunning = jest.fn().mockRejectedValue(error);
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const service = new AnalysisInvocationService(
      { run: async (callback: (tx: object) => Promise<unknown>) => callback({}) } as TransactionRunner,
      { insertRunning } as unknown as AiInvocationRepo,
      {} as AiInvocationHistoryStore,
      {} as AuditApi,
      { finish } as unknown as RequestAnalysisRepo,
      {} as AnalysisWorkService,
    );
    const row = {
      id: 'analysis-row',
      subjectKind: 'TICKET',
      subjectId: 'ticket',
      fingerprint: 'fingerprint',
      attempt: 1,
    } as Parameters<typeof service.admit>[0];
    const source = { holder: { appUserId: 'account', employeeId: 'employee' } } as Parameters<typeof service.admit>[1];
    try {
      await expect(service.admit(row, source, new Date())).resolves.toBeNull();
      expect(insertRunning).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ sourceRevision: 'TICKET:ticket:fingerprint:analysis-row' }),
      );
      expect(finish).toHaveBeenCalledWith(row.id, {
        status: 'FAILED',
        readings: null,
        errorCode: 'AI.INTERNAL_ERROR',
      });
      expect(log).toHaveBeenCalledWith(expect.stringContaining('code=P2002'), expect.any(String));
      expect(log.mock.calls[0][0]).not.toContain(error.message);
    } finally {
      log.mockRestore();
    }
  });

  it.each([
    { modelName: 'DecisionAnalysisFeedback', target: 'decision_analysis_feedback_pkey' },
    { target: 'ai_invocations_active_per_revision_archive' },
    { target: 'unrelated_constraint', detail: 'ai_invocations_active_per_revision' },
    undefined,
  ])('propagates a P2002 without an AiInvocation match (%j)', async (meta) => {
    const error = new Prisma.PrismaClientKnownRequestError('unrelated unique violation', {
      code: 'P2002',
      clientVersion: 'test',
      meta,
    });
    const finish = jest.fn();
    const service = new AnalysisInvocationService(
      { run: () => Promise.reject(error) } as unknown as TransactionRunner,
      {} as AiInvocationRepo,
      {} as AiInvocationHistoryStore,
      {} as AuditApi,
      { finish } as unknown as RequestAnalysisRepo,
      {} as AnalysisWorkService,
    );
    const row = { id: 'analysis-row' } as Parameters<typeof service.admit>[0];
    const source = {} as Parameters<typeof service.admit>[1];
    await expect(service.admit(row, source, new Date())).rejects.toBe(error);
    expect(finish).not.toHaveBeenCalled();
  });
});
