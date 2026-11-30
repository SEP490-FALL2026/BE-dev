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
  it('uses the analysis row ID for revision and ends the claim if insertRunning hits P2002', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('unique violation', {
      code: 'P2002',
      clientVersion: 'test',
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
      expect(finish).toHaveBeenCalledWith(row.id, { status: 'FAILED', readings: null, errorCode: 'AI.INTERNAL_ERROR' });
      expect(log).toHaveBeenCalledWith(expect.any(String), error);
    } finally {
      log.mockRestore();
    }
  });
});
