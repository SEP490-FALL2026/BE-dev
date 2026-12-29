import { Test } from '@nestjs/testing';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetsApi, type CeilingDocumentPdf, type CeilingDocumentPdfLookup } from '../../budgets/public/budgets.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import {
  AiServiceContextRejectedError,
  AiServiceDocumentUnreadableError,
  AiServiceUnavailableError,
} from '../ai-service/ai-service.errors';
import { BREAKER_PAUSE_MS } from '../ai-service/provider-breaker.policy';
import { AiInvocationHistoryStore } from '../invocation/invocation-history-store.types';
import { AiDisabledError, AiProviderUnavailableError } from '../invocation/invocation.errors';
import { AiInvocationRepo } from '../invocation/invocation.repo';
import { ProviderModeService } from '../invocation/provider-mode.service';
import { CeilingDocumentReadingService } from './ceiling-document-reading.service';

const actor: AuthenticatedPrincipal = {
  subject: '00000000-0000-4000-8000-000000000001',
  appUserId: '00000000-0000-4000-8000-000000000001',
  employeeId: '00000000-0000-4000-8000-000000000002',
  sessionId: '00000000-0000-4000-8000-000000000003',
  roles: ['FINANCE'],
  directRoles: ['FINANCE'],
};
const ATTACHMENT_ID = '10000000-0000-4000-8000-000000000001';
const ORG_ID = '20000000-0000-4000-8000-000000000001';

