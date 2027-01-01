import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  SeatLedgerEffectiveInClosedMonthError,
  SeatPurchaseItemNotPendingError,
  SeatPurchaseLineNotFoundError,
  SeatPurchaseLineNotPurchasableError,
  SeatPurchaseNotInChargeError,
  SeatPurchaseStockAvailableError,
  type SeatLedgerApi,
} from '../../catalog/public/seat-ledger.api';
import { EmployeeNotStartedError } from '../../organization/public/organization.errors';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { ProvisioningGrantBatchService } from '../provisioning/provisioning-grant-batch.service';
import type { GrantBatchItem, GrantBatchTask } from '../provisioning/provisioning-task.types';
import type { ProvisioningTaskRepo } from '../provisioning/provisioning-task.repo';
import type { GrantRequestGateHook } from '../public/licensing.extension-points';
import { PurchaseReasonRequiredError } from '../shared-pool/shared-pool.errors';
import type { SharedPoolService } from '../shared-pool/shared-pool.service';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import { SeatPurchaseRouteService } from './seat-purchase-route.service';

const ID_1 = '11111111-1111-4111-8111-111111111111';
const ID_2 = '22222222-2222-4222-8222-222222222222';
const REQ_1 = '33333333-3333-4333-8333-333333333333';
const REQ_2 = '44444444-4444-4444-8444-444444444444';
const EMP_1 = '55555555-5555-4555-8555-555555555555';
const EMP_2 = '66666666-6666-4666-8666-666666666666';
const TASK_1 = '77777777-7777-4777-8777-777777777777';

const actor: AuthenticatedPrincipal = {
  subject: 'user-it',
  appUserId: 'user-it',
  employeeId: 'emp-it',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
  sessionId: 'sess-1',
};

const baseLineContext = {
  line: {
    id: ID_1,
    organizationId: 'org-1',
    subscriptionId: 'sub-1',
    workspaceId: 'ws-1',
    planId: 'plan-k2',
    monthlyUnitPriceMinor: 500_000n,
    minimumSeats: null as number | null,
    ledgerOpenedOn: '2026-07-01',
    renewedFromLineId: null,
    closedOn: null,
    closedReason: null,
    createdAt: new Date('2026-07-01T00:00:00.000Z'),
    updatedAt: new Date('2026-07-01T00:00:00.000Z'),
  },
  plan: { id: 'plan-k2', provisioningType: 'K2' as const },
  period: {
    id: 'sub-1',
    organizationId: 'org-1',
    workspaceId: 'ws-1',
    kind: 'TERM' as const,
    status: 'ACTIVE' as const,
    seatCounting: 'FIXED' as const,
    billingCycle: 'ANNUAL' as 'ANNUAL' | 'MONTHLY' | 'QUARTERLY' | 'OTHER',
    invoicedLater: false,
    startDate: '2026-07-01' as string | null,
    endDate: '2027-06-30' as string | null,
    renewalDate: '2027-07-01' as string | null,
    responsibleItAdminEmployeeId: 'emp-resp',
  },
};

const makePurchase = (code: string, kind: 'TOP_UP' | 'TIER_STEP', quantity: number) => ({
  id: ID_2,
  organizationId: 'org-1',
  subscriptionLineId: ID_1,
  code,
  kind,
  purchasedOn: '2026-11-21',
  quantity,
  invoiceObligation: 'WORKING_DAYS',
  invoiceDueOn: '2026-11-27',
  recordedByEmployeeId: 'emp-it',
  recordedAt: new Date('2026-11-21T08:00:00.000Z'),
});

const makeChange = (id: string, requestId: string, beneficiaryEmployeeId: string, delta = 1, source = 'GRANT') => ({
  id,
  effectiveOn: '2026-11-21',
  delta,
  reason: 'TOP_UP',
  source,
  basis: 'REQUEST_ITEM',
  requestId,
  beneficiaryEmployeeId,
  seatPurchaseId: ID_2,
});

const oneItem = {
  purchasedOn: '2026-11-21',
  evidenceDocumentIds: ['proof'],
  items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
};

const twoItems = [oneItem.items[0], { requestId: REQ_2, beneficiaryEmployeeId: EMP_2 }];
const twoBody = { ...oneItem, items: twoItems };

