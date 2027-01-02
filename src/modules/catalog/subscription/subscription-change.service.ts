import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { isCheckViolation, isUniqueViolation } from '../../../infrastructure/database/unique-violation';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { catalogAuditEvent } from '../catalog-audit-event.mapper';
import { PlanFactsService } from '../plan/plan-facts.service';
import {
  SubscriptionDuplicatePlanError,
  SubscriptionNotFoundError,
  SubscriptionPlanNotFoundError,
  SubscriptionPriceOnLinesError,
  SubscriptionStaleError,
  SubscriptionStillDraftError,
  SubscriptionSeatCountingFixedError,
  SubscriptionUpdateEmptyError,
  SubscriptionWorkspaceMovedError,
} from './subscription.errors';
import { retryOnWorkspaceMove } from './pool/subscription-pool.service';

/** How the seats are counted does not change once the subscription is active. Throws SubscriptionSeatCountingFixedError. */
function assertSeatCountingOpen(
  current: SubscriptionRecord,
  requested: SubscriptionRecord['seatCounting'] | undefined,
): void {
  if (current.status === 'ACTIVE' && requested !== undefined && requested !== current.seatCounting) {
    throw new SubscriptionSeatCountingFixedError();
  }
}
import { sameState, snapshotOf, stateOf } from './subscription.mapper';
import {
  assertSubscriptionShape,
  deriveNotice,
  isStaleEdit,
  missingDataOf,
  nextStateOf,
  originalPriceAfterChange,
  noticeInputOf,
  resolveSubscriptionPrices,
  sameUnitPrice,
  subscriptionStatusOf,
} from './subscription.policy';
import { assertDeclarableCycle } from './pool/subscription-pool.policy';
import { SubscriptionRepo } from './subscription.repo';
import { SubscriptionChangeGuard } from './subscription-change-guard.service';
import { SubscriptionPricingService } from './subscription-pricing.service';
import { SubscriptionViewService } from './subscription-view.service';
import { SubscriptionPeriodLinesService } from '../subscription-line/subscription-period-lines.service';
import type {
  OriginalPriceRecord,
  SubscriptionRecord,
  SubscriptionState,
  SubscriptionView,
} from './subscription.types';
import type { UpdateSubscriptionInput } from './subscription.service';

/**
 * A change of a subscription (`US-04-03`): a new unit price is entered in dong and recorded with today as its day and the snapshot of the
 * same currency (`QĐ-111an`); the original price a vendor quoted is only kept; the other fields are stored as they are; the owner department is not a field of a change. A write is one transaction under the locks of
 * the subscription and its plan (see the standard lock order in `docs/rules/database-business.md`: subscription before plan).
 */
@Injectable()
export class SubscriptionChangeService {
  constructor(
    private readonly subscriptions: SubscriptionRepo,
    private readonly plans: PlanFactsService,
    private readonly pricing: SubscriptionPricingService,
    private readonly views: SubscriptionViewService,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
    private readonly guard: SubscriptionChangeGuard,
    private readonly periodLines: SubscriptionPeriodLinesService,
  ) {}

  /**
   * Changes a subscription: a new unit price is entered in dong and recorded with today as its day; the original price a vendor
   * quoted is kept as given (`null` takes it away); the other fields are stored as they are; the owner department is not a field
   * of a change. Throws SubscriptionNotFoundError, SubscriptionUpdateEmptyError, SubscriptionStaleError (`expectedUpdatedAt` is not the row's), the shape errors, SubscriptionPriceNotVndError
   * (a unit price that is not in dong), and the money errors. A subscription has no owning department, so a change asks no Cost Center (`QĐ-113g`).
   */
  async update(
    actor: AuthenticatedPrincipal,
    id: string,
    input: UpdateSubscriptionInput,
    expectedUpdatedAt?: Date,
  ): Promise<SubscriptionView> {
    if (Object.values(input).every((value) => value === undefined)) {
      throw new SubscriptionUpdateEmptyError();
    }
    assertDeclarableCycle(input.billingCycle);
    const sentUnit = input.unitPrice ? await this.pricing.read(input.unitPrice, 'unitPrice') : undefined;
    const sentMonthly = input.monthlyUnitPrice
      ? await this.pricing.read(input.monthlyUnitPrice, 'monthlyUnitPrice')
      : undefined;
    const originalPrice = input.originalPrice
      ? await this.pricing.readOriginal(input.originalPrice)
      : input.originalPrice;
    const organizationId = await this.guard.requireOrganizationId();

    const record = await retryOnWorkspaceMove(() =>
      this.runner.run((tx) =>
        this.changeIn(tx, actor, id, {
          input,
          sentUnit,
          sentMonthly,
          originalPrice,
          organizationId,
          expectedUpdatedAt,
        }),
      ),
    );

    return (await this.views.viewAll([record]))[0];
  }

