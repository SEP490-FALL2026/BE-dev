import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { BudgetsApi } from '../../../budgets/public/budgets.api';
import type { PurchaseInvoiceRecordInput } from '../../../budgets/public/budgets.types';
import type { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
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
import { CURRENT_SIGNING_STATEMENT_VERSION } from '../signing/signing-statement.policy';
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
    sellerName: null,
    reconciliationSnapshot: null,
    reconciliationSnapshotAt: null,
    ...over,
  };
}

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
  reconciliation.bind({
    snapshotOf: () => Promise.resolve({ rows: [], flags: [], fileSource: null, fileWarnings: [] }),
  });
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
    {
      open: openDiscrepancy,
      hasOtherOpenCase: jest.fn().mockResolvedValue(false),
    } as unknown as InvoiceDiscrepancyOpeningService,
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

  const confirmations = {
    verify: jest.fn().mockResolvedValue({
      kind: 'OK',
      challengeId: TEST_CHALLENGE_ID,
      verifiedEmail: 'fi***@acme.vn',
      sentTo: 'fin@acme.vn',
      statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
      settleToken: 'tok-1',
    }),
    settle: jest.fn().mockResolvedValue(undefined),
    wasUsed: jest.fn().mockResolvedValue(false),
  } as unknown as ConfirmationChallengesApi;

  const signingVerify = new PurchaseInvoiceSigningVerifyService(
    {
      createDecisionRecord,
      findExchangeRecord: jest.fn().mockResolvedValue(null),
    } as unknown as PurchaseInvoiceSigningRepo,
    confirmations,
    {
      getEmployee,
      getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
    {
      findLoginEmailOfEmployee,
      findUsableItAdminEmployeeIds: jest.fn((ids: readonly string[]) => Promise.resolve(new Set(ids))),
    } as unknown as IdentityAccessApi,
    { notifyInApp: jest.fn().mockResolvedValue(true), enqueueEmail } as unknown as NotificationsApi,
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
      k1AnnualAllocationFactsOf,
      lotConfirmationContextOf: jest.fn().mockResolvedValue(null),
      recipientsOf: jest.fn((r: { submittedByEmployeeId: string }) => Promise.resolve([r.submittedByEmployeeId])),
    } as unknown as PurchaseInvoicePlanService,
    { getValue } as unknown as OperatingParametersApi,
    signingVerify,
  );

  return {
    service: {
      confirm: (actor: AuthenticatedPrincipal, id: string, body: PurchaseInvoiceConfirmInput = VALID_CONFIRM_BODY) =>
        service.confirm(actor, id, body, reconciliation),
      giveBack: (actor: AuthenticatedPrincipal, id: string, reason: string) => service.giveBack(actor, id, reason),
      raw: service,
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
  it('merges PRICE_QUANTITY_EXCEPTION mismatches and EXPECTED_AMOUNT into a single discrepancy case without duplicates', async () => {
    const row = makeRow({
      quantity: 12,
      netMinor: 69_500_000n,
      matchResult: 'PRICE_QUANTITY_EXCEPTION',
      expectedQuantity: 11,
    });
    const { service, recordPurchaseInvoice, openDiscrepancy } = build({ row });

    await service.confirm(ACTOR, 'pi-1');

    const recorded = (recordPurchaseInvoice.mock.calls[0] as [unknown, unknown, PurchaseInvoiceRecordInput])[2];
    expect(recorded.poolFigures).toEqual({
      expectedMinor: 66_000_000n,
      varianceMinor: 3_500_000n,
      varianceMonth: '2026-11-01',
      inReview: true,
    });
    expect(openDiscrepancy).toHaveBeenCalledTimes(1);
    expect(openDiscrepancy).toHaveBeenCalledWith(
      TX,
      ACTOR,
      expect.objectContaining({
        purchaseInvoiceId: 'pi-1',
        mismatches: ['QUANTITY', 'EXPECTED_AMOUNT'],
      }),
    );
  });

  it('opens EXPECTED_AMOUNT case when quantity/price match but net exceeds K2 threshold', async () => {
    const row = makeRow({
      netMinor: 69_500_000n,
      nonDeductibleTaxMinor: 0n,
      matchResult: 'MATCHED',
    });
    const { service, recordPurchaseInvoice, openDiscrepancy } = build({ row });

    await service.confirm(ACTOR, 'pi-1');

    const recorded = (recordPurchaseInvoice.mock.calls[0] as [unknown, unknown, PurchaseInvoiceRecordInput])[2];
    expect(recorded.poolFigures).toEqual({
      expectedMinor: 66_000_000n,
      varianceMinor: 3_500_000n,
      varianceMonth: '2026-11-01',
      inReview: true,
    });
    expect(openDiscrepancy).toHaveBeenCalledWith(
      TX,
      ACTOR,
      expect.objectContaining({
        mismatches: ['EXPECTED_AMOUNT'],
      }),
    );
  });

  it('records poolFigures with inReview=false and opens no case when within threshold (including non-deductible tax)', async () => {
    const row = makeRow({
      netMinor: 60_000_000n,
      nonDeductibleTaxMinor: 6_000_000n,
    });
    const { service, recordPurchaseInvoice, openDiscrepancy } = build({
      row,
      poolFacts: {
        isK2: true,
        poolSubscriptionId: 'sub-1',
        timeZone: 'Asia/Ho_Chi_Minh',
        source: {
          kind: 'SUBSCRIPTION',
          billingCycle: 'ANNUAL',
          purchasedQuantity: 2,
          monthlyPriceMinor: 2_500_000n,
        },
      },
    });

    await service.confirm(ACTOR, 'pi-1');

    const recorded = (recordPurchaseInvoice.mock.calls[0] as [unknown, unknown, PurchaseInvoiceRecordInput])[2];
    expect(recorded.poolFigures).toEqual({
      expectedMinor: 60_000_000n,
      varianceMinor: 6_000_000n,
      varianceMonth: '2026-11-01',
      inReview: false,
    });
    expect(openDiscrepancy).not.toHaveBeenCalled();
  });

  it('records expectedMinor=null, variance=actual, inReview=false and opens no case when expectation is missing', async () => {
    const row = makeRow({ netMinor: 10_000_000n, nonDeductibleTaxMinor: 0n });
    const { service, recordPurchaseInvoice, openDiscrepancy } = build({
      row,
      poolFacts: {
        isK2: true,
        poolSubscriptionId: 'sub-1',
        timeZone: 'Asia/Ho_Chi_Minh',
        source: {
          kind: 'SUBSCRIPTION',
          billingCycle: 'ANNUAL',
          purchasedQuantity: 11,
          monthlyPriceMinor: null,
        },
      },
    });

    await service.confirm(ACTOR, 'pi-1');

    const recorded = (recordPurchaseInvoice.mock.calls[0] as [unknown, unknown, PurchaseInvoiceRecordInput])[2];
    expect(recorded.poolFigures).toEqual({
      expectedMinor: null,
      varianceMinor: 10_000_000n,
      varianceMonth: '2026-11-01',
      inReview: false,
    });
    expect(openDiscrepancy).not.toHaveBeenCalled();
  });

  it('calls afterInvoiceChanged once on giveBack with tx and propagates reconcile errors (F-2)', async () => {
    const row = makeRow();
    const { service } = build({ row });
    const afterInvoiceChanged = jest.fn(() => Promise.resolve());
    Object.assign(service.raw, { invoiceTasks: { afterInvoiceChanged } });
    await service.giveBack(ACTOR, 'pi-1', 'Wrong amount');
    expect(afterInvoiceChanged).toHaveBeenCalledTimes(1);
    expect(afterInvoiceChanged).toHaveBeenCalledWith(expect.any(Object), row, ACTOR);

    afterInvoiceChanged.mockRejectedValueOnce(new Error('reconcile failed'));
    await expect(service.giveBack(ACTOR, 'pi-1', 'Wrong amount')).rejects.toThrow('reconcile failed');
  });
});
