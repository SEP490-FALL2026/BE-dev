import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import {
  SeatLedgerApi,
  SeatPurchaseItemNotPendingError,
  SeatPurchaseLineNotFoundError,
  SeatPurchaseReplacementNotMatchingError,
  SeatPurchaseStockAvailableError,
  assertLinePurchasableForPurchase,
  assertPurchaseDateWithinBounds,
  assertPurchaseModeValid,
} from '../../../catalog/public/seat-ledger.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { ProvisioningGrantBatchService } from '../../provisioning/provisioning-grant-batch.service';
import type { GrantBatchItem } from '../../provisioning/provisioning-task.types';
import { ProvisioningSubscriptionError } from '../../public/licensing.errors';
import { GrantRequestGateHook } from '../../public/licensing.extension-points';
import { PurchaseReasonRequiredError } from '../../shared-pool/shared-pool.errors';
import { SharedPoolService } from '../../shared-pool/shared-pool.service';
import type { SeatPurchaseBody, SeatPurchaseWire } from '../seat-purchase.dto';
import { computeSwitchExpectedMinor, retryPurchaseTx, toSeatPurchaseWire } from '../seat-purchase.mapper';

type PurchaseContext = NonNullable<Awaited<ReturnType<SeatLedgerApi['findWithPurchaseContext']>>>;
type LockedLine = NonNullable<Awaited<ReturnType<SeatLedgerApi['lockPeriodAndLine']>>>;
type PlannedGrantBatch = Awaited<ReturnType<ProvisioningGrantBatchService['plan']>>['planned'];
type SwitchSource = Awaited<ReturnType<ProvisioningGrantBatchService['lockSwitchScope']>>;
type ClaimedBatch = Awaited<ReturnType<ProvisioningGrantBatchService['claimRequests']>>['claimed'];

interface ExecuteUpgradeParams {
  newContext: PurchaseContext;
  oldContext: PurchaseContext;
  lockedNew: LockedLine;
  lockedOld: LockedLine;
  item: GrantBatchItem;
  input: SeatPurchaseBody;
  now: Date;
  today: BusinessDate;
  reason: string | null;
  substitutes: ReadonlyMap<string, boolean>;
  evidenceDocumentIds: readonly string[];
  claimed: ClaimedBatch;
}

/**
 * Records a single-seat mid-term upgrade (`replacesFromLineId`) in one transaction (`SPEC-D6-M6`):
 * buys +1 on the higher-priced line (`replaces_line_id`), opens & completes the in-place switch grant without
 * requiring a second evidence file, and writes `REDUCE -1` on the old line effective today.
 * Lock order: people (1) -> evidence (3c) -> switch scope & request (4) -> periods (6) -> lines (6c) -> seat_changes (6d) -> plans (7) -> task/assignments (7/8/9).
 */
