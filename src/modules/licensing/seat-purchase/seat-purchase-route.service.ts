import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { retryOnceOnDeadlock } from '../../../infrastructure/database/retry-once-on-deadlock';
import {
  TransactionRunner,
  TransientDatabaseError,
  type DbTx,
} from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  SeatLedgerApi,
  SeatLedgerBelowOccupancyError,
  SeatPurchaseItemNotPendingError,
  SeatPurchaseLineNotFoundError,
  SeatPurchaseStockAvailableError,
  assertLinePurchasableForPurchase,
  assertPurchaseDateWithinBounds,
  assertPurchaseModeValid,
  assertStockAllowsSeatPurchase,
  seatPurchaseExpectedAmount,
  type SeatPurchaseRecord,
  type SeatPurchaseRefItem,
} from '../../catalog/public/seat-ledger.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { ForwardPeriodsMovedError, ProvisioningSubscriptionError } from '../public/licensing.errors';
import { ProvisioningGrantBatchService } from '../provisioning/provisioning-grant-batch.service';
import { grantBatchItemKey, type GrantBatchItem } from '../provisioning/provisioning-task.types';
import { ProvisioningTaskRepo } from '../provisioning/provisioning-task.repo';
import { GrantRequestGateHook } from '../public/licensing.extension-points';
import { PurchaseReasonRequiredError } from '../shared-pool/shared-pool.errors';
import { SharedPoolService } from '../shared-pool/shared-pool.service';
import type { SeatPurchaseBody, SeatPurchaseWire } from './seat-purchase.dto';
import {
  computeSwitchExpectedMinor,
  indexOpenTasks,
  isOpenItemValid,
  pairKey,
  toSeatPurchaseWire,
} from './seat-purchase.mapper';

type PurchaseContext = NonNullable<Awaited<ReturnType<SeatLedgerApi['findWithPurchaseContext']>>>;
type LockedLine = NonNullable<Awaited<ReturnType<SeatLedgerApi['lockPeriodAndLine']>>>;
type PlannedGrantBatch = Awaited<ReturnType<ProvisioningGrantBatchService['plan']>>['planned'];

interface SingleLineRunParams {
  lineId: string;
  context: PurchaseContext;
  input: SeatPurchaseBody;
  now: Date;
  today: BusinessDate;
  openTaskItems: readonly GrantBatchItem[];
  waitingItems: readonly GrantBatchItem[];
  planned: PlannedGrantBatch;
  planRefused: readonly GrantBatchItem[];
}

/**
 * Records a batch seat purchase (`MUA-xxxxxx`, `TOP_UP`), a vendor tier-step purchase (`TIER_STEP`), or a single-seat
 * line switch (`replacesFromLineId`) on a subscription line, opening grant tasks in the same transaction for approved
 * waiting requests (`SPEC M2`).
 * Lock order: people (tier 1) -> evidence (tier 3c) -> requests (tier 4) -> periods (tier 6) -> lines (tier 6c) -> seat_changes (tier 6d) -> assignments/tasks (tier 7/8).
 */
