import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../../infrastructure/config/env-schema';
import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { BudgetsApi } from '../../../budgets/public/budgets.api';
import { PurchaseInvoiceRecordRefusedError } from '../../../budgets/public/budgets.errors';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { LicensingApi } from '../../../licensing/public/licensing.api';
import type { InvoiceDiscrepancyOpeningService } from '../../invoice-discrepancy/invoice-discrepancy-opening.service';
import { PurchaseInvoiceReconciliationSnapshotHook } from '../../public/requests.extension-points';
import type { PurchaseInvoicePlanService } from '../purchase-invoice-plan.service';
import type { PurchaseInvoiceRepo, PurchaseInvoiceRow } from '../purchase-invoice.repo';
import type { PurchaseInvoiceSigningRepo } from '../signing/purchase-invoice-signing.repo';
import { hashSigningCode } from '../signing/signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION, SIGNING_STATEMENTS } from '../signing/signing-statement.policy';
import { PurchaseInvoiceSigningVerifyService } from '../signing/purchase-invoice-verify-signing.service';
import { ConfirmationSettlementService } from './confirmation-settlement.service';
import {
  PurchaseInvoiceConfirmationService,
  type PurchaseInvoiceConfirmInput,
} from './purchase-invoice-confirmation.service';

const TX = {} as DbTx;
const ACTOR = {
  subject: 'u-fin',
  appUserId: 'u-fin',
  sessionId: 'sess-1',
  employeeId: 'emp-fin',
  directRoles: ['FINANCE'],
  roles: ['FINANCE'],
} as unknown as AuthenticatedPrincipal;

function makeRow(over: Partial<PurchaseInvoiceRow> = {}): PurchaseInvoiceRow {
  return {
    id: 'pi-1',
    organizationId: 'org-1',
    linkKind: 'SUBSCRIPTION',
    requestId: null,
    provisioningTaskId: null,
    subscriptionId: 'sub-1',
    vendorId: 'vendor-1',
    number: 'INV-001',
    issuedOn: new Date('2027-07-02T00:00:00.000Z'),
    serviceMonth: new Date('2027-07-01T00:00:00.000Z'),
    label: 'RENEWAL',
    periodIndex: null,
    periodCount: null,
    quantity: 11,
    unitPriceOriginalMinor: 500_000n,
    unitPriceOriginalCurrency: 'VND',
    netMinor: 68_000_000n,
    deductibleTaxMinor: 0n,
    nonDeductibleTaxMinor: 0n,
    matchResult: 'MATCHED',
    paymentSource: 'COMPANY_CARD',
    flags: [],
    chargedCostCenterId: null,
    unallocatedReason: null,
    state: 'SUBMITTED',
    submittedByEmployeeId: 'emp-it',
    submittedAt: new Date('2027-07-02T01:00:00.000Z'),
    decidedByEmployeeId: null,
    decidedAt: null,
    returnReason: null,
    resubmissionOfId: null,
    invoiceId: null,
    expectedQuantity: 11,
    expectedUnitPriceOriginalMinor: 500_000n,
    expectedUnitPriceOriginalCurrency: 'VND',
    seatPurchaseId: null,
    subscriptionLineIds: [],
    licenseLotId: null,
    reconciliationSnapshot: null,
    reconciliationSnapshotAt: null,
    ...over,
  };
}

const TEST_PEPPER = 'unit-test-pepper';
const TEST_CHALLENGE_ID = '00000000-0000-4000-8000-000000000099';
const TEST_CODE = '123456';
const VALID_CONFIRM_BODY: PurchaseInvoiceConfirmInput = {
  challengeId: TEST_CHALLENGE_ID,
  code: TEST_CODE,
  statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
  statementAccepted: true,
};