  private async changeIn(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    id: string,
    change: {
      input: UpdateSubscriptionInput;
      sentUnit: { amountMinor: bigint; currency: string } | undefined;
      sentMonthly: { amountMinor: bigint; currency: string } | undefined;
      /** What the change gives: the price read, `null` to take it away, `undefined` when it says nothing. */
      originalPrice: OriginalPriceRecord | null | undefined;
      organizationId: string;
      expectedUpdatedAt?: Date;
    },
  ): Promise<SubscriptionRecord> {
    const { input, sentUnit, sentMonthly, originalPrice, organizationId, expectedUpdatedAt } = change;
    const { current, plan, movingLines } = await this.lockForChange(tx, id, input, expectedUpdatedAt);
    if ((sentUnit !== undefined || sentMonthly !== undefined) && (await this.periodLines.hasLines(current.id, tx))) {
      throw new SubscriptionPriceOnLinesError();
    }
    const next = { ...nextStateOf(current, input), workspaceId: input.workspaceId ?? current.workspace?.id ?? null };
    assertSubscriptionShape({
      kind: current.kind,
      applicationKind: plan.applicationKind,
      planProvisioningType: plan.provisioningType,
      ...next,
    });

    const cycleChanged = next.billingCycle !== current.billingCycle;
    const resolvedPrice = resolveSubscriptionPrices({
      kind: current.kind,
      billingCycle: next.billingCycle,
      cycleChanged,
      sentMonthly,
      sentUnit,
      currentMonthlyMinor: current.monthlyUnitPriceMinor,
      currentUnitMoney: current.unitPrice
        ? { amountMinor: current.unitPrice.amountMinor, currency: current.unitPrice.currency }
        : null,
    });
    const samePrice = sameUnitPrice(current.unitPrice, resolvedPrice.unitMoney);
    const priced = samePrice
      ? { unitPrice: current.unitPrice, priceSnapshot: current.priceSnapshot }
      : await this.pricing.priceToday(tx, resolvedPrice.unitMoney);
    const state: SubscriptionState = {
      ...next,
      ...priced,
      monthlyUnitPriceMinor: resolvedPrice.monthlyUnitPriceMinor,
      originalPrice: originalPriceAfterChange(current, originalPrice, next.billingCycle, resolvedPrice, samePrice),
      status: this.statusAfter(plan, current, { ...next, ...priced }),
    };
    await this.guard.judgePool(tx, { plan, current, state, input, organizationId });
    await this.assertLinesFitWorkspace(tx, current, input.workspaceId);
    if (sameState(state, stateOf(current))) return current;

    const updated = await this.saveState(tx, id, state, movingLines);
    await this.syncLinesAfterChange(tx, actor, organizationId, current, updated, movingLines);
    await this.auditChange(tx, actor, { current, updated, organizationId });

    return updated;
  }

  /**
   * A period that moves takes its live lines to the other workspace, where a plan has one live line at most: a plan that already has one there
   * refuses the move. Judged under the locks of both workspaces. Throws SubscriptionDuplicatePlanError.
   */
  private async assertLinesFitWorkspace(
    tx: DbTx,
    current: SubscriptionRecord,
    workspaceId: string | undefined,
  ): Promise<void> {
    if (workspaceId === undefined || workspaceId === (current.workspace?.id ?? null)) return;
    for (const line of await this.periodLines.linesOf(current.id, tx)) {
      if (line.closedReason !== null) continue;
      const taken = await this.periodLines.hasLiveLine(workspaceId, line.planId, tx);
      if (taken) throw new SubscriptionDuplicatePlanError([taken.subscriptionId]);
    }
  }

  private async saveState(
    tx: DbTx,
    id: string,
    state: SubscriptionState,
    movingLines: readonly { id: string }[],
  ): Promise<SubscriptionRecord> {
    if (movingLines.length > 0) {
      await this.periodLines.releaseResumableSeatsOfMovedLines(
        tx,
        movingLines.map((line) => line.id),
      );
    }
    try {
      return await this.subscriptions.update(tx, id, state);
    } catch (error) {
      if (isCheckViolation(error, 'subscriptions_active_term_monthly_price')) {
        throw new SubscriptionStillDraftError(['UNIT_PRICE']);
      }
      if (isUniqueViolation(error, 'subscription_lines_workspace_plan_live')) {
        throw new SubscriptionDuplicatePlanError([]);
      }
      throw error;
    }
  }

  private async syncLinesAfterChange(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    organizationId: string,
    current: SubscriptionRecord,
    updated: SubscriptionRecord,
    movingLines: readonly { id: string }[],
  ): Promise<void> {
    if (movingLines.length > 0)
      await this.periodLines.endSeatsOfMovedLines(
        tx,
        movingLines.map((line) => line.id),
      );
    if (updated.planProvisioningType !== 'K2' || updated.kind !== 'TERM') return;
    if (current.status === 'DRAFT' && updated.status === 'ACTIVE') {
      await this.periodLines.activatePeriod(tx, updated, actor.employeeId);
      return;
    }
    if (current.status === 'DRAFT' && updated.status === 'DRAFT') {
      await this.periodLines.syncDraftUpdate(tx, {
        organizationId,
        workspaceId: updated.workspace?.id ?? null,
        subscriptionId: updated.id,
        planId: updated.planId,
        monthlyUnitPriceMinor: updated.monthlyUnitPriceMinor,
        minimumSeats: updated.vendorMinimumSeats,
      });
    }
  }

