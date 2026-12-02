import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../../infrastructure/config/env-schema';
import type { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AccountRateLimiter } from '../../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import type { PurchaseInvoiceSigningRepo } from './purchase-invoice-signing.repo';
import { PurchaseInvoiceSigningService } from './purchase-invoice-signing.service';
import { CURRENT_SIGNING_STATEMENT_VERSION, SIGNING_STATEMENTS } from './signing-statement.policy';

const actor = {
  appUserId: 'acc-fin',
  employeeId: 'emp-fin',
  sessionId: 'sess-1',
  roles: ['FINANCE'],
} as unknown as AuthenticatedPrincipal;

const submittedInvoice = {
  id: 'inv-1',
  organizationId: 'org-1',
  state: 'SUBMITTED',
  submittedByEmployeeId: 'emp-it',
  number: 'INV-2026-01',
  netMinor: 500_000n,
};

function setup(
  overrides: {
    invoice?: typeof submittedInvoice | null;
    recent?: { createdAt: Date }[];
    quotaAllowed?: boolean;
  } = {},
) {
  const lock = jest.fn().mockResolvedValue(overrides.invoice === undefined ? submittedInvoice : overrides.invoice);
  const findRecentForInvoiceActor = jest.fn().mockResolvedValue(overrides.recent ?? []);
  const supersedeOpen = jest.fn().mockResolvedValue(undefined);
  const createChallenge = jest.fn<Promise<void>, [unknown, Record<string, unknown>]>().mockResolvedValue(undefined);
  const findLoginEmailOfEmployee = jest.fn().mockResolvedValue('finance@acme.vn');
  const enqueueEmail = jest
    .fn<Promise<{ id: string }>, [unknown, { payload: { code: string } }]>()
    .mockResolvedValue({ id: 'outbox-1' });
  const auditRecord = jest.fn<Promise<void>, [unknown, Record<string, unknown>]>().mockResolvedValue(undefined);
  const consume = jest
    .fn()
    .mockResolvedValue(
      overrides.quotaAllowed === false ? { allowed: false, retryAfterMs: 120_000 } : { allowed: true, retryAfterMs: 0 },
    );
  const runner = { run: jest.fn((fn: (tx: object) => Promise<unknown>) => fn({})) } as unknown as TransactionRunner;
  const service = new PurchaseInvoiceSigningService(
    runner,
    { lock } as unknown as PurchaseInvoiceRepo,
    { findRecentForInvoiceActor, supersedeOpen, createChallenge } as unknown as PurchaseInvoiceSigningRepo,
    { findLoginEmailOfEmployee } as unknown as IdentityAccessApi,
    { enqueueEmail } as unknown as NotificationsApi,
    { record: auditRecord } as unknown as AuditApi,
    { consume } as unknown as AccountRateLimiter,
    { get: () => 'test-pepper' } as unknown as ConfigService<EnvironmentVariables, true>,
  );
  return {
    service,
    lock,
    findRecentForInvoiceActor,
    supersedeOpen,
    createChallenge,
    enqueueEmail,
    auditRecord,
    consume,
  };
}

describe('PurchaseInvoiceSigningService', () => {
  it('refuses SAME_PERSON before writing outbox or challenge', async () => {
    const { service, enqueueEmail, createChallenge } = setup({
      invoice: { ...submittedInvoice, submittedByEmployeeId: actor.employeeId },
    });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({ reason: 'SAME_PERSON' });
    expect(enqueueEmail).not.toHaveBeenCalled();
    expect(createChallenge).not.toHaveBeenCalled();
  });

  it('enforces the 60s resend cooldown and 5/hour per-invoice limit with retryAfterSeconds', async () => {
    const now = Date.now();
    const cooldown = setup({ recent: [{ createdAt: new Date(now - 20_000) }] });
    await expect(cooldown.service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({
      reason: 'SIGNING_CODE_RATE_LIMITED',
      extra: { retryAfterSeconds: expect.any(Number) as number },
    });
    expect(cooldown.enqueueEmail).not.toHaveBeenCalled();

    const hourly = setup({
      recent: [
        { createdAt: new Date(now - 2 * 60_000) },
        { createdAt: new Date(now - 5 * 60_000) },
        { createdAt: new Date(now - 10 * 60_000) },
        { createdAt: new Date(now - 20 * 60_000) },
        { createdAt: new Date(now - 30 * 60_000) },
      ],
    });
    await expect(hourly.service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({
      reason: 'SIGNING_CODE_RATE_LIMITED',
      extra: { retryAfterSeconds: expect.any(Number) as number },
    });
  });

  it('supersedes open challenges, stores full sent_to, enqueues mail with actionTokenHash=null, and never leaks raw code to DB/Audit/response', async () => {
    const { service, supersedeOpen, createChallenge, enqueueEmail, auditRecord } = setup();
    const res = await service.issueChallenge(actor, 'inv-1');

    expect(supersedeOpen).toHaveBeenCalledTimes(1);
    expect(enqueueEmail).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        template: 'PURCHASE_INVOICE_SIGNING_CODE',
        recipient: 'finance@acme.vn',
        actionTokenHash: null,
      }),
    );
    const rawCode = enqueueEmail.mock.calls[0][1].payload.code;
    expect(rawCode).toMatch(/^\d{6}$/);

    const persisted = createChallenge.mock.calls[0][1];
    expect(persisted.sentTo).toBe('finance@acme.vn');
    expect(persisted.emailOutboxId).toBe('outbox-1');
    expect(JSON.stringify(persisted)).not.toContain(rawCode);
    expect(JSON.stringify(auditRecord.mock.calls[0][1])).not.toContain(rawCode);
    expect(JSON.stringify(res)).not.toContain(rawCode);
    expect(res.sentTo).toBe('fi***@acme.vn');
    expect(res.statement).toEqual({
      version: CURRENT_SIGNING_STATEMENT_VERSION,
      text: SIGNING_STATEMENTS[CURRENT_SIGNING_STATEMENT_VERSION],
    });
  });
});