describe('SeatPurchaseRouteService (W3-18)', () => {
  function build(
    over: {
      context?: typeof baseLineContext | null;
      today?: string;
      notInChargeEmployees?: string[];
      notStartedEmployees?: string[];
      spendApprovedKeys?: string[];
      openTasks?: Array<{ taskId: string; requestId: string; employeeId: string; status: 'QUEUED' | 'IN_PROGRESS' }>;
      existingTopUp?: string[];
      pendingCount?: number;
      free?: number;
      inRevocation?: number;
      stillWaiting?: number;
      isEnding?: boolean;
      openedTasks?: GrantBatchTask[];
    } = {},
  ) {
    const tx = {} as DbTx;
    const runner = { run: jest.fn((fn: (dbTx: DbTx) => Promise<unknown>) => fn(tx)) } as unknown as TransactionRunner;
    const lockPeriodAndLine = jest.fn().mockResolvedValue((over.context ?? baseLineContext).line);
    const buyForItems = jest.fn().mockResolvedValue({
      purchase: makePurchase('MUA-000001', 'TOP_UP', 2),
      changes: [makeChange('chg-1', REQ_1, EMP_1), makeChange('chg-2', REQ_2, EMP_2)],
    });
    const notifySeatsBought = jest.fn().mockResolvedValue(1);
    const seatLedger = {
      findWithPurchaseContext: jest.fn().mockResolvedValue(over.context === undefined ? baseLineContext : over.context),
      lockPeriodAndLine,
      existingTopUpItems: jest.fn().mockResolvedValue(new Set(over.existingTopUp ?? [])),
      buyForItems,
      notifySeatsBought,
    } as unknown as SeatLedgerApi;

    const authorize = jest.fn((_tx, _actor, items: readonly GrantBatchItem[]) => {
      for (const item of items) {
        if (over.notStartedEmployees?.includes(item.beneficiaryEmployeeId)) {
          return Promise.reject(new EmployeeNotStartedError(item.beneficiaryEmployeeId));
        }
      }
      const unauthorized = items
        .filter((i) => over.notInChargeEmployees?.includes(i.beneficiaryEmployeeId))
        .map(({ requestId, beneficiaryEmployeeId }) => ({ requestId, beneficiaryEmployeeId }));
      if (unauthorized.length > 0) return Promise.reject(new SeatPurchaseNotInChargeError(unauthorized));
      return Promise.resolve(new Map(items.map((i) => [`${i.requestId}:${i.beneficiaryEmployeeId}`, false])));
    });
    const plan = jest.fn((_actor, items: readonly GrantBatchItem[], line: { subscriptionId: string }) =>
      Promise.resolve({
        planned: {
          entries: items.map((item) => ({ item, planned: {}, subscriptionId: line.subscriptionId })),
        },
        refused: [],
      }),
    );
    const claimRequests = jest.fn((_tx, batch: { entries: { item: GrantBatchItem }[] }) =>
      Promise.resolve({
        claimed: { entries: batch.entries.map((entry) => ({ ...entry, claimed: { status: 'GRANTABLE' } })) },
        refused: [],
      }),
    );
    const openTasks = jest.fn().mockResolvedValue(over.openedTasks ?? []);
    const batch = {
      authorize,
      plan,
      lockPeople: jest.fn().mockResolvedValue(undefined),
      claimRequests,
      lockPeriods: jest.fn().mockResolvedValue(undefined),
      openTasks,
    } as unknown as ProvisioningGrantBatchService;

    const tasks = {
      findOpenGrantTasksForItems: jest.fn().mockResolvedValue(
        over.openTasks ?? [
          { taskId: TASK_1, requestId: REQ_1, employeeId: EMP_1, status: 'QUEUED' },
          { taskId: 'task-2', requestId: REQ_2, employeeId: EMP_2, status: 'IN_PROGRESS' },
        ],
      ),
    } as unknown as ProvisioningTaskRepo;

    const gate = {
      get: () => ({
        checkSeatPurchaseItems: jest
          .fn()
          .mockResolvedValue(new Set(over.spendApprovedKeys ?? [`${REQ_1}:${EMP_1}`, `${REQ_2}:${EMP_2}`])),
        countGrantable: jest.fn().mockResolvedValue(over.stillWaiting ?? 0),
      }),
    } as unknown as GrantRequestGateHook;

    const sharedPool = {
      isEnding: jest.fn().mockResolvedValue(over.isEnding ?? false),
      purchaseDemandOfWorkspace: jest.fn().mockResolvedValue({
        stock: { free: over.free ?? 0, inRevocation: over.inRevocation ?? 0 },
        pendingCount: over.pendingCount ?? 2,
      }),
    } as unknown as SharedPoolService;

    const organizationReads = {
      businessToday: jest.fn().mockResolvedValue(over.today ?? '2026-11-21'),
    } as unknown as OrganizationReadApi;

    return {
      tx,
      seatLedger,
      lockPeriodAndLine,
      buyForItems,
      notifySeatsBought,
      authorize,
      openTasks,
      service: new SeatPurchaseRouteService(runner, seatLedger, batch, tasks, gate, sharedPool, organizationReads, {
        attachRequiredEvidence: jest.fn().mockResolvedValue(['proof']),
      } as unknown as CatalogApi),
    };
  }

  it('creates one MUA purchase + n GRANT changes, notifies R1, and returns expectedAmount rounded once (7,333,333)', async () => {
    const { service, lockPeriodAndLine, buyForItems, notifySeatsBought, tx } = build();

    const result = await service.purchase(actor, ID_1, {
      purchasedOn: '2026-11-21',
      evidenceDocumentIds: ['proof'],
      items: [
        { requestId: REQ_1, beneficiaryEmployeeId: EMP_1, taskId: TASK_1 },
        { requestId: REQ_2, beneficiaryEmployeeId: EMP_2 },
      ],
    });

    expect(lockPeriodAndLine).toHaveBeenCalledWith(tx, 'sub-1', ID_1);
    expect(buyForItems).toHaveBeenCalled();
    expect(notifySeatsBought).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ subscriptionId: 'sub-1', seatPurchaseId: ID_2, quantity: 2 }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        id: ID_2,
        code: 'MUA-000001',
        quantity: 2,
        purchasedOn: '2026-11-21',
        invoiceObligation: 'WORKING_DAYS',
        invoiceDueOn: '2026-11-27',
        expectedAmount: { amount: '7333333', currency: 'VND' },
      }),
    );
    expect(result.changes).toHaveLength(2);
  });

  it('throws 404 SeatPurchaseLineNotFoundError when line does not exist', async () => {
    await expect(build({ context: null }).service.purchase(actor, ID_1, oneItem)).rejects.toBeInstanceOf(
      SeatPurchaseLineNotFoundError,
    );
  });

  it('delegates authority checks (with taskId) BEFORE line/date/item checks', async () => {
    const { service, authorize } = build({
      context: { ...baseLineContext, period: { ...baseLineContext.period, status: 'DRAFT' as 'ACTIVE' } },
      notInChargeEmployees: [EMP_2],
    });
    await expect(
      service.purchase(actor, ID_1, {
        purchasedOn: '2026-11-21',
        evidenceDocumentIds: ['proof'],
        items: [
          { requestId: REQ_1, beneficiaryEmployeeId: EMP_1, taskId: TASK_1 },
          { requestId: REQ_2, beneficiaryEmployeeId: EMP_2 },
        ],
      }),
    ).rejects.toMatchObject({ items: [{ requestId: REQ_2, beneficiaryEmployeeId: EMP_2 }] });
    expect(authorize).toHaveBeenCalledWith(
      undefined,
      actor,
      expect.arrayContaining([expect.objectContaining({ beneficiaryEmployeeId: EMP_1, taskId: TASK_1 })]),
      expect.any(Date),
    );
  });

  it('throws EmployeeNotStartedError (409) when beneficiary has not started', async () => {
    await expect(build({ notStartedEmployees: [EMP_1] }).service.purchase(actor, ID_1, oneItem)).rejects.toBeInstanceOf(
      EmployeeNotStartedError,
    );
  });

  it('checks line purchasability (step 2) before date bounds (step 3)', async () => {
    const { service } = build({
      context: { ...baseLineContext, period: { ...baseLineContext.period, seatCounting: 'MEMBERS' as 'FIXED' } },
      today: '2026-11-21',
    });
    await expect(
      service.purchase(actor, ID_1, {
        purchasedOn: '2026-10-01',
        items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
      }),
    ).rejects.toMatchObject({ name: SeatPurchaseLineNotPurchasableError.name, reason: 'NOT_FIXED_SEAT_COUNTING' });
  });

  it('checks closed month (step 3)', async () => {
    await expect(build({ today: '2026-12-05' }).service.purchase(actor, ID_1, oneItem)).rejects.toBeInstanceOf(
      SeatLedgerEffectiveInClosedMonthError,
    );
  });

  it('throws SeatPurchaseItemNotPendingError with details.items when request not spend-approved or already has TOP_UP', async () => {
    const { service } = build({ spendApprovedKeys: [`${REQ_1}:${EMP_1}`], existingTopUp: [`${REQ_1}:${EMP_1}`] });
    await expect(service.purchase(actor, ID_1, twoBody)).rejects.toMatchObject({
      name: SeatPurchaseItemNotPendingError.name,
      items: twoItems,
    });
  });

  it('throws SeatPurchaseStockAvailableError when n > pending - free', async () => {
    await expect(build({ pendingCount: 3, free: 2 }).service.purchase(actor, ID_1, twoBody)).rejects.toMatchObject({
      name: SeatPurchaseStockAvailableError.name,
      free: 2,
    });
  });

  it('Ca 1 tierStepSeats: records TIER_STEP purchase, updates minimumSeats, notifies Finance, returns 55,000,000', async () => {
    const { service, seatLedger, tx } = build({
      context: {
        ...baseLineContext,
        line: { ...baseLineContext.line, monthlyUnitPriceMinor: 150_000n, minimumSeats: 50 },
      },
      pendingCount: 1,
      free: 0,
    });
    const recordTierStep = jest.fn().mockResolvedValue({
      purchase: makePurchase('MUA-000002', 'TIER_STEP', 50),
      change: makeChange('chg-ts', REQ_1, EMP_1, 50, 'VENDOR_RECORD'),
    });
    Object.assign(seatLedger, { recordTierStep, notifyVendorRecorded: jest.fn().mockResolvedValue(1) });
    const res = await service.purchase(actor, ID_1, { ...oneItem, tierStepSeats: 50 });
    expect(recordTierStep).toHaveBeenCalledWith(tx, expect.anything(), expect.objectContaining({ tierStepSeats: 50 }));
    expect(res.expectedAmount).toEqual({ amount: '55000000', currency: 'VND' });
  });

  it('M2: opens tasks for waiting items and enforces reason when seats are in revocation', async () => {
    const { service: needReason } = build({ openTasks: [], inRevocation: 1 });
    await expect(needReason.purchase(actor, ID_1, oneItem)).rejects.toBeInstanceOf(PurchaseReasonRequiredError);

    const opened: GrantBatchTask[] = [
      { requestId: REQ_1, beneficiaryEmployeeId: EMP_1, taskId: TASK_1, warnings: [], otherWorkspaces: [] },
    ];
    const { service, openTasks } = build({ openTasks: [], inRevocation: 1, openedTasks: opened });
    const res = await service.purchase(actor, ID_1, { ...oneItem, reason: 'Urgent onboarding' });
    expect(openTasks).toHaveBeenCalledWith(
      expect.anything(),
      actor,
      expect.anything(),
      expect.objectContaining({ reason: 'Urgent onboarding' }),
    );
    expect(res.tasks).toEqual(opened);

    const { service: ending } = build({ openTasks: [], isEnding: true });
    await expect(ending.purchase(actor, ID_1, oneItem)).rejects.toMatchObject({ problem: 'NOT_GRANTABLE' });
  });

  it('VD-S9j returns expectedAmount 320,000 for standard and tier-step purchases when renewalDate and endDate are null', async () => {
    const figma = {
      ...baseLineContext,
      line: { ...baseLineContext.line, monthlyUnitPriceMinor: 310_000n, ledgerOpenedOn: '2026-11-05' },
      period: {
        ...baseLineContext.period,
        billingCycle: 'MONTHLY' as const,
        startDate: '2026-11-05',
        renewalDate: null,
        endDate: null,
      },
    };
    const std = await build({ context: figma, today: '2026-12-20' }).service.purchase(actor, ID_1, {
      ...twoBody,
      purchasedOn: '2026-12-20',
    });
    expect(std.expectedAmount).toEqual({ amount: '320000', currency: 'VND' });

    const { service: tsSvc, seatLedger } = build({ context: figma, today: '2026-12-20', pendingCount: 1 });
    Object.assign(seatLedger, {
      recordTierStep: jest.fn().mockResolvedValue({
        purchase: makePurchase('MUA-000009', 'TIER_STEP', 2),
        change: makeChange('chg-ts', REQ_1, EMP_1, 2, 'VENDOR_RECORD'),
      }),
      notifyVendorRecorded: jest.fn().mockResolvedValue(1),
    });
    const ts = await tsSvc.purchase(actor, ID_1, { ...oneItem, purchasedOn: '2026-12-20', tierStepSeats: 2 });
    expect(ts.expectedAmount).toEqual({ amount: '320000', currency: 'VND' });
  });
});