  /**
   * The locks of a change, in the order of the lock table: the workspaces of a move first (tier 5b, N5: read without a lock, lock, lock the
   * period, read again, a subscription that moved meanwhile starts the write again), then the period, then the plan. Judges how the seats are counted on what is stored under the lock. Throws SubscriptionWorkspaceMovedError,
   * SubscriptionSeatCountingFixedError, SubscriptionPlanNotFoundError.
   */
  private async lockForChange(tx: DbTx, id: string, input: UpdateSubscriptionInput, expectedUpdatedAt?: Date) {
    const probe = input.workspaceId === undefined ? null : await this.subscriptions.find(id, tx);
    if (probe) await this.lockMove(tx, probe, input.workspaceId);
    const current = await this.lockFresh(tx, id, expectedUpdatedAt);
    this.assertNotMoved(probe, current);
    const movingLines =
      input.workspaceId !== undefined && input.workspaceId !== current.workspace?.id
        ? await this.periodLines.lockLinesOf(tx, current.id)
        : [];
    const plan = await this.plans.lockShared(tx, current.planId);
    if (!plan) throw new SubscriptionPlanNotFoundError();
    assertSeatCountingOpen(current, input.seatCounting);

    return { current, plan, movingLines };
  }

  /** The workspace the subscription is in is the one read before the locks: else the write starts again (N5). */
  private assertNotMoved(probe: SubscriptionRecord | null, current: SubscriptionRecord): void {
    if (probe && (current.workspace?.id ?? null) !== (probe.workspace?.id ?? null)) {
      throw new SubscriptionWorkspaceMovedError(current.updatedAt);
    }
  }

  /** Locks the workspace the subscription is in and the one it moves to, in id order, each held at the vendor of its plan. */
  private async lockMove(tx: DbTx, probe: SubscriptionRecord, to: string | undefined): Promise<void> {
    const [plan] = await this.plans.lookups([probe.planId], tx);
    if (!plan) throw new SubscriptionPlanNotFoundError();
    await this.guard.lockWorkspaces(tx, plan, [probe.workspace?.id ?? null, to ?? null]);
  }

  /** The subscription, locked, when it is still the one the client read (`expectedUpdatedAt`); else SubscriptionNotFoundError or SubscriptionStaleError. */
  private async lockFresh(tx: DbTx, id: string, expectedUpdatedAt?: Date): Promise<SubscriptionRecord> {
    const current = await this.subscriptions.lock(tx, id);
    if (!current) throw new SubscriptionNotFoundError();
    if (isStaleEdit(expectedUpdatedAt, current.updatedAt)) throw new SubscriptionStaleError(current.updatedAt);

    return current;
  }

  /**
   * The status a change leaves: a change never lowers an active subscription to a draft on its own account. One an earlier release left priced
   * in another currency (no rate was there to turn it into dong) has no price of the new flow, and the change says so (SubscriptionStillDraftError,
   * 422, naming what is missing) instead of taking the subscription out of the pool in silence; entering the price in dong keeps it active.
   */
  private statusAfter(
    plan: Parameters<typeof subscriptionStatusOf>[0],
    current: SubscriptionRecord,
    state: Parameters<typeof subscriptionStatusOf>[2],
  ): 'ACTIVE' | 'DRAFT' {
    const status = subscriptionStatusOf(plan, current.kind, state);
    if (current.status === 'ACTIVE' && status === 'DRAFT') {
      throw new SubscriptionStillDraftError(missingDataOf(plan, current.kind, state));
    }

    return status;
  }

  private async auditChange(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    changed: {
      current: SubscriptionRecord;
      updated: SubscriptionRecord;
      organizationId: string;
    },
  ): Promise<void> {
    const { current, updated, organizationId } = changed;
    await this.audit.record(
      tx,
      catalogAuditEvent(
        actor,
        organizationId,
        'SUBSCRIPTION.UPDATED',
        'Subscription',
        current.id,
        snapshotOf(current),
        snapshotOf(updated),
      ),
    );
    const before = deriveNotice(noticeInputOf(current));
    if (before.source === 'INFERRED_UNCONFIRMED' && deriveNotice(noticeInputOf(updated)).source === 'DECLARED') {
      await this.audit.record(
        tx,
        catalogAuditEvent(
          actor,
          organizationId,
          'SUBSCRIPTION.NOTICE_DEADLINE_CONFIRMED',
          'Subscription',
          current.id,
          { noticeDeadline: before.deadline },
          { noticeDeadline: updated.noticeDeadline },
        ),
      );
    }
  }
}