@Injectable()
export class SeatUpgradeService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly organizationReads: OrganizationReadApi,
    private readonly seatLedger: SeatLedgerApi,
    private readonly batch: ProvisioningGrantBatchService,
    private readonly sharedPool: SharedPoolService,
    private readonly catalog: CatalogApi,
    private readonly gate: GrantRequestGateHook,
  ) {}

  async upgrade(
    actor: AuthenticatedPrincipal,
    newLineId: string,
    oldLineId: string,
    input: SeatPurchaseBody,
  ): Promise<SeatPurchaseWire> {
    assertPurchaseModeValid({
      itemCount: input.items.length,
      tierStepSeats: input.tierStepSeats,
      replacesFromLineId: oldLineId,
      targetLineId: newLineId,
    });
    const now = new Date();
    const today = await this.organizationReads.businessToday(now);
    const [newContext, oldContext] = [
      await this.seatLedger.findWithPurchaseContext(newLineId),
      await this.seatLedger.findWithPurchaseContext(oldLineId),
    ];
    if (!newContext || !oldContext || newContext.period.organizationId !== oldContext.period.organizationId) {
      throw new SeatPurchaseLineNotFoundError();
    }
    await this.batch.authorize(undefined, actor, input.items, now);
    const { planned, refused: planRefused } = await this.batch.plan(
      actor,
      input.items,
      { planId: newContext.plan.id, subscriptionId: newContext.period.id },
      today,
    );

    return retryPurchaseTx(() =>
      this.runner.run((tx) =>
        this.upgradeInTx(tx, actor, {
          newLineId,
          oldLineId,
          newContext,
          oldContext,
          input,
          now,
          today,
          planned,
          planRefused,
        }),
      ),
    );
  }

  private async upgradeInTx(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: {
      newLineId: string;
      oldLineId: string;
      newContext: PurchaseContext;
      oldContext: PurchaseContext;
      input: SeatPurchaseBody;
      now: Date;
      today: BusinessDate;
      planned: PlannedGrantBatch;
      planRefused: readonly GrantBatchItem[];
    },
  ): Promise<SeatPurchaseWire> {
    const { newLineId, oldLineId, newContext, oldContext, input, now, today, planned, planRefused } = params;
    await this.batch.lockPeople(tx, planned);
    const substitutes = await this.batch.authorize(tx, actor, input.items, now);
    const evidenceDocumentIds = await this.catalog.attachRequiredEvidence(tx, actor, {
      owner: { kind: 'SUBSCRIPTION_LINE', id: newLineId },
      purpose: 'SEAT_CHANGE_EVIDENCE',
      documentIds: input.evidenceDocumentIds,
      now,
    });
    const source = await this.batch.lockSwitchScope(tx, planned);
    const { claimed, refused: claimRefused } = await this.batch.claimRequests(tx, planned);
    await this.assertItemPending(tx, input.items[0], [...planRefused, ...claimRefused]);

    const { lockedNew, lockedOld } = await this.lockLines(tx, newContext, oldContext, newLineId, oldLineId);
    this.assertReplacementMatches({ newContext, oldContext, lockedNew, lockedOld, source });
    const reason = input.reason?.trim() || null;
    await this.assertDatesStockAndReason(tx, { newContext, oldContext, lockedNew, lockedOld, input, today, reason });

    return this.executeUpgrade(tx, actor, {
      newContext,
      oldContext,
      lockedNew,
      lockedOld,
      item: input.items[0],
      input,
      now,
      today,
      reason,
      substitutes,
      evidenceDocumentIds,
      claimed,
    });
  }

  private async assertItemPending(tx: DbTx, item: GrantBatchItem, refused: readonly GrantBatchItem[]): Promise<void> {
    const toppedUp = await this.seatLedger.existingTopUpItems([item], tx);
    const key = `${item.requestId}:${item.beneficiaryEmployeeId}`;
    if (refused.length > 0 || toppedUp.has(key)) {
      throw new SeatPurchaseItemNotPendingError([
        { requestId: item.requestId, beneficiaryEmployeeId: item.beneficiaryEmployeeId },
      ]);
    }
  }

  private async lockLines(
    tx: DbTx,
    newContext: PurchaseContext,
    oldContext: PurchaseContext,
    newLineId: string,
    oldLineId: string,
  ): Promise<{ lockedNew: LockedLine; lockedOld: LockedLine }> {
    await this.batch.lockPeriods(tx, newContext.period.id);
    const lockedLines = await this.seatLedger.lockPeriodsAndLines(
      tx,
      [newContext.period.id, oldContext.period.id],
      [newLineId, oldLineId],
    );
    const lockedNew = lockedLines.find((l) => l.id === newLineId);
    const lockedOld = lockedLines.find((l) => l.id === oldLineId);
    if (!lockedNew || !lockedOld) throw new SeatPurchaseLineNotFoundError();
    return { lockedNew, lockedOld };
  }

  private assertReplacementMatches(params: {
    newContext: PurchaseContext;
    oldContext: PurchaseContext;
    lockedNew: LockedLine;
    lockedOld: LockedLine;
    source: SwitchSource;
  }): void {
    const { newContext, oldContext, lockedNew, lockedOld, source } = params;
    const sameSubscription = newContext.period.id === oldContext.period.id;
    const sourceMatches =
      source !== null && source.planId === oldContext.plan.id && source.subscriptionId === oldContext.period.id;
    if (!sameSubscription || !sourceMatches) throw new SeatPurchaseReplacementNotMatchingError();
    if (lockedNew.monthlyUnitPriceMinor <= lockedOld.monthlyUnitPriceMinor) {
      throw new SeatPurchaseReplacementNotMatchingError();
    }
  }

  private async assertDatesStockAndReason(
    tx: DbTx,
    params: {
      newContext: PurchaseContext;
      oldContext: PurchaseContext;
      lockedNew: LockedLine;
      lockedOld: LockedLine;
      input: SeatPurchaseBody;
      today: BusinessDate;
      reason: string | null;
    },
  ): Promise<void> {
    const { newContext, oldContext, lockedNew, lockedOld, input, today, reason } = params;
    if (newContext.period.status === 'ACTIVE' && (await this.sharedPool.isEnding(tx, newContext.period.id))) {
      throw new ProvisioningSubscriptionError('NOT_GRANTABLE');
    }
    assertLinePurchasableForPurchase({
      line: lockedNew,
      period: newContext.period,
      provisioningType: newContext.plan.provisioningType,
      purchasedOn: input.purchasedOn,
    });
    assertPurchaseDateWithinBounds({
      purchasedOn: input.purchasedOn,
      today,
      periodStartDate: newContext.period.startDate,
    });
    if (input.purchasedOn !== today) {
      assertLinePurchasableForPurchase({
        line: lockedNew,
        period: newContext.period,
        provisioningType: newContext.plan.provisioningType,
        purchasedOn: today,
      });
    }
    assertLinePurchasableForPurchase({
      line: lockedOld,
      period: oldContext.period,
      provisioningType: oldContext.plan.provisioningType,
      purchasedOn: today,
    });

    const todayDemand = await this.sharedPool.purchaseDemandOfWorkspace(tx, {
      planId: newContext.plan.id,
      subscriptionId: newContext.period.id,
      day: today,
    });
    const stillWaiting = await this.gate.get().countGrantable(tx, newContext.plan.id);
    if (todayDemand.stock.free > stillWaiting) throw new SeatPurchaseStockAvailableError(todayDemand.stock.free);
    if (todayDemand.stock.inRevocation > 0 && reason === null) throw new PurchaseReasonRequiredError();
  }

  private async recordUpgradePurchase(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: {
      newContext: PurchaseContext;
      lockedNew: LockedLine;
      lockedOld: LockedLine;
      item: GrantBatchItem;
      purchasedOn: BusinessDate;
      today: BusinessDate;
      evidenceDocumentIds: readonly string[];
    },
  ) {
    const { newContext, lockedNew, lockedOld, item, purchasedOn, today, evidenceDocumentIds } = params;
    const bought = await this.seatLedger.buyForItems(
      tx,
      lockedNew,
      [{ requestId: item.requestId, beneficiaryEmployeeId: item.beneficiaryEmployeeId }],
      purchasedOn,
      {
        actor,
        alreadyLocked: true,
        checkClosedMonth: false,
        today,
        evidenceDocumentIds,
        replacesLineId: lockedOld.id,
      },
    );
    await this.seatLedger.notifySeatsBought(tx, {
      organizationId: newContext.period.organizationId,
      subscriptionId: newContext.period.id,
      subscriptionLineId: lockedNew.id,
      seatPurchaseId: bought.purchase.id,
      quantity: bought.purchase.quantity,
      responsibleItAdminEmployeeId: newContext.period.responsibleItAdminEmployeeId,
      actor,
    });
    return bought;
  }

  private async executeUpgrade(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: ExecuteUpgradeParams,
  ): Promise<SeatPurchaseWire> {
    const { newContext, oldContext, lockedNew, lockedOld, item, input, now, today } = params;
    const bought = await this.recordUpgradePurchase(tx, actor, {
      newContext,
      lockedNew,
      lockedOld,
      item,
      purchasedOn: input.purchasedOn,
      today,
      evidenceDocumentIds: params.evidenceDocumentIds,
    });

    // Tier 7: lock both plan targets in planId order before opening and completing the in-place switch.
    for (const planId of [...new Set([oldContext.plan.id, newContext.plan.id])].sort()) {
      await this.catalog.lockSeatTarget(tx, { subscriptionId: newContext.period.id, planId, servingOn: today });
    }
    const openedTasks = await this.batch.openTasks(tx, actor, params.claimed, {
      reason: params.reason,
      substitutes: params.substitutes,
    });
    const upgradeNote = `Nâng ghế, lần mua ${bought.purchase.code}`;
    await this.batch.completeIn(
      tx,
      actor,
      openedTasks[0].taskId,
      { evidence: upgradeNote, organizationId: newContext.period.organizationId },
      now,
    );
    const reduced = await this.seatLedger.recordVendor(tx, lockedOld, {
      delta: -1,
      effectiveOn: today,
      note: upgradeNote,
      requestId: item.requestId,
      beneficiaryEmployeeId: item.beneficiaryEmployeeId,
      actor,
      alreadyLocked: true,
      checkClosedMonth: false,
      today,
    });

    const expectedMinor = computeSwitchExpectedMinor(
      oldContext.period,
      newContext.period,
      lockedOld.monthlyUnitPriceMinor,
      lockedNew.monthlyUnitPriceMinor,
      input.purchasedOn,
    );

    return toSeatPurchaseWire(bought.purchase, [reduced.change, ...bought.changes], expectedMinor, openedTasks);
  }
}
