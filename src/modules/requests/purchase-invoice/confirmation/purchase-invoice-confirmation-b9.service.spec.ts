import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../../infrastructure/config/env-schema';
import { MemoryConfirmationCodeStore } from '../../../../infrastructure/confirmation-code/memory-confirmation-code-store';
import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { BudgetsApi } from '../../../budgets/public/budgets.api';
import { PurchaseInvoiceRecordRefusedError } from '../../../budgets/public/budgets.errors';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { AccountRecordService } from '../../../identity-access/accounts/account-record.service';
import type { NewConfirmationUse } from '../../../identity-access/confirmation/confirmation-challenge.repo';
import { ConfirmationChallengeService } from '../../../identity-access/confirmation/confirmation-challenge.service';
import { hashConfirmationCode } from '../../../identity-access/confirmation/confirmation-code.policy';
import { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { LicensingApi } from '../../../licensing/public/licensing.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { InvoiceDiscrepancyOpeningService } from '../../invoice-discrepancy/invoice-discrepancy-opening.service';
import { PurchaseInvoiceReconciliationSnapshotHook } from '../../public/requests.extension-points';
import type { PurchaseInvoicePlanService } from '../purchase-invoice-plan.service';
import type { PurchaseInvoiceRepo, PurchaseInvoiceRow } from '../purchase-invoice.repo';
import type { PurchaseInvoiceSigningRepo } from '../signing/purchase-invoice-signing.repo';
import { PURCHASE_INVOICE_SIGN_PURPOSE } from '../signing/signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION, SIGNING_STATEMENTS } from '../signing/signing-statement.policy';
import { PurchaseInvoiceSigningVerifyService } from '../signing/purchase-invoice-verify-signing.service';
import { ConfirmationSettlementService } from './confirmation-settlement.service';
import {
  PurchaseInvoiceConfirmationService,
  type PurchaseInvoiceConfirmInput,
} from './purchase-invoice-confirmation.service';

const TX = {} as DbTx;
const NOW = new Date('2026-11-15T12:00:00.000Z');
const TEST_PEPPER = 'unit-test-pepper';
const TEST_CHALLENGE_ID = '00000000-0000-4000-8000-000000000099';
const TEST_CODE = '123456';
const ACTOR = {
  subject: 'u-fin',
  appUserId: 'u-fin',
  sessionId: 'sess-1',
  employeeId: 'emp-fin',
  directRoles: ['FINANCE'],
  roles: ['FINANCE'],
} as unknown as AuthenticatedPrincipal;

const VALID_CONFIRM_BODY: PurchaseInvoiceConfirmInput = {
  challengeId: TEST_CHALLENGE_ID,
  code: TEST_CODE,
  statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
  statementAccepted: true,
};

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
    sellerName: null,
    reconciliationSnapshot: null,
    reconciliationSnapshotAt: null,
    ...over,
  };
}

