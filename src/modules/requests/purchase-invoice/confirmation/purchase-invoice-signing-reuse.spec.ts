import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { PurchaseInvoiceConfirmationService } from './purchase-invoice-confirmation.service';

const actor = {
  employeeId: 'fin-1',
  appUserId: 'user-fin-1',
  sessionId: 'sess-1',
  roles: ['FINANCE'],
} as unknown as AuthenticatedPrincipal;

function makeConfirm(opts: { state: 'CONFIRMED' | 'DRAFT' | 'RETURNED'; consumed: boolean }) {
  const tx = {};
  const invoices = {
    lock: jest.fn().mockResolvedValue({
      id: 'inv-1',
      organizationId: 'org-1',
      state: opts.state,
      submittedByEmployeeId: 'it-1',
    }),
  };
  const signingVerify = {
    isConsumedChallengeForInvoice: jest.fn().mockResolvedValue(opts.consumed),
    verifyChallenge: jest.fn(),
  };
  const service = new PurchaseInvoiceConfirmationService(
    { run: (fn: (t: unknown) => Promise<unknown>) => fn(tx) } as never,
    invoices as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    signingVerify as never,
  );

  return { service, signingVerify };
}

describe('PurchaseInvoiceConfirmationService — Task 5c (#90): reusing consumed signing code returns SIGNING_CODE_EXPIRED', () => {
  it('VD-25: CONFIRMED invoice with reused consumed challenge M returns SIGNING_CODE_EXPIRED', async () => {
    const { service } = makeConfirm({ state: 'CONFIRMED', consumed: true });

    await expect(
      service.confirm(
        actor,
        'inv-1',
        { challengeId: 'chal-M', code: '123456', statementAccepted: true, statementVersion: 'v1' },
        { get: () => ({ snapshotOf: jest.fn() }) } as never,
      ),
    ).rejects.toMatchObject({ reason: 'SIGNING_CODE_EXPIRED' });
  });

  it('VD-26: DRAFT/RETURNED invoice without a consumed challenge still returns NOT_SUBMITTED', async () => {
    for (const state of ['DRAFT', 'RETURNED'] as const) {
      const { service } = makeConfirm({ state, consumed: false });

      await expect(
        service.confirm(
          actor,
          'inv-1',
          { challengeId: 'chal-other', code: '123456', statementAccepted: true, statementVersion: 'v1' },
          { get: () => ({ snapshotOf: jest.fn() }) } as never,
        ),
      ).rejects.toMatchObject({ reason: 'NOT_SUBMITTED' });
    }
  });
});
