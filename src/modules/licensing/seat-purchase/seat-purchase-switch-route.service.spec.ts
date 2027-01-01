import { requireEvidenceFiles } from '../../../core/evidence/evidence-files.policy';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import {
  SeatPurchaseReplacementNotMatchingError,
  SeatPurchaseStockAvailableError,
  type SeatLedgerApi,
} from '../../catalog/public/seat-ledger.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { ProvisioningGrantBatchService } from '../provisioning/provisioning-grant-batch.service';
import type { GrantBatchItem } from '../provisioning/provisioning-task.types';
import type { GrantRequestGateHook } from '../public/licensing.extension-points';
import type { SharedPoolService } from '../shared-pool/shared-pool.service';
import { SeatUpgradeService } from './upgrade/seat-upgrade.service';

const OLD_LINE = '11111111-1111-4111-8111-111111111111';
const NEW_LINE = '22222222-2222-4222-8222-222222222222';
const REQ_1 = '33333333-3333-4333-8333-333333333333';
const EMP_1 = '55555555-5555-4555-8555-555555555555';
const PUR_ID = '66666666-6666-4666-8666-666666666666';
const TASK_1 = '77777777-7777-4777-8777-777777777777';

const actor: AuthenticatedPrincipal = {
  subject: 'u-it',
  appUserId: 'u-it',
  employeeId: 'emp-it',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
  sessionId: 'sess-1',
};

function makeContext(id: string, subId: string, planId: string, price: bigint) {
  return {
    line: {
      id,
      organizationId: 'org-1',
      subscriptionId: subId,
      workspaceId: 'ws-1',
      planId,
      monthlyUnitPriceMinor: price,
      minimumSeats: null,
      ledgerOpenedOn: '2026-07-01',
      renewedFromLineId: null,
      closedOn: null,
      closedReason: null,
      createdAt: new Date('2026-07-01T00:00:00.000Z'),
      updatedAt: new Date('2026-07-01T00:00:00.000Z'),
    },
    plan: { id: planId, name: planId, provisioningType: 'K2' as const },
    period: {
      id: subId,
      organizationId: 'org-1',
      workspaceId: 'ws-1',
      kind: 'TERM' as const,
      status: 'ACTIVE' as const,
      seatCounting: 'FIXED' as const,
      allowsMidTermReduction: false,
      commitmentTermMonths: 12,
      billingCycle: 'ANNUAL' as const,
      invoicedLater: false,
      startDate: '2026-07-01',
      endDate: '2027-06-30',
      renewalDate: '2027-07-01',
      responsibleItAdminEmployeeId: 'emp-resp',
    },
  };
}