function makeChallenge(over: Record<string, unknown> = {}) {
  return {
    id: TEST_CHALLENGE_ID,
    organizationId: 'org-1',
    purchaseInvoiceId: 'pi-1',
    actorEmployeeId: 'emp-fin',
    actorAppUserId: 'u-fin',
    sentTo: 'fin@acme.vn',
    codeHash: hashSigningCode(TEST_PEPPER, TEST_CHALLENGE_ID, TEST_CODE),
    statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
    emailOutboxId: 'outbox-1',
    attempts: 0,
    expiresAt: new Date('2026-11-15T12:10:00.000Z'),
    consumedAt: null,
    supersededAt: null,
    lockedAt: null,
    createdAt: new Date('2026-11-15T12:00:00.000Z'),
    ...over,
  };
}

function build(
  opts: {
    row?: PurchaseInvoiceRow | null;
    poolFacts?: unknown;
    threshold?: number;
    challenge?: ReturnType<typeof makeChallenge> | null;
    submitterEmail?: string | null;
  } = {},
) {
  const row = opts.row === undefined ? makeRow() : opts.row;
  const confirmedRow = row ? { ...row, state: 'CONFIRMED' as const, invoiceId: 'inv-1' } : null;
  const lock = jest.fn().mockResolvedValue(row);
  const find = jest.fn().mockResolvedValue(confirmedRow);
  const markConfirmed = jest.fn().mockResolvedValue(true);
  const reconciliation = new PurchaseInvoiceReconciliationSnapshotHook();
  reconciliation.bind({ snapshotOf: () => Promise.resolve({ rows: [], flags: [] }) });
  const isBeneficiary = jest.fn().mockResolvedValue(false);
  const recordPurchaseInvoice = jest.fn().mockResolvedValue({
    invoiceId: 'inv-1',
    booking: 'SUBSCRIPTION',
    commitmentId: null,
    costCenterId: null,
    subscriptionId: 'sub-1',
    actualCostMinor: row ? row.netMinor + row.nonDeductibleTaxMinor : 0n,
    appliedMinor: 0n,
    matchResult: row?.matchResult === 'PRICE_QUANTITY_EXCEPTION' ? 'PRICE_QUANTITY_EXCEPTION' : 'MATCHED',
  });
  const openDiscrepancy = jest.fn().mockResolvedValue('case-1');
  const k1AnnualAllocationFactsOf = jest.fn().mockResolvedValue(null);
  const poolExpectationFactsOf = jest.fn().mockResolvedValue(
    opts.poolFacts ?? {
      isK2: true,
      poolSubscriptionId: 'sub-1',
      timeZone: 'Asia/Ho_Chi_Minh',
      source: {
        kind: 'SUBSCRIPTION',
        billingCycle: 'ANNUAL',
        purchasedQuantity: 11,
        monthlyPriceMinor: 500_000n,
      },
    },
  );
  const getValue = jest.fn().mockResolvedValue(opts.threshold ?? 5);
  const recordRealisedSaving = jest.fn().mockResolvedValue({ recorded: false });
  const runner = {
    run: jest.fn((work: (tx: DbTx) => Promise<unknown>) => work(TX)),
  } as unknown as TransactionRunner;
  const settlement = new ConfirmationSettlementService(
    { open: openDiscrepancy } as unknown as InvoiceDiscrepancyOpeningService,
    { recordRealisedSaving } as unknown as LicensingApi,
  );

  const enqueueEmail = jest.fn<Promise<{ id: string }>, [DbTx, Record<string, unknown>]>().mockResolvedValue({
    id: 'outbox-receipt',
  });
  const auditRecord = jest.fn<Promise<void>, [DbTx, Record<string, unknown>]>().mockResolvedValue(undefined);
  const lockChallenge = jest.fn().mockResolvedValue(opts.challenge === undefined ? makeChallenge() : opts.challenge);
  const recordFailedAttempt = jest.fn().mockResolvedValue(undefined);
  const markConsumed = jest.fn().mockResolvedValue(undefined);
  const createDecisionRecord = jest.fn().mockResolvedValue({ id: 'dec-1' });
  const markReturned = jest.fn().mockResolvedValue(true);
  const findLoginEmailOfEmployee = jest
    .fn()
    .mockResolvedValue(opts.submitterEmail === undefined ? 'it@acme.vn' : opts.submitterEmail);
  const getEmployee = jest.fn().mockResolvedValue({ fullName: 'Nguyen Van Fin', employeeCode: 'NV-FIN1' });

  const signingVerify = new PurchaseInvoiceSigningVerifyService(
    {
      lockChallenge,
      recordFailedAttempt,
      markConsumed,
      createDecisionRecord,
      findExchangeRecord: jest.fn().mockResolvedValue(null),
    } as unknown as PurchaseInvoiceSigningRepo,
    {
      getEmployee,
      getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
    { findLoginEmailOfEmployee } as unknown as IdentityAccessApi,
    { notifyInApp: jest.fn().mockResolvedValue(true), enqueueEmail } as unknown as NotificationsApi,
    { record: auditRecord } as unknown as AuditApi,
    { get: () => TEST_PEPPER } as unknown as ConfigService<EnvironmentVariables, true>,
    {
      getVendorName: jest.fn().mockResolvedValue('Vendor Demo'),
    } as unknown as import('../../../catalog/public/catalog.api').CatalogApi,
  );

  const service = new PurchaseInvoiceConfirmationService(
    runner,
    {
      lock,
      find,
      markConfirmed,
      markReturned,
      isBeneficiary,
      requestFacts: jest.fn(),
    } as unknown as PurchaseInvoiceRepo,
    { recordPurchaseInvoice } as unknown as BudgetsApi,
    { record: auditRecord } as unknown as AuditApi,
    settlement,
    {
      poolExpectationFactsOf,
      poolSubscriptionOfRequest: jest.fn(),
      k1AnnualAllocationFactsOf,
      lotConfirmationContextOf: jest.fn().mockResolvedValue(null),
      recipientOf: jest.fn((r: { submittedByEmployeeId: string }) => Promise.resolve(r.submittedByEmployeeId)),
    } as unknown as PurchaseInvoicePlanService,
    { getValue } as unknown as OperatingParametersApi,
    signingVerify,
  );
  Object.assign(service, { invoiceTasks: { afterInvoiceChanged: jest.fn(() => Promise.resolve()) } });

  return {
    service: {
      confirm: (actor: AuthenticatedPrincipal, id: string, body: PurchaseInvoiceConfirmInput = VALID_CONFIRM_BODY) =>
        service.confirm(actor, id, body, reconciliation),
      giveBack: (actor: AuthenticatedPrincipal, id: string, reason: string) => service.giveBack(actor, id, reason),
    },
    recordPurchaseInvoice,
    openDiscrepancy,
    recordRealisedSaving,
    getValue,
    poolExpectationFactsOf,
    k1AnnualAllocationFactsOf,
    lockChallenge,
    recordFailedAttempt,
    markConsumed,
    createDecisionRecord,
    enqueueEmail,
    auditRecord,
  };
}

describe('PurchaseInvoiceConfirmationService (W3-05)', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2026-11-15T12:00:00.000Z')));
  afterEach(() => jest.useRealTimers());
  describe('B9 OTP signing, immutable decision records, and receipts', () => {
    it('enforces refusal order: STATEMENT_NOT_ACCEPTED, SIGNING_CODE_REQUIRED, EXPIRED, LOCKED, STATEMENT_OUTDATED', async () => {
      const b1 = build();
      await expect(b1.service.confirm(ACTOR, 'pi-1', {})).rejects.toMatchObject({ reason: 'STATEMENT_NOT_ACCEPTED' });
      await expect(b1.service.confirm(ACTOR, 'pi-1', { statementAccepted: true })).rejects.toMatchObject({
        reason: 'SIGNING_CODE_REQUIRED',
      });

      const bExpired = build({ challenge: makeChallenge({ expiresAt: new Date('2026-11-15T11:59:59.000Z') }) });
      await expect(bExpired.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({
        reason: 'SIGNING_CODE_EXPIRED',
      });

      const bLocked = build({
        challenge: makeChallenge({ attempts: 5, lockedAt: new Date('2026-11-15T12:01:00.000Z') }),
      });
      await expect(bLocked.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({
        reason: 'SIGNING_CODE_LOCKED',
      });

      const bOutdated = build({ challenge: makeChallenge({ statementVersion: 'PI-SIGN-0' }) });
      await expect(
        bOutdated.service.confirm(ACTOR, 'pi-1', { ...VALID_CONFIRM_BODY, statementVersion: 'PI-SIGN-0' }),
      ).rejects.toMatchObject({
        reason: 'STATEMENT_OUTDATED',
        extra: { currentVersion: CURRENT_SIGNING_STATEMENT_VERSION },
      });
    });

    it('commits wrong OTP attempt + audit inside tx and locks on 5th attempt', async () => {
      const b1 = build({ challenge: makeChallenge({ attempts: 0 }) });
      await expect(b1.service.confirm(ACTOR, 'pi-1', { ...VALID_CONFIRM_BODY, code: '000000' })).rejects.toMatchObject({
        reason: 'SIGNING_CODE_INVALID',
        extra: { attemptsLeft: 4 },
      });
      expect(b1.recordFailedAttempt).toHaveBeenCalledWith(TX, TEST_CHALLENGE_ID, 1, null);
      expect(b1.auditRecord).toHaveBeenCalledWith(
        TX,
        expect.objectContaining({
          action: 'PURCHASE_INVOICE.SIGNING_CODE_REJECTED',
          after: expect.objectContaining({ outcome: 'INVALID', attemptsLeft: 4 }) as Record<string, unknown>,
        }),
      );

      const b5 = build({ challenge: makeChallenge({ attempts: 4 }) });
      await expect(b5.service.confirm(ACTOR, 'pi-1', { ...VALID_CONFIRM_BODY, code: '000000' })).rejects.toMatchObject({
        reason: 'SIGNING_CODE_LOCKED',
      });
      expect(b5.recordFailedAttempt).toHaveBeenCalledWith(TX, TEST_CHALLENGE_ID, 5, expect.any(Date));
    });

    it('does not consume challenge when business signing fails with NO_PLACE', async () => {
      const b = build();
      b.recordPurchaseInvoice.mockRejectedValueOnce(new PurchaseInvoiceRecordRefusedError('NO_PLACE'));
      await expect(b.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({ reason: 'NO_PLACE' });
      expect(b.markConsumed).not.toHaveBeenCalled();
    });

    it('writes CONFIRMED decision record, consumes challenge, sends 2 receipts (or 1 when same email), and never leaks OTP', async () => {
      const b = build({ submitterEmail: 'it@acme.vn' });
      await b.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY);
      expect(b.createDecisionRecord).toHaveBeenCalledWith(
        TX,
        expect.objectContaining({
          decision: 'CONFIRMED',
          actorRole: 'FINANCE',
          statement: SIGNING_STATEMENTS[CURRENT_SIGNING_STATEMENT_VERSION],
          verifiedEmail: 'fin@acme.vn',
        }),
      );
      expect(b.markConsumed).toHaveBeenCalledWith(TX, TEST_CHALLENGE_ID, expect.any(Date));
      expect(b.enqueueEmail).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(b.auditRecord.mock.calls)).not.toContain(TEST_CODE);

      const bSame = build({ submitterEmail: 'FIN@acme.vn' });
      await bSame.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY);
      expect(bSame.enqueueEmail).toHaveBeenCalledTimes(1);
    });

    it('writes RETURNED decision record on giveBack', async () => {
      const b = build();
      await b.service.giveBack(ACTOR, 'pi-1', 'Sai so tien');
      expect(b.createDecisionRecord).toHaveBeenCalledWith(
        TX,
        expect.objectContaining({ decision: 'RETURNED', actorRole: 'FINANCE', returnReason: 'Sai so tien' }),
      );
    });
  });
});
