import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../../infrastructure/config/env-schema';
import type { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningMailService } from './purchase-invoice-signing-mail.service';
import type { PurchaseInvoiceSigningRepo } from './purchase-invoice-signing.repo';
import { PurchaseInvoiceSigningService } from './purchase-invoice-signing.service';
import { Prisma } from '../../../../generated/prisma/client';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { PurchaseInvoiceRow } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningVerifyService } from './purchase-invoice-verify-signing.service';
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
  vendorId: 'vendor-1',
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
    vendorName?: string | null;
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
  const getVendorName = jest
    .fn()
    .mockResolvedValue(overrides.vendorName === undefined ? 'Vendor Demo' : overrides.vendorName);
  const getOrganization = jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' });
  const txObj = {};
  const runner = { run: jest.fn((fn: (tx: object) => Promise<unknown>) => fn(txObj)) } as unknown as TransactionRunner;
  const signingMail = new PurchaseInvoiceSigningMailService(
    { enqueueEmail } as unknown as NotificationsApi,
    { getVendorName } as unknown as CatalogApi,
    { getOrganization } as unknown as OrganizationReadApi,
  );
  const service = new PurchaseInvoiceSigningService(
    runner,
    { lock } as unknown as PurchaseInvoiceRepo,
    { findRecentForInvoiceActor, supersedeOpen, createChallenge } as unknown as PurchaseInvoiceSigningRepo,
    { findLoginEmailOfEmployee } as unknown as IdentityAccessApi,
    signingMail,
    { record: auditRecord } as unknown as AuditApi,
    { consume },
    { get: () => 'test-pepper' } as unknown as ConfigService<EnvironmentVariables, true>,
  );
  return {
    service,
    txObj,
    lock,
    findRecentForInvoiceActor,
    supersedeOpen,
    createChallenge,
    enqueueEmail,
    auditRecord,
    consume,
    getVendorName,
    getOrganization,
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
    expect(cooldown.consume).not.toHaveBeenCalled();
    expect(cooldown.createChallenge).not.toHaveBeenCalled();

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
    expect(hourly.consume).not.toHaveBeenCalled();
    expect(hourly.createChallenge).not.toHaveBeenCalled();
    expect(hourly.enqueueEmail).not.toHaveBeenCalled();
  });

  it('refuses an exhausted account quota after invoice limits without creating or mailing a challenge', async () => {
    const { service, consume, findRecentForInvoiceActor, createChallenge, enqueueEmail, supersedeOpen } = setup({
      quotaAllowed: false,
    });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({
      reason: 'SIGNING_CODE_RATE_LIMITED',
      extra: { retryAfterSeconds: 120 },
    });
    expect(findRecentForInvoiceActor).toHaveBeenCalledTimes(1);
    expect(consume).toHaveBeenCalledWith({
      bucket: 'purchase-invoice-signing-code',
      appUserId: actor.appUserId,
      limit: 20,
      windowMs: 3_600_000,
    });
    expect(findRecentForInvoiceActor.mock.invocationCallOrder[0]).toBeLessThan(consume.mock.invocationCallOrder[0]);
    expect(createChallenge).not.toHaveBeenCalled();
    expect(enqueueEmail).not.toHaveBeenCalled();
    expect(supersedeOpen).not.toHaveBeenCalled();
  });

  it.each([
    [null, 'NOT_FOUND'],
    [{ ...submittedInvoice, state: 'DRAFT' }, 'NOT_SUBMITTED'],
    [{ ...submittedInvoice, submittedByEmployeeId: actor.employeeId }, 'SAME_PERSON'],
  ])('preserves invoice refusal %s before consuming an exhausted account quota', async (invoice, reason) => {
    const { service, consume, createChallenge, enqueueEmail } = setup({ invoice, quotaAllowed: false });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({ reason });
    expect(consume).not.toHaveBeenCalled();
    expect(createChallenge).not.toHaveBeenCalled();
    expect(enqueueEmail).not.toHaveBeenCalled();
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

  it('includes vendorName and exchangeSummary in signing code and signed receipt email payloads (M-6)', async () => {
    const { service, enqueueEmail, getVendorName, txObj } = setup({
      vendorName: 'Microsoft Vietnam',
    });

    await service.issueChallenge(actor, 'inv-1');
    expect(getVendorName).toHaveBeenCalledWith('vendor-1', txObj);
    expect(enqueueEmail.mock.calls[0][1].payload).toMatchObject({
      vendorName: 'Microsoft Vietnam',
      timeZone: 'Asia/Ho_Chi_Minh',
    });

    const verifyGetVendorName = jest.fn().mockResolvedValue('Microsoft Vietnam');
    const catalog = { getVendorName: verifyGetVendorName } as unknown as CatalogApi;
    const receiptEnqueue = jest.fn().mockResolvedValue({ id: 'outbox-2' });
    const verifyTx = {} as never;
    const verifyService = new PurchaseInvoiceSigningVerifyService(
      {
        createDecisionRecord: jest.fn().mockResolvedValue({ id: 'dec-1' }),
        markConsumed: jest.fn().mockResolvedValue(undefined),
        findExchangeRecord: jest.fn().mockResolvedValue({
          currency: 'USD',
          rate: new Prisma.Decimal('26350'),
          rateDate: new Date(Date.UTC(2026, 11, 1)),
          source: 'RATE_TABLE',
          cardFeeBp: 250,
        }),
      } as unknown as PurchaseInvoiceSigningRepo,
      {
        getEmployee: jest.fn().mockResolvedValue({ fullName: 'Tran Thi Hoa', employeeCode: 'NV-FIN1' }),
        getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
      } as unknown as OrganizationReadApi,
      { findLoginEmailOfEmployee: jest.fn().mockResolvedValue('it@acme.vn') } as unknown as IdentityAccessApi,
      { enqueueEmail: receiptEnqueue } as unknown as NotificationsApi,
      { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditApi,
      { get: () => 'test-pepper' } as unknown as ConfigService<EnvironmentVariables, true>,
      catalog,
    );

    await verifyService.recordConfirmedDecision(
      verifyTx,
      actor,
      {
        id: 'inv-1',
        organizationId: 'org-1',
        vendorId: 'vendor-1',
        number: 'INV-2026-01',
        netMinor: 2_635_000n,
        submittedByEmployeeId: 'emp-it',
      } as unknown as PurchaseInvoiceRow,
      { id: 'chal-1', statementVersion: CURRENT_SIGNING_STATEMENT_VERSION, sentTo: 'finance@acme.vn' },
      new Date('2026-12-02T10:00:00Z'),
    );

    expect(verifyGetVendorName).toHaveBeenCalledWith('vendor-1', verifyTx);
    expect(receiptEnqueue).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        template: 'PURCHASE_INVOICE_SIGNED_RECEIPT',
        payload: expect.objectContaining({
          vendorName: 'Microsoft Vietnam',
          exchangeSummary: 'USD 26350 (2026-12-01, RATE_TABLE, +2.50%)',
          timeZone: 'Asia/Ho_Chi_Minh',
        }) as Record<string, unknown>,
      }),
    );
  });
});