describe('SeatUpgradeService (SPEC-D6-M6 mid-term seat upgrade)', () => {
  function build(
    over: {
      oldSubId?: string;
      newSubId?: string;
      oldPrice?: bigint;
      newPrice?: bigint;
      source?: { assignmentId: string; planId: string; subscriptionId: string | null } | null;
      newFree?: number;
      today?: string;
      period?: {
        billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'OTHER';
        startDate?: string | null;
        renewalDate?: string | null;
        endDate?: string | null;
      };
    } = {},
  ) {
    const tx = {} as DbTx;
    const oldSubId = over.oldSubId ?? 'sub-1';
    const newSubId = over.newSubId ?? 'sub-1';
    const oldCtxBase = makeContext(OLD_LINE, oldSubId, 'plan-std', over.oldPrice ?? 500_000n);
    const newCtxBase = makeContext(NEW_LINE, newSubId, 'plan-pro', over.newPrice ?? 2_500_000n);
    const oldCtx = { ...oldCtxBase, period: { ...oldCtxBase.period, ...over.period } };
    const newCtx = { ...newCtxBase, period: { ...newCtxBase.period, ...over.period } };
    const order: string[] = [];

    const lockPeriodsAndLines = jest.fn().mockResolvedValue([oldCtx.line, newCtx.line]);
    const recordVendor = jest.fn().mockImplementation(() => {
      order.push('recordVendor');
      return Promise.resolve({
        purchase: null,
        change: {
          id: 'chg-red',
          effectiveOn: over.today ?? '2026-11-21',
          delta: -1,
          reason: 'REDUCE',
          source: 'VENDOR_RECORD',
          basis: 'REQUEST_ITEM',
          requestId: REQ_1,
          beneficiaryEmployeeId: EMP_1,
          seatPurchaseId: null,
        },
      });
    });
    const buyForItems = jest.fn().mockImplementation(() => {
      order.push('buyForItems');
      return Promise.resolve({
        purchase: {
          id: PUR_ID,
          organizationId: 'org-1',
          subscriptionLineId: NEW_LINE,
          replacesLineId: OLD_LINE,
          code: 'MUA-000003',
          kind: 'TOP_UP',
          purchasedOn: '2026-11-21',
          quantity: 1,
          invoiceObligation: 'WORKING_DAYS',
          invoiceDueOn: '2026-11-27',
          recordedByEmployeeId: 'emp-it',
          recordedAt: new Date('2026-11-21T08:00:00.000Z'),
        },
        changes: [
          {
            id: 'chg-add',
            effectiveOn: '2026-11-21',
            delta: 1,
            reason: 'TOP_UP',
            source: 'GRANT',
            basis: 'REQUEST_ITEM',
            requestId: REQ_1,
            beneficiaryEmployeeId: EMP_1,
            seatPurchaseId: PUR_ID,
          },
        ],
      });
    });
    const seatLedger = {
      findWithPurchaseContext: jest.fn((id: string) =>
        Promise.resolve(id === NEW_LINE ? newCtx : id === OLD_LINE ? oldCtx : null),
      ),
      lockPeriodsAndLines,
      existingTopUpItems: jest.fn().mockResolvedValue(new Set()),
      recordVendor,
      buyForItems,
      notifySeatsBought: jest.fn().mockResolvedValue(1),
    } as unknown as SeatLedgerApi;

    const completeIn = jest.fn().mockImplementation(() => {
      order.push('completeIn');
      return Promise.resolve(undefined);
    });
    const openTasks = jest.fn().mockImplementation(() => {
      order.push('openTasks');
      return Promise.resolve([
        { requestId: REQ_1, beneficiaryEmployeeId: EMP_1, taskId: TASK_1, warnings: [], otherWorkspaces: [] },
      ]);
    });
    const batch = {
      authorize: jest.fn().mockResolvedValue(new Map([[`${REQ_1}:${EMP_1}`, false]])),
      plan: jest.fn((_actor, items: readonly GrantBatchItem[], line: { subscriptionId: string }) =>
        Promise.resolve({
          planned: { entries: items.map((item) => ({ item, planned: {}, subscriptionId: line.subscriptionId })) },
          refused: [],
        }),
      ),
      lockPeople: jest.fn().mockResolvedValue(undefined),
      lockSwitchScope: jest
        .fn()
        .mockResolvedValue(
          over.source === undefined
            ? { assignmentId: 'asg-old', planId: 'plan-std', subscriptionId: oldSubId }
            : over.source,
        ),
      claimRequests: jest.fn((_tx, planned: { entries: { item: GrantBatchItem }[] }) =>
        Promise.resolve({
          claimed: { entries: planned.entries.map((e) => ({ ...e, claimed: { status: 'GRANTABLE' } })) },
          refused: [],
        }),
      ),
      lockPeriods: jest.fn().mockResolvedValue(undefined),
      openTasks,
      completeIn,
    } as unknown as ProvisioningGrantBatchService;

    const lockSeatTarget = jest.fn().mockImplementation((_tx, input: { planId: string }) => {
      order.push(`lockPlan:${input.planId}`);
      return Promise.resolve({ planId: input.planId });
    });
    const catalog = {
      attachRequiredEvidence: jest.fn(
        (_tx: unknown, _actor: unknown, input: { purpose: string; documentIds?: readonly string[] }) => {
          requireEvidenceFiles(input.documentIds, {
            field: 'evidenceDocumentIds',
            purpose: input.purpose,
            maxFiles: 3,
          });
          return Promise.resolve([...(input.documentIds ?? [])]);
        },
      ),
      lockSeatTarget,
    } as unknown as CatalogApi;

    const sharedPool = {
      isEnding: jest.fn().mockResolvedValue(false),
      purchaseDemandOfWorkspace: jest.fn().mockResolvedValue({
        stock: { free: over.newFree ?? 0, inRevocation: 0 },
        pendingCount: 0,
      }),
    } as unknown as SharedPoolService;

    const service = new SeatUpgradeService(
      { run: jest.fn((fn: (t: DbTx) => Promise<unknown>) => fn(tx)) } as unknown as TransactionRunner,
      { businessToday: jest.fn().mockResolvedValue(over.today ?? '2026-11-21') } as unknown as OrganizationReadApi,
      seatLedger,
      batch,
      sharedPool,
      catalog,
      { get: () => ({ countGrantable: jest.fn().mockResolvedValue(0) }) } as unknown as GrantRequestGateHook,
    );

    return { tx, service, order, lockPeriodsAndLines, recordVendor, buyForItems, completeIn };
  }

  it('upgrades within one subscription in lock order, completes before REDUCE -1 on today, and returns 14,666,667', async () => {
    const { tx, service, order, lockPeriodsAndLines, recordVendor, buyForItems, completeIn } = build({
      today: '2026-11-23',
    });

    const res = await service.upgrade(actor, NEW_LINE, OLD_LINE, {
      purchasedOn: '2026-11-21',
      evidenceDocumentIds: ['proof'],
      items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
      replacesFromLineId: OLD_LINE,
    });

    expect(lockPeriodsAndLines).toHaveBeenCalledWith(tx, ['sub-1', 'sub-1'], [NEW_LINE, OLD_LINE]);
    expect(buyForItems).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ id: NEW_LINE }),
      [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
      '2026-11-21',
      expect.objectContaining({ alreadyLocked: true, replacesLineId: OLD_LINE }),
    );
    expect(completeIn).toHaveBeenCalledWith(
      tx,
      actor,
      TASK_1,
      { evidence: 'Nâng ghế, lần mua MUA-000003', organizationId: 'org-1' },
      expect.any(Date),
    );
    expect(recordVendor).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ id: OLD_LINE }),
      expect.objectContaining({
        delta: -1,
        effectiveOn: '2026-11-23',
        requestId: REQ_1,
        beneficiaryEmployeeId: EMP_1,
      }),
    );
    expect(order).toEqual([
      'buyForItems',
      'lockPlan:plan-pro',
      'lockPlan:plan-std',
      'openTasks',
      'completeIn',
      'recordVendor',
    ]);
    expect(res.expectedAmount).toEqual({ amount: '14666667', currency: 'VND' });
    expect(res.changes.map((c) => c.delta)).toEqual([-1, 1]);
    expect(res.tasks).toHaveLength(1);
  });

  it('requires evidence file before upgrading a seat', async () => {
    const { service, buyForItems } = build();
    await expect(
      service.upgrade(actor, NEW_LINE, OLD_LINE, {
        purchasedOn: '2026-11-21',
        items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
        replacesFromLineId: OLD_LINE,
      }),
    ).rejects.toMatchObject({ code: 'EVIDENCE_FILE_REQUIRED', purpose: 'SEAT_CHANGE_EVIDENCE' });
    expect(buyForItems).not.toHaveBeenCalled();
  });

  it('refuses with REPLACEMENT_NOT_MATCHING before stock check when not a switch, different subscription, or not higher price', async () => {
    for (const bad of [
      { source: null, newFree: 1 },
      { oldSubId: 'sub-old', newSubId: 'sub-new', newFree: 1 },
      { oldPrice: 2_500_000n, newPrice: 500_000n, newFree: 1 },
      { oldPrice: 500_000n, newPrice: 500_000n, newFree: 1 },
    ]) {
      const { service } = build(bad);
      await expect(
        service.upgrade(actor, NEW_LINE, OLD_LINE, {
          purchasedOn: '2026-11-21',
          evidenceDocumentIds: ['proof'],
          items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
          replacesFromLineId: OLD_LINE,
        }),
      ).rejects.toBeInstanceOf(SeatPurchaseReplacementNotMatchingError);
    }
  });

  it('refuses with STOCK_AVAILABLE when target line already has free seats', async () => {
    const { service } = build({ newFree: 1 });
    await expect(
      service.upgrade(actor, NEW_LINE, OLD_LINE, {
        purchasedOn: '2026-11-21',
        evidenceDocumentIds: ['proof'],
        items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
        replacesFromLineId: OLD_LINE,
      }),
    ).rejects.toBeInstanceOf(SeatPurchaseStockAvailableError);
  });

  it('VD-S9j returns expectedAmount 160,000 for mid-term upgrade when renewalDate and endDate are null', async () => {
    const { service } = build({
      oldPrice: 310_000n,
      newPrice: 620_000n,
      today: '2026-12-20',
      period: { billingCycle: 'MONTHLY', startDate: '2026-11-05', renewalDate: null, endDate: null },
    });
    const res = await service.upgrade(actor, NEW_LINE, OLD_LINE, {
      purchasedOn: '2026-12-20',
      evidenceDocumentIds: ['proof'],
      items: [{ requestId: REQ_1, beneficiaryEmployeeId: EMP_1 }],
      replacesFromLineId: OLD_LINE,
    });
    expect(res.expectedAmount).toEqual({ amount: '160000', currency: 'VND' });
  });
});
