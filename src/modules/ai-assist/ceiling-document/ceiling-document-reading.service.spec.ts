import { Test } from '@nestjs/testing';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetsApi, type CeilingDocumentPdf, type CeilingDocumentPdfLookup } from '../../budgets/public/budgets.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { AiServiceClients } from '../ai-service/ai-service-clients.service';
import { AiServiceDocumentUnreadableError, AiServiceUnavailableError } from '../ai-service/ai-service.errors';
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
  }) {
    const readCeilingDecision = overrides?.readCeilingDecision ?? jest.fn();
    const recordCeilingDocumentPdf = jest.fn((_y: number, _id: string, part: CeilingDocumentPdf) =>
      Promise.resolve({ status: 'OK' as const, part }),
    );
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
        { provide: ProviderModeService, useValue: { current: jest.fn().mockResolvedValue('SIMULATED') } },
        {
          provide: AiServiceClients,
          useValue: { forMode: () => ({ configured: () => true, readCeilingDecision }) },
        },
        {
          provide: AiInvocationRepo,
          useValue: {
            insertRunning: jest.fn().mockResolvedValue({ id: '40000000-0000-4000-8000-000000000001' }),
            finish: jest.fn().mockResolvedValue(undefined),
          },
        },
        { provide: AiInvocationHistoryStore, useValue: { recordAdmitted: jest.fn().mockResolvedValue(undefined) } },
        { provide: TransactionRunner, useValue: { run: (fn: (tx: unknown) => Promise<unknown>) => fn({}) } },
        {
          provide: AccountRateLimiter,
          useValue: { consume: jest.fn().mockResolvedValue({ allowed: true, retryAfterMs: 0 }) },
        },
        { provide: AuditApi, useValue: { record: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    return {
      service: moduleRef.get(CeilingDocumentReadingService),
      budgets,
      recordCeilingDocumentPdf,
      readCeilingDecision,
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
});
