import { ConfirmationStoreUnavailableError } from '../../../../infrastructure/confirmation-code/confirmation-code-store.port';
import type { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import { ConfirmationRefusedError } from '../../../identity-access/public/confirmation.errors';
import type { IssueConfirmationInput } from '../../../identity-access/public/confirmation.types';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import { PurchaseInvoiceSigningMailService } from './purchase-invoice-signing-mail.service';
import { PurchaseInvoiceSigningService } from './purchase-invoice-signing.service';
import { CURRENT_SIGNING_STATEMENT_VERSION } from './signing-statement.policy';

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
    issueImpl?: (tx: unknown, input: IssueConfirmationInput) => Promise<unknown>;
  } = {},
) {
  const lock = jest.fn().mockResolvedValue(overrides.invoice === undefined ? submittedInvoice : overrides.invoice);
  const enqueueEmail = jest.fn().mockResolvedValue({ id: 'outbox-1' });
  const issue = jest.fn(
    overrides.issueImpl ??
      (async (tx: unknown, input: IssueConfirmationInput) => {
        if (input.mail.kind === 'CUSTOM') {
          await input.mail.enqueue(tx as never, {
            recipient: 'finance@acme.vn',
            code: '123456',
            expiresAt: new Date('2026-12-08T10:10:00.000Z'),
          });
        }
        return {
          challengeId: 'ch-1',
          expiresAt: '2026-12-08T10:10:00.000Z',
          resendAvailableAt: '2026-12-08T10:01:00.000Z',
          sentTo: 'fi***@acme.vn',
          statement: input.statement,
        };
      }),
  );
  const txObj = {};
  const runner = { run: jest.fn((fn: (tx: object) => Promise<unknown>) => fn(txObj)) } as unknown as TransactionRunner;
  const signingMail = new PurchaseInvoiceSigningMailService(
    { enqueueEmail } as unknown as NotificationsApi,
    { getVendorName: jest.fn().mockResolvedValue('Vendor Demo') } as unknown as CatalogApi,
    {
      getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
  );
  const service = new PurchaseInvoiceSigningService(
    runner,
    { lock } as unknown as PurchaseInvoiceRepo,
    { issue } as unknown as ConfirmationChallengesApi,
    signingMail,
  );
  return { service, txObj, lock, issue, enqueueEmail };
}

describe('PurchaseInvoiceSigningService', () => {
  it('VD-1: issues via shared ConfirmationChallengesApi with SUBJECT scope, invoice bucket, CUSTOM mail, and PURCHASE_INVOICE auditResource', async () => {
    const { service, issue, enqueueEmail } = setup();
    const issued = await service.issueChallenge(actor, 'inv-1');

    expect(issued.challengeId).toBe('ch-1');
    expect(issue).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        actor,
        purpose: 'PURCHASE_INVOICE_SIGN',
        subjectKey: 'inv-1',
        supersedeScope: 'SUBJECT',
        accountBucket: 'purchase-invoice-signing-code',
        statement: expect.objectContaining({ version: CURRENT_SIGNING_STATEMENT_VERSION }) as unknown,
        auditResource: { type: 'PURCHASE_INVOICE', id: 'inv-1' },
      }),
    );
    expect(enqueueEmail).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ template: 'PURCHASE_INVOICE_SIGNING_CODE', recipient: 'finance@acme.vn' }),
    );
  });

  it.each([
    [null, 'NOT_FOUND'],
    [{ ...submittedInvoice, state: 'DRAFT' }, 'NOT_SUBMITTED'],
    [{ ...submittedInvoice, submittedByEmployeeId: actor.employeeId }, 'SAME_PERSON'],
  ])('preserves invoice refusal %s before calling ConfirmationChallengesApi.issue', async (invoice, reason) => {
    const { service, issue } = setup({ invoice });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({ reason });
    expect(issue).not.toHaveBeenCalled();
  });

  it('VD-19b: maps NO_LOGIN_EMAIL to SIGNING_CODE_EXPIRED with SIGNER_EMAIL_MISSING', async () => {
    const { service } = setup({
      issueImpl: () => Promise.reject(new ConfirmationRefusedError('NO_LOGIN_EMAIL')),
    });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({
      reason: 'SIGNING_CODE_EXPIRED',
      problem: 'SIGNER_EMAIL_MISSING',
    });
  });

  it('VD-2: maps RATE_LIMITED to SIGNING_CODE_RATE_LIMITED with retryAfterSeconds', async () => {
    const { service } = setup({
      issueImpl: () => Promise.reject(new ConfirmationRefusedError('RATE_LIMITED', { retryAfterSeconds: 30 })),
    });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toMatchObject({
      reason: 'SIGNING_CODE_RATE_LIMITED',
      extra: { retryAfterSeconds: 30 },
    });
  });

  it('VD-17: propagates ConfirmationStoreUnavailableError (503) without swallowing', async () => {
    const { service } = setup({
      issueImpl: () => Promise.reject(new ConfirmationStoreUnavailableError()),
    });
    await expect(service.issueChallenge(actor, 'inv-1')).rejects.toBeInstanceOf(ConfirmationStoreUnavailableError);
  });
});