@Injectable()
export class SeatPurchaseRouteService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly seatLedger: SeatLedgerApi,
    private readonly batch: ProvisioningGrantBatchService,
    private readonly tasks: ProvisioningTaskRepo,
    private readonly gate: GrantRequestGateHook,
    private readonly sharedPool: SharedPoolService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
  ) {}

  async purchase(actor: AuthenticatedPrincipal, lineId: string, input: SeatPurchaseBody): Promise<SeatPurchaseWire> {
    assertPurchaseModeValid({
      itemCount: input.items.length,
      tierStepSeats: input.tierStepSeats,
      replacesFromLineId: input.replacesFromLineId,
      targetLineId: lineId,
    });
    const now = new Date();
    const today = await this.organizationReads.businessToday(now);
    if (input.replacesFromLineId !== undefined) {
      const replacesFromLineId = input.replacesFromLineId;
      return this.runner.run((tx) => this.purchaseWithSwitch(tx, actor, lineId, replacesFromLineId, input, now, today));
    }

    return retryOnceOnDeadlock(() => this.purchaseSingleLineWithRetry(actor, lineId, input, now, today));
  }

  private async purchaseSingleLineWithRetry(
    actor: AuthenticatedPrincipal,
    lineId: string,
    input: SeatPurchaseBody,
    now: Date,
    today: BusinessDate,
  ): Promise<SeatPurchaseWire> {
    const context = await this.seatLedger.findWithPurchaseContext(lineId);
    if (!context) throw new SeatPurchaseLineNotFoundError();
    await this.batch.authorize(undefined, actor, input.items, now);
    const { openTaskItems, waitingItems } = await this.splitItems(undefined, input.items, context.plan.id);
    const { planned, refused: planRefused } = await this.batch.plan(
      actor,
      waitingItems,
      { planId: context.plan.id, subscriptionId: context.period.id },
      today,
    );

    for (let retries = 0; ; retries += 1) {
      try {
        return await this.runner.run((tx) =>
          this.purchaseSingleLineInTx(tx, actor, {
            lineId,
            context,
            input,
            now,
            today,
            openTaskItems,
            waitingItems,
            planned,
            planRefused,
          }),
        );
      } catch (error) {
        if (!(error instanceof ForwardPeriodsMovedError)) throw error;
        if (retries === 3) throw new TransientDatabaseError(undefined, error);
      }
    }
  }

  private async purchaseSingleLineInTx(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: SingleLineRunParams,
  ): Promise<SeatPurchaseWire> {
    const { lineId, context, input, now, today, openTaskItems, waitingItems, planned, planRefused } = params;
    await this.batch.lockPeople(tx, planned);
    const substitutes = await this.batch.authorize(tx, actor, input.items, now);
    const evidenceDocumentIds = await this.attachEvidence(tx, actor, lineId, input, now);
    const { claimed, refused: claimRefused } = await this.batch.claimRequests(tx, planned);
    await this.batch.lockPeriods(tx, context.period.id);
    const lockedLine = await this.seatLedger.lockPeriodAndLine(tx, context.period.id, lineId);
    if (!lockedLine) throw new SeatPurchaseLineNotFoundError();

    if (
      waitingItems.length > 0 &&
      context.period.status === 'ACTIVE' &&
      (await this.sharedPool.isEnding(tx, context.period.id))
    ) {
      throw new ProvisioningSubscriptionError('NOT_GRANTABLE');
    }
    this.assertSingleLineDates(context, lockedLine, input, today, waitingItems.length > 0);
    await this.assertSingleLineItems(tx, {
      allItems: input.items,
      openTaskItems,
      waitingItems,
      planId: context.plan.id,
      refused: [...planRefused, ...claimRefused],
    });
    const reason = input.reason?.trim() || null;
    await this.assertSingleLineStockAndReason(tx, {
      context,
      purchasedOn: input.purchasedOn,
      today,
      openTaskCount: openTaskItems.length,
      waitingCount: waitingItems.length,
      reason,
    });

    const wire =
      input.tierStepSeats !== undefined
        ? await this.executeTierStep(tx, actor, {
            context,
            lockedLine,
            input,
            tierStepSeats: input.tierStepSeats,
            today,
            evidenceDocumentIds,
          })
        : await this.executeStandard(tx, actor, { context, lockedLine, input, today, evidenceDocumentIds });

    const openedTasks =
      claimed.entries.length > 0 ? await this.batch.openTasks(tx, actor, claimed, { reason, substitutes }) : [];

    return { ...wire, tasks: openedTasks };
  }

  private assertSingleLineDates(
    context: PurchaseContext,
    lockedLine: LockedLine,
    input: SeatPurchaseBody,
    today: BusinessDate,
    hasWaiting: boolean,
  ): void {
    assertLinePurchasableForPurchase({
      line: lockedLine,
      period: context.period,
      provisioningType: context.plan.provisioningType,
      purchasedOn: input.purchasedOn,
    });
    assertPurchaseDateWithinBounds({
      purchasedOn: input.purchasedOn,
      today,
      periodStartDate: context.period.startDate,
    });
    if (hasWaiting && input.purchasedOn !== today) {
      assertLinePurchasableForPurchase({
        line: lockedLine,
        period: context.period,
        provisioningType: context.plan.provisioningType,
        purchasedOn: today,
      });
    }
  }

  private async splitItems(tx: DbTx | undefined, items: readonly GrantBatchItem[], planId: string) {
    const openTasks = await this.tasks.findOpenGrantTasksForItems(tx, items, planId);
    const openKeys = new Set(openTasks.map((t) => pairKey(t.requestId, t.employeeId)));
    const openTaskItems: GrantBatchItem[] = [];
    const waitingItems: GrantBatchItem[] = [];
    for (const item of items) {
      if (openKeys.has(grantBatchItemKey(item))) openTaskItems.push(item);
      else waitingItems.push(item);
    }

    return { openTaskItems, waitingItems };
  }

  private async assertSingleLineItems(
    tx: DbTx,
    params: {
      allItems: readonly GrantBatchItem[];
      openTaskItems: readonly GrantBatchItem[];
      waitingItems: readonly GrantBatchItem[];
      planId: string;
      refused: readonly GrantBatchItem[];
    },
  ): Promise<void> {
    const taskByPair = indexOpenTasks(await this.tasks.findOpenGrantTasksForItems(tx, params.allItems, params.planId));
    const toppedUpKeys = await this.seatLedger.existingTopUpItems(params.allItems, tx);
    const approvedOpenKeys =
      params.openTaskItems.length > 0
        ? await this.gate.get().checkSeatPurchaseItems(tx, params.openTaskItems, params.planId)
        : new Set<string>();
    const failedKeys = new Set(params.refused.map(grantBatchItemKey));
    for (const item of params.waitingItems) {
      const key = grantBatchItemKey(item);
      if (taskByPair.has(key) || toppedUpKeys.has(key)) failedKeys.add(key);
    }
    for (const item of params.openTaskItems) {
      if (!isOpenItemValid(item, taskByPair, approvedOpenKeys, toppedUpKeys)) failedKeys.add(grantBatchItemKey(item));
    }
    const failed: SeatPurchaseRefItem[] = params.allItems
      .filter((item) => failedKeys.has(grantBatchItemKey(item)))
      .map(({ requestId, beneficiaryEmployeeId }) => ({ requestId, beneficiaryEmployeeId }));
    if (failed.length > 0) throw new SeatPurchaseItemNotPendingError(failed);
  }

  private async assertSingleLineStockAndReason(
    tx: DbTx,
    params: {
      context: PurchaseContext;
      purchasedOn: BusinessDate;
      today: BusinessDate;
      openTaskCount: number;
      waitingCount: number;
      reason: string | null;
    },
  ): Promise<void> {
    const { context, purchasedOn, today, openTaskCount, waitingCount, reason } = params;
    if (waitingCount > 0) {
      const todayDemand = await this.sharedPool.purchaseDemandOfWorkspace(tx, {
        planId: context.plan.id,
        subscriptionId: context.period.id,
        day: today,
      });
      const stillWaiting = await this.gate.get().countGrantable(tx, context.plan.id);
      if (todayDemand.stock.free > stillWaiting) {
        throw new SeatPurchaseStockAvailableError(todayDemand.stock.free);
      }
      if (todayDemand.stock.inRevocation > 0 && reason === null) {
        throw new PurchaseReasonRequiredError();
      }
    }
    if (openTaskCount > 0) {
      await this.verifyStock(
        tx,
        { planId: context.plan.id, subscriptionId: context.period.id, day: purchasedOn },
        openTaskCount,
      );
    }
  }

  private async executeStandard(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: {
      context: PurchaseContext;
      lockedLine: LockedLine;
      input: SeatPurchaseBody;
      today: BusinessDate;
      evidenceDocumentIds: readonly string[];
    },
  ): Promise<SeatPurchaseWire> {
    const { context, lockedLine, input, today, evidenceDocumentIds } = params;
    const { purchase, changes } = await this.seatLedger.buyForItems(
      tx,
      lockedLine,
      input.items.map(({ requestId, beneficiaryEmployeeId }) => ({ requestId, beneficiaryEmployeeId })),
      input.purchasedOn,
      { actor, alreadyLocked: true, checkClosedMonth: false, today, evidenceDocumentIds },
    );
    await this.notifyBought(tx, actor, context, lockedLine.id, purchase);
    const expectedMinor = seatPurchaseExpectedAmount({
      seats: purchase.quantity,
      monthlyUnitPriceMinor: context.line.monthlyUnitPriceMinor,
      billingCycle: context.period.billingCycle,
      renewalDate: context.period.renewalDate,
      endDate: context.period.endDate,
      purchasedOn: input.purchasedOn,
    });
    return toSeatPurchaseWire(purchase, changes, expectedMinor, []);
  }

  private async executeTierStep(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: {
      context: PurchaseContext;
      lockedLine: LockedLine;
      input: SeatPurchaseBody;
      tierStepSeats: number;
      today: BusinessDate;
      evidenceDocumentIds: readonly string[];
    },
  ): Promise<SeatPurchaseWire> {
    const { context, lockedLine, input, tierStepSeats, today, evidenceDocumentIds } = params;
    const item = input.items[0];
    const { purchase, change } = await this.seatLedger.recordTierStep(tx, lockedLine, {
      tierStepSeats,
      evidenceDocumentIds,
      effectiveOn: input.purchasedOn,
      note: `Tier step +${tierStepSeats} seat(s)`,
      requestId: item.requestId,
      beneficiaryEmployeeId: item.beneficiaryEmployeeId,
      actor,
      alreadyLocked: true,
      checkClosedMonth: false,
      today,
    });
    if (!purchase) throw new Error('Tier-step purchase record was not created.');
    await this.notifyBought(tx, actor, context, lockedLine.id, purchase);
    await this.seatLedger.notifyVendorRecorded(tx, {
      organizationId: context.period.organizationId,
      subscriptionId: context.period.id,
      subscriptionLineId: lockedLine.id,
      seatChangeId: change.id,
      delta: change.delta,
      effectiveOn: change.effectiveOn,
      outOfProcess: false,
      responsibleItAdminEmployeeId: context.period.responsibleItAdminEmployeeId,
      notifyR1: false,
      notifyFinance: true,
      actor,
    });
    const expectedMinor = seatPurchaseExpectedAmount({
      seats: tierStepSeats,
      monthlyUnitPriceMinor: context.line.monthlyUnitPriceMinor,
      billingCycle: context.period.billingCycle,
      renewalDate: context.period.renewalDate,
      endDate: context.period.endDate,
      purchasedOn: input.purchasedOn,
    });
    return toSeatPurchaseWire(purchase, [change], expectedMinor, []);
  }

  private async purchaseWithSwitch(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    newLineId: string,
    oldLineId: string,
    input: SeatPurchaseBody,
    now: Date,
    today: BusinessDate,
  ): Promise<SeatPurchaseWire> {
    const [newContext, oldContext] = [
      await this.seatLedger.findWithPurchaseContext(newLineId, tx),
      await this.seatLedger.findWithPurchaseContext(oldLineId, tx),
    ];
    if (!newContext || !oldContext || newContext.period.organizationId !== oldContext.period.organizationId) {
      throw new SeatPurchaseLineNotFoundError();
    }
    const lockedLines = await this.seatLedger.lockPeriodsAndLines(
      tx,
      [newContext.period.id, oldContext.period.id],
      [newLineId, oldLineId],
    );
    const lockedNew = lockedLines.find((l) => l.id === newLineId);
    const lockedOld = lockedLines.find((l) => l.id === oldLineId);
    if (!lockedNew || !lockedOld) throw new SeatPurchaseLineNotFoundError();

    await this.validateSwitchPurchase(tx, actor, { newContext, oldContext, lockedNew, lockedOld, input, now, today });

    const evidenceDocumentIds = await this.attachEvidence(tx, actor, lockedNew.id, input, now);
    const reduced = await this.seatLedger.recordVendor(tx, lockedOld, {
      delta: -1,
      effectiveOn: input.purchasedOn,
      note: `Switched seat to line ${lockedNew.id}`,
      actor,
      alreadyLocked: true,
      checkClosedMonth: false,
      today,
    });
    const item = input.items[0];
    const bought = await this.seatLedger.buyForItems(
      tx,
      lockedNew,
      [{ requestId: item.requestId, beneficiaryEmployeeId: item.beneficiaryEmployeeId }],
      input.purchasedOn,
      { actor, alreadyLocked: true, checkClosedMonth: false, today, evidenceDocumentIds },
    );
    await this.notifyBought(tx, actor, newContext, lockedNew.id, bought.purchase);

    const expectedMinor = computeSwitchExpectedMinor(
      oldContext.period,
      newContext.period,
      lockedOld.monthlyUnitPriceMinor,
      lockedNew.monthlyUnitPriceMinor,
      input.purchasedOn,
    );

    return toSeatPurchaseWire(bought.purchase, [reduced.change, ...bought.changes], expectedMinor, []);
  }

  private attachEvidence(tx: DbTx, actor: AuthenticatedPrincipal, lineId: string, input: SeatPurchaseBody, now: Date) {
    return this.catalog.attachRequiredEvidence(tx, actor, {
      owner: { kind: 'SUBSCRIPTION_LINE', id: lineId },
      purpose: 'SEAT_CHANGE_EVIDENCE',
      documentIds: input.evidenceDocumentIds,
      now,
    });
  }

  private async validateSwitchPurchase(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: {
      newContext: PurchaseContext;
      oldContext: PurchaseContext;
      lockedNew: LockedLine;
      lockedOld: LockedLine;
      input: SeatPurchaseBody;
      now: Date;
      today: BusinessDate;
    },
  ): Promise<void> {
    const { newContext, oldContext, lockedNew, lockedOld, input, now, today } = params;
    await this.batch.authorize(tx, actor, input.items, now);
    for (const [line, ctx] of [
      [lockedNew, newContext],
      [lockedOld, oldContext],
    ] as const) {
      assertLinePurchasableForPurchase({
        line,
        period: ctx.period,
        provisioningType: ctx.plan.provisioningType,
        purchasedOn: input.purchasedOn,
      });
      assertPurchaseDateWithinBounds({
        purchasedOn: input.purchasedOn,
        today,
        periodStartDate: ctx.period.startDate,
      });
    }
    await this.assertSingleLineItems(tx, {
      allItems: input.items,
      openTaskItems: input.items,
      waitingItems: [],
      planId: newContext.plan.id,
      refused: [],
    });
    await this.verifyStock(
      tx,
      { planId: newContext.plan.id, subscriptionId: newContext.period.id, day: input.purchasedOn },
      1,
    );
    const oldStock = await this.sharedPool.stockOf(tx, oldContext.plan.id, input.purchasedOn, 'K2');
    const oldFree = oldStock.freeBySubscription.get(oldContext.period.id);
    if (oldFree !== undefined && oldFree < 1) throw new SeatLedgerBelowOccupancyError();
  }

  private notifyBought(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    context: PurchaseContext,
    lineId: string,
    purchase: SeatPurchaseRecord,
  ): Promise<number> {
    return this.seatLedger.notifySeatsBought(tx, {
      organizationId: context.period.organizationId,
      subscriptionId: context.period.id,
      subscriptionLineId: lineId,
      seatPurchaseId: purchase.id,
      quantity: purchase.quantity,
      responsibleItAdminEmployeeId: context.period.responsibleItAdminEmployeeId,
      actor,
    });
  }

  private async verifyStock(
    tx: DbTx,
    input: { planId: string; subscriptionId: string; day: BusinessDate },
    requestedCount: number,
  ): Promise<void> {
    const { stock, pendingCount } = await this.sharedPool.purchaseDemandOfWorkspace(tx, input);
    assertStockAllowsSeatPurchase({ requestedCount, pendingCount, freeOnPurchasedOn: stock.free });
  }
}