async function build(
  opts: {
    row?: PurchaseInvoiceRow | null;
    submitterEmail?: string | null;
    seedChallenge?: {
      subjectKey?: string;
      expiresAt?: Date;
      statementVersion?: string;
      wrongAttempts?: number;
    } | null;
  } = {},
) {
  MemoryConfirmationCodeStore.resetForTests();
  const store = new MemoryConfirmationCodeStore('slm-pi-unit');
  const usedRows = new Map<string, NewConfirmationUse>();

  if (opts.seedChallenge !== null) {
    const ch = opts.seedChallenge ?? {};
    const subjectKey = ch.subjectKey ?? 'pi-1';
    const statementVersion = ch.statementVersion ?? CURRENT_SIGNING_STATEMENT_VERSION;
    await store.issue(
      {
        challengeId: TEST_CHALLENGE_ID,
        organizationId: 'org-1',
        actorEmployeeId: 'emp-fin',
        actorAppUserId: 'u-fin',
        purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
        subjectKey,
        scope: 'SUBJECT',
        sentTo: 'fin@acme.vn',
        codeHash: hashConfirmationCode(TEST_PEPPER, {
          purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
          subjectKey,
          challengeId: TEST_CHALLENGE_ID,
          code: TEST_CODE,
        }),
        statementVersion,
        emailOutboxId: 'outbox-1',
        issuedAt: NOW,
        expiresAt: ch.expiresAt ?? new Date(NOW.getTime() + 600_000),
      },
      NOW,
    );
    for (let i = 0; i < (ch.wrongAttempts ?? 0); i += 1) {
      await store.verify({
        challengeId: TEST_CHALLENGE_ID,
        organizationId: 'org-1',
        actorEmployeeId: 'emp-fin',
        purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
        subjectKey,
        statementVersion,
        currentStatementVersion: statementVersion,
        candidateHash: 'wrong',
        now: NOW,
      });
    }
  }

  const row = opts.row === undefined ? makeRow() : opts.row;
  const confirmedRow = row ? { ...row, state: 'CONFIRMED' as const, invoiceId: 'inv-1' } : null;
  const reconciliation = new PurchaseInvoiceReconciliationSnapshotHook();
  reconciliation.bind({
    snapshotOf: () => Promise.resolve({ rows: [], flags: [], fileSource: null, fileWarnings: [] }),
  });

  const enqueueEmail = jest.fn<Promise<{ id: string }>, [DbTx, Record<string, unknown>]>().mockResolvedValue({
    id: 'outbox-receipt',
  });
  const auditRecord = jest.fn<Promise<void>, [DbTx, Record<string, unknown>]>().mockResolvedValue(undefined);
  const createDecisionRecord = jest.fn().mockResolvedValue({ id: 'dec-1' });
  const recordPurchaseInvoice = jest.fn().mockResolvedValue({
    invoiceId: 'inv-1',
    booking: 'SUBSCRIPTION',
    commitmentId: null,
    costCenterId: null,
    subscriptionId: 'sub-1',
    actualCostMinor: row ? row.netMinor + row.nonDeductibleTaxMinor : 0n,
    appliedMinor: 0n,
    matchResult: 'MATCHED',
  });

  const usesRepo = {
    hasUsed: jest.fn((_tx: DbTx, id: string) => Promise.resolve(usedRows.has(id))),
    wasUsed: jest.fn((_tx: DbTx, id: string, purpose: string, subjectKey: string) => {
      const found = usedRows.get(id);
      return Promise.resolve(found !== undefined && found.purpose === purpose && found.subjectKey === subjectKey);
    }),
    recordUse: jest.fn((_tx: DbTx, data: NewConfirmationUse) => {
      usedRows.set(data.challengeId, data);
      return Promise.resolve();
    }),
  };

  const confirmationService = new ConfirmationChallengeService(
    store,
    usesRepo,
    { findLoginEmail: jest.fn().mockResolvedValue('fin@acme.vn') } as unknown as AccountRecordService,
    {
      getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
    { enqueueEmail } as unknown as NotificationsApi,
    { record: auditRecord } as unknown as AuditApi,
    { consume: jest.fn().mockResolvedValue({ allowed: true, retryAfterMs: 0 }) },
    { get: () => TEST_PEPPER } as unknown as ConfigService<EnvironmentVariables, true>,
  );
  const confirmationsApi = new ConfirmationChallengesApi(confirmationService);
  const settleSpy = jest.spyOn(confirmationsApi, 'settle');

  const runner = {
    run: jest.fn(async (work: (tx: DbTx) => Promise<unknown>) => {
      const snapshot = new Map(usedRows);
      try {
        return await work(TX);
      } catch (err) {
        usedRows.clear();
        for (const [k, v] of snapshot) usedRows.set(k, v);
        throw err;
      }
    }),
  } as unknown as TransactionRunner;

  const signingVerify = new PurchaseInvoiceSigningVerifyService(
    {
      createDecisionRecord,
      findExchangeRecord: jest.fn().mockResolvedValue(null),
    } as unknown as PurchaseInvoiceSigningRepo,
    confirmationsApi,
    {
      getEmployee: jest.fn().mockResolvedValue({ fullName: 'Nguyen Van Fin', employeeCode: 'NV-FIN1' }),
      getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
    {
      findLoginEmailOfEmployee: jest
        .fn()
        .mockResolvedValue(opts.submitterEmail === undefined ? 'it@acme.vn' : opts.submitterEmail),
      findUsableItAdminEmployeeIds: jest.fn((ids: readonly string[]) => Promise.resolve(new Set(ids))),
    } as unknown as IdentityAccessApi,
    { notifyInApp: jest.fn().mockResolvedValue(true), enqueueEmail } as unknown as NotificationsApi,
    { getVendorName: jest.fn().mockResolvedValue('Vendor Demo') } as unknown as CatalogApi,
  );

  const service = new PurchaseInvoiceConfirmationService(
    runner,
    {
      lock: jest.fn().mockResolvedValue(row),
      find: jest.fn().mockResolvedValue(confirmedRow),
      markConfirmed: jest.fn().mockResolvedValue(true),
      markReturned: jest.fn().mockResolvedValue(true),
      isBeneficiary: jest.fn().mockResolvedValue(false),
      requestFacts: jest.fn(),
    } as unknown as PurchaseInvoiceRepo,
    { recordPurchaseInvoice } as unknown as BudgetsApi,
    { record: auditRecord } as unknown as AuditApi,
    new ConfirmationSettlementService(
      {
        open: jest.fn().mockResolvedValue('case-1'),
        hasOtherOpenCase: jest.fn().mockResolvedValue(false),
      } as unknown as InvoiceDiscrepancyOpeningService,
      { recordRealisedSaving: jest.fn().mockResolvedValue({ recorded: false }) } as unknown as LicensingApi,
    ),
    {
      poolExpectationFactsOf: jest.fn().mockResolvedValue({ isK2: false }),
      k1AnnualAllocationFactsOf: jest.fn().mockResolvedValue(null),
      lotConfirmationContextOf: jest.fn().mockResolvedValue(null),
      recipientsOf: jest.fn((r: { submittedByEmployeeId: string }) => Promise.resolve([r.submittedByEmployeeId])),
    } as unknown as PurchaseInvoicePlanService,
    { getValue: jest.fn().mockResolvedValue(5) } as unknown as OperatingParametersApi,
    signingVerify,
  );
  Object.assign(service, { invoiceTasks: { afterInvoiceChanged: jest.fn(() => Promise.resolve()) } });

  return {
    service: {
      confirm: (actor: AuthenticatedPrincipal, id: string, body: PurchaseInvoiceConfirmInput = VALID_CONFIRM_BODY) =>
        service.confirm(actor, id, body, reconciliation),
      giveBack: (actor: AuthenticatedPrincipal, id: string, reason: string) => service.giveBack(actor, id, reason),
    },
    store,
    usedRows,
    settleSpy,
    recordPurchaseInvoice,
    createDecisionRecord,
    enqueueEmail,
    auditRecord,
  };
}

describe('PurchaseInvoiceConfirmationService (shared confirmation store)', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(NOW));
  afterEach(() => jest.useRealTimers());

  it('enforces refusal order: STATEMENT_NOT_ACCEPTED, SIGNING_CODE_REQUIRED, EXPIRED, LOCKED, SUBJECT_MISMATCH->EXPIRED, STATEMENT_OUTDATED', async () => {
    const b1 = await build();
    await expect(b1.service.confirm(ACTOR, 'pi-1', {})).rejects.toMatchObject({ reason: 'STATEMENT_NOT_ACCEPTED' });
    await expect(b1.service.confirm(ACTOR, 'pi-1', { statementAccepted: true })).rejects.toMatchObject({
      reason: 'SIGNING_CODE_REQUIRED',
    });

    const bExpired = await build({ seedChallenge: { expiresAt: new Date(NOW.getTime() - 1000) } });
    await expect(bExpired.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({
      reason: 'SIGNING_CODE_EXPIRED',
    });

    const bLocked = await build({ seedChallenge: { wrongAttempts: 5 } });
    await expect(bLocked.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({
      reason: 'SIGNING_CODE_LOCKED',
    });

    const bOtherInvoice = await build({ seedChallenge: { subjectKey: 'pi-other' } });
    await expect(bOtherInvoice.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({
      reason: 'SIGNING_CODE_EXPIRED',
    });

    const bOutdated = await build({ seedChallenge: { statementVersion: 'PI-SIGN-0' } });
    await expect(
      bOutdated.service.confirm(ACTOR, 'pi-1', { ...VALID_CONFIRM_BODY, statementVersion: 'PI-SIGN-0' }),
    ).rejects.toMatchObject({
      reason: 'STATEMENT_OUTDATED',
      extra: { currentVersion: CURRENT_SIGNING_STATEMENT_VERSION },
    });
  });

  it('VD-7 & VD-8: records CONFIRMATION.CODE_REJECTED attached to PURCHASE_INVOICE and locks on 5th attempt', async () => {
    const b1 = await build();
    await expect(b1.service.confirm(ACTOR, 'pi-1', { ...VALID_CONFIRM_BODY, code: '000000' })).rejects.toMatchObject({
      reason: 'SIGNING_CODE_INVALID',
      extra: { attemptsLeft: 4 },
    });
    expect(b1.auditRecord).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'CONFIRMATION.CODE_REJECTED',
        resourceType: 'PURCHASE_INVOICE',
        resourceId: 'pi-1',
        after: expect.objectContaining({ outcome: 'INVALID', attemptsLeft: 4 }) as Record<string, unknown>,
      }),
    );

    const b5 = await build({ seedChallenge: { wrongAttempts: 4 } });
    await expect(b5.service.confirm(ACTOR, 'pi-1', { ...VALID_CONFIRM_BODY, code: '000000' })).rejects.toMatchObject({
      reason: 'SIGNING_CODE_LOCKED',
    });
    expect(b5.auditRecord).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'CONFIRMATION.CODE_REJECTED',
        resourceType: 'PURCHASE_INVOICE',
        resourceId: 'pi-1',
        after: expect.objectContaining({ outcome: 'LOCKED', attemptsLeft: 0 }) as Record<string, unknown>,
      }),
    );
  });

  it('VD-10: settles(false) and keeps code usable when business signing fails with NO_PLACE', async () => {
    const b = await build();
    b.recordPurchaseInvoice.mockRejectedValueOnce(new PurchaseInvoiceRecordRefusedError('NO_PLACE'));
    await expect(b.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY)).rejects.toMatchObject({ reason: 'NO_PLACE' });
    expect(b.usedRows.size).toBe(0);
    expect(b.settleSpy).toHaveBeenCalledWith(TEST_CHALLENGE_ID, expect.any(String), false);

    // Retry immediately with the same code succeeds
    await b.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY);
    expect(b.usedRows.has(TEST_CHALLENGE_ID)).toBe(true);
    expect(b.settleSpy).toHaveBeenCalledWith(TEST_CHALLENGE_ID, expect.any(String), true);
  });

  it('VD-19c: writes full email in decisionRecord.verifiedEmail, masked email in confirmation_uses, settles(true), and sends receipts', async () => {
    const b = await build({ submitterEmail: 'it@acme.vn' });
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
    expect(b.usedRows.get(TEST_CHALLENGE_ID)?.sentToMasked).toBe('fi***@acme.vn');
    expect(await b.store.findOutboxId(TEST_CHALLENGE_ID)).toBeNull();
    expect(b.enqueueEmail).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(b.auditRecord.mock.calls)).not.toContain(TEST_CODE);

    const bSame = await build({ submitterEmail: 'FIN@acme.vn' });
    await bSame.service.confirm(ACTOR, 'pi-1', VALID_CONFIRM_BODY);
    expect(bSame.enqueueEmail).toHaveBeenCalledTimes(1);
  });

  it('writes RETURNED decision record on giveBack', async () => {
    const b = await build();
    await b.service.giveBack(ACTOR, 'pi-1', 'Sai so tien');
    expect(b.createDecisionRecord).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ decision: 'RETURNED', actorRole: 'FINANCE', returnReason: 'Sai so tien' }),
    );
  });
});