describe('CeilingDocumentReadingService', () => {
  async function setup(overrides?: {
    lookup?: CeilingDocumentPdfLookup;
    readCeilingDecision?: jest.Mock;
    aiEnabled?: 'ON' | 'OFF';
    providerMode?: 'MODEL' | 'SIMULATED';
    isRunning?: boolean;
    configured?: boolean;
    quotaAllowed?: boolean;
  }) {
    const readCeilingDecision = overrides?.readCeilingDecision ?? jest.fn();
    const recordCeilingDocumentPdf = jest.fn<
      ReturnType<BudgetsApi['recordCeilingDocumentPdf']>,
      [number, string, CeilingDocumentPdf]
    >((_y, _id, part) => Promise.resolve({ status: 'OK', part }));
    const finish = jest.fn().mockResolvedValue(true);
    const consume = jest.fn().mockResolvedValue({
      allowed: overrides?.quotaAllowed ?? true,
      retryAfterMs: overrides?.quotaAllowed === false ? 5_000 : 0,
    });
    const defaultLookup: CeilingDocumentPdfLookup = {
      status: 'OK',
      handle: {
        cycleId: '30000000-0000-4000-8000-000000000001',
        attachmentId: ATTACHMENT_ID,
        organizationId: ORG_ID,
        mediaType: 'application/pdf',
        sizeBytes: 128,
        readBytes: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4\n2027 1,2 tỷ')),
      },
    };
    const budgets = {
      ceilingDocumentOf: jest.fn().mockResolvedValue(overrides?.lookup ?? defaultLookup),
      recordCeilingDocumentPdf,
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        CeilingDocumentReadingService,
        { provide: BudgetsApi, useValue: budgets },
        {
          provide: OperatingParametersApi,
          useValue: { getValue: jest.fn().mockResolvedValue(overrides?.aiEnabled ?? 'ON') },
        },
        {
          provide: ProviderModeService,
          useValue: { current: jest.fn().mockResolvedValue(overrides?.providerMode ?? 'SIMULATED') },
        },
        {
          provide: AiServiceClients,
          useValue: { forMode: () => ({ configured: () => overrides?.configured ?? true, readCeilingDecision }) },
        },
        {
          provide: AiInvocationRepo,
          useValue: {
            insertRunning: jest.fn().mockResolvedValue({ id: '40000000-0000-4000-8000-000000000001' }),
            finish,
            isRunning: jest.fn().mockResolvedValue(overrides?.isRunning ?? true),
          },
        },
        {
          provide: AiInvocationHistoryStore,
          useValue: {
            recordAdmitted: jest.fn().mockResolvedValue(undefined),
            recordAnswered: jest.fn().mockResolvedValue(undefined),
          },
        },
        { provide: TransactionRunner, useValue: { run: (fn: (tx: unknown) => Promise<unknown>) => fn({}) } },
        {
          provide: AccountRateLimiter,
          useValue: { consume },
        },
        { provide: AuditApi, useValue: { record: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    return {
      service: moduleRef.get(CeilingDocumentReadingService),
      budgets,
      recordCeilingDocumentPdf,
      readCeilingDecision,
      finish,
      consume,
    };
  }

  it('returns MISSING when no PDF is attached', async () => {
    const { service } = await setup({ lookup: { status: 'MISSING' } });
    await expect(service.check(actor, 2027)).resolves.toEqual({ status: 'MISSING' });
  });

  it('saves unreadable: true without calling AI when PDF exceeds 3 MiB', async () => {
    const readCeilingDecision = jest.fn();
    const { service, recordCeilingDocumentPdf } = await setup({
      readCeilingDecision,
      lookup: {
        status: 'OK',
        handle: {
          cycleId: '30000000-0000-4000-8000-000000000001',
          attachmentId: ATTACHMENT_ID,
          organizationId: ORG_ID,
          mediaType: 'application/pdf',
          sizeBytes: 3 * 1024 * 1024 + 1,
          readBytes: jest.fn(),
        },
      },
    });
    const result = await service.check(actor, 2027);
    expect(result).toMatchObject({ status: 'OK', part: { attachmentId: ATTACHMENT_ID, unreadable: true } });
    expect(readCeilingDecision).not.toHaveBeenCalled();
    expect(recordCeilingDocumentPdf).toHaveBeenCalledTimes(1);
  });

  it('saves unreadable: true on 422 DOCUMENT_UNREADABLE', async () => {
    const readCeilingDecision = jest.fn().mockRejectedValue(new AiServiceDocumentUnreadableError());
    const { service, recordCeilingDocumentPdf } = await setup({ readCeilingDecision });
    const result = await service.check(actor, 2027);
    expect(result).toMatchObject({ status: 'OK', part: { attachmentId: ATTACHMENT_ID, unreadable: true } });
    expect(recordCeilingDocumentPdf).toHaveBeenCalledTimes(1);
  });

  it('throws AiProviderUnavailableError and does not save on 503 BUSY', async () => {
    const readCeilingDecision = jest.fn().mockRejectedValue(new AiServiceUnavailableError(503, 'BUSY'));
    const { service, recordCeilingDocumentPdf } = await setup({ readCeilingDecision });
    await expect(service.check(actor, 2027)).rejects.toThrow(AiProviderUnavailableError);
    expect(recordCeilingDocumentPdf).not.toHaveBeenCalled();
  });

  it('C-X4 throws AiDisabledError when AI_ENABLED is OFF without calling ceilingDocumentOf or client', async () => {
    const readCeilingDecision = jest.fn();
    const { service, budgets } = await setup({ aiEnabled: 'OFF', readCeilingDecision });
    await expect(service.check(actor, 2027)).rejects.toThrow(AiDisabledError);
    expect(budgets.ceilingDocumentOf).not.toHaveBeenCalled();
    expect(readCeilingDecision).not.toHaveBeenCalled();
  });

  it('VD-17 releases trial permit when early return happens on cycle missing PDF', async () => {
    const okResponse = {
      contractVersion: '2',
      invocationId: '40000000-0000-4000-8000-000000000001',
      modelId: 'm',
      modelRevision: 'r',
      promptVersion: 'p',
      schemaVersion: 'ceil-schema-v1',
      promptText: 'prompt',
      rawResponse: '{}',
      parseStatus: 'OK',
      usage: { promptTokens: 1, completionTokens: 1 },
      latencyMs: 10,
      textSource: 'PDF_TEXT',
      sourceText: 'Trần ngân sách năm 2027 là 1,2 tỷ đồng',
      parsed: { year: { text: '2027' }, ceilingAmount: { text: '1,2 tỷ' }, signedOn: null },
    };
    const readCeilingDecision = jest.fn().mockRejectedValue(new AiServiceUnavailableError(503, 'BUSY'));
    const { service, budgets } = await setup({ providerMode: 'MODEL', readCeilingDecision });
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    try {
      for (let i = 0; i < 5; i += 1) {
        await expect(service.check(actor, 2027)).rejects.toThrow(AiProviderUnavailableError);
      }
      nowSpy.mockReturnValue(1_000 + BREAKER_PAUSE_MS + 1);
      readCeilingDecision.mockReset().mockResolvedValue(okResponse);
      const validLookup = (await budgets.ceilingDocumentOf(2027)) as CeilingDocumentPdfLookup;
      budgets.ceilingDocumentOf.mockResolvedValueOnce({ status: 'MISSING' }).mockResolvedValueOnce(validLookup);

      await expect(service.check(actor, 2027)).resolves.toEqual({ status: 'MISSING' });
      const next = await service.check(actor, 2027);
      expect(next.status).toBe('OK');
      expect(readCeilingDecision).toHaveBeenCalledTimes(1);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('VD-17b releases trial permit when provider rejects with 413', async () => {
    const okResponse = {
      contractVersion: '2',
      invocationId: '40000000-0000-4000-8000-000000000001',
      modelId: 'm',
      modelRevision: 'r',
      promptVersion: 'p',
      schemaVersion: 'ceil-schema-v1',
      promptText: 'prompt',
      rawResponse: '{}',
      parseStatus: 'OK',
      usage: { promptTokens: 1, completionTokens: 1 },
      latencyMs: 10,
      textSource: 'PDF_TEXT',
      sourceText: 'Trần ngân sách năm 2027 là 1,2 tỷ đồng',
      parsed: { year: { text: '2027' }, ceilingAmount: { text: '1,2 tỷ' }, signedOn: null },
    };
    const readCeilingDecision = jest.fn().mockRejectedValue(new AiServiceUnavailableError(503, 'BUSY'));
    const { service } = await setup({ providerMode: 'MODEL', readCeilingDecision });
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    try {
      for (let i = 0; i < 5; i += 1) {
        await expect(service.check(actor, 2027)).rejects.toThrow(AiProviderUnavailableError);
      }
      nowSpy.mockReturnValue(1_000 + BREAKER_PAUSE_MS + 1);
      readCeilingDecision
        .mockReset()
        .mockRejectedValueOnce(new AiServiceContextRejectedError(413, 'CONTEXT_TOO_LARGE'))
        .mockResolvedValueOnce(okResponse);

      await expect(service.check(actor, 2027)).rejects.toThrow(AiProviderUnavailableError);
      const next = await service.check(actor, 2027);
      expect(next.status).toBe('OK');
      expect(readCeilingDecision).toHaveBeenCalledTimes(2);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('VD-K4 checks cycle existence before AI availability and rate limit without consuming quota', async () => {
    const { service, consume } = await setup({
      lookup: { status: 'CYCLE_NOT_FOUND' },
      configured: false,
      quotaAllowed: false,
    });
    await expect(service.check(actor, 2099)).resolves.toEqual({ status: 'CYCLE_NOT_FOUND' });
    expect(consume).not.toHaveBeenCalled();
  });

  it('VD-K9 records BUDGET.CYCLE_YEAR_PAST in invocation history when year expires mid-read (both ok and unreadable)', async () => {
    const okResponse = {
      contractVersion: '2',
      invocationId: '40000000-0000-4000-8000-000000000001',
      modelId: 'm',
      modelRevision: 'r',
      promptVersion: 'p',
      schemaVersion: 'ceil-schema-v1',
      promptText: 'prompt',
      rawResponse: '{}',
      parseStatus: 'OK',
      usage: { promptTokens: 1, completionTokens: 1 },
      latencyMs: 10,
      textSource: 'PDF_TEXT',
      sourceText: 'Trần ngân sách năm 2027 là 1,2 tỷ đồng',
      parsed: { year: { text: '2027' }, ceilingAmount: { text: '1,2 tỷ' }, signedOn: null },
    };
    const okRun = await setup({ readCeilingDecision: jest.fn().mockResolvedValue(okResponse) });
    okRun.recordCeilingDocumentPdf.mockResolvedValueOnce({ status: 'YEAR_PAST' });
    await expect(okRun.service.check(actor, 2027)).resolves.toEqual({ status: 'YEAR_PAST' });
    expect(okRun.finish).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      expect.objectContaining({ status: 'FAILED', errorCode: 'BUDGET.CYCLE_YEAR_PAST' }),
      expect.any(Date),
    );

    const badRun = await setup({
      readCeilingDecision: jest.fn().mockRejectedValue(new AiServiceDocumentUnreadableError()),
    });
    badRun.recordCeilingDocumentPdf.mockResolvedValueOnce({ status: 'YEAR_PAST' });
    await expect(badRun.service.check(actor, 2027)).resolves.toEqual({ status: 'YEAR_PAST' });
    expect(badRun.finish).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      expect.objectContaining({ status: 'FAILED', errorCode: 'BUDGET.CYCLE_YEAR_PAST' }),
      expect.any(Date),
    );
  });
});
