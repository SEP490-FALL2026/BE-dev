import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../../core/business-date';
import { addMonths } from '../../../../core/fiscal-year';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import { SeatLedgerApi, purchasePriceMinor, type SeatPurchaseRecord } from '../../../catalog/public/seat-ledger.api';
import type { SubscriptionPurchaseFacts } from '../../../catalog/public/subscription-period.types';
import { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import { LicensingOpenGrantsApi } from '../../../licensing/public/licensing-open-grants.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import type { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import type { CeilingPart, LinkFacts, PoolExpectationFacts } from '../purchase-invoice.types';
import {
  billingDayOf,
  expectedPoolAmountOf,
  type FoldedMonthlyPurchaseEntry,
  type PoolInvoiceExpectationSource,
} from './purchase-invoice-pool-expectation.policy';
import { periodBillingOf, type PeriodBilling } from './subscription-billing.policy';
import { pricingOf } from '../purchase-invoice-charge.policy';
import type { SeatPricing } from '../purchase-invoice.types';
import { servingMonthlyPriceMinor } from '../../../catalog/public/subscription-line-price.policy';

/**
 * The lot of a request is submitted by the IT Admin of the department of the request (not found otherwise); any other lot only by the IT Admin
 * who answers for it, none when it names no one (`QĐ-118d`, `QĐ-118f`).
 */
function refuseLotOfOthers(
  lot: { purpose: string; responsibleItAdminEmployeeId: string | null },
  request: { departmentId: string } | null,
  by: { scope: readonly string[]; actorEmployeeId: string },
): void {
  if (lot.purpose === 'REQUEST') {
    if (!request || !by.scope.includes(request.departmentId)) throw new PurchaseInvoiceRefusedError('LINK_NOT_FOUND');
  } else if (lot.responsibleItAdminEmployeeId !== by.actorEmployeeId) {
    throw new PurchaseInvoiceRefusedError('NOT_RESPONSIBLE');
  }
}

/**
 * Aggregates subscription-line, seat-purchase, and prior-month `NONE` purchase facts from `catalog` and `licensing`
 * for `PurchaseInvoicePlanService` (`N7`, `N9`, `invoicedLater MONTHLY`).
 */
@Injectable()
export class PurchaseInvoicePoolService {
  constructor(
    private readonly periods: SubscriptionPeriodApi,
    private readonly seatLedger: SeatLedgerApi,
    private readonly grants: LicensingOpenGrantsApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly lots: LicenseLotApi,
  ) {}

  findLot(lotId: string, tx?: DbTx) {
    return this.lots.findLot(lotId, tx);
  }

  findLotOfRequest(requestId: string, tx?: DbTx) {
    return this.lots.findLotOfRequest(requestId, tx);
  }

  lockLot(lotId: string, tx: DbTx) {
    return this.lots.lockLot(tx, lotId);
  }

  get lotApi(): LicenseLotApi {
    return this.lots;
  }

  getPurchaseFacts(subscriptionIds: readonly string[], tx?: DbTx): Promise<SubscriptionPurchaseFacts[]> {
    return this.periods.getPurchaseFacts(subscriptionIds, tx);
  }

  topUpPurchaseIdsOfRequest(requestId: string, tx?: DbTx): Promise<string[]> {
    return this.seatLedger.topUpPurchaseIdsOfRequest(requestId, tx);
  }

  findSeatPurchase(seatPurchaseId: string, tx?: DbTx) {
    return this.seatLedger.findSeatPurchase(seatPurchaseId, tx);
  }

  linesOfIds(lineIds: readonly string[], tx?: DbTx) {
    return this.seatLedger.linesOfIds(lineIds, tx);
  }

  linesOfSubscription(subscriptionId: string, tx?: DbTx) {
    return this.seatLedger.linesOfSubscription(subscriptionId, tx);
  }

  /** Locks the subscription period `FOR UPDATE` (Tier 6) before checking or inserting period invoices (`F-9`). */
  lockPeriod(tx: DbTx, subscriptionId: string) {
    return this.periods.lockPeriod(tx, subscriptionId);
  }

  async topUpPurchaseDatesOf(requestId: string, timeZone: string, tx?: DbTx): Promise<BusinessDate[] | null> {
    const tasks = await this.grants.listCompletedPoolTopUpPurchasesOfRequest(requestId, tx);
    if (tasks.length === 0 || tasks.some((task) => task.purchasedAt === null)) return null;

    return tasks.map((task) => businessDateAt(task.purchasedAt as Date, timeZone));
  }

  async subscriptionSource(input: {
    subscriptionId: string;
    period: SubscriptionPurchaseFacts;
    serviceMonth: BusinessDate;
    seatPurchaseId: string | null;
    subscriptionLineIds: readonly string[];
    tx?: DbTx;
  }): Promise<PoolInvoiceExpectationSource> {
    if (input.seatPurchaseId !== null) {
      return this.seatPurchaseSource(input.seatPurchaseId, input.period, input.serviceMonth, input.tx);
    }
    if (input.period.provisioningType !== 'K2') {
      return this.wholeSubscriptionSource(input.period);
    }

    const { source } = await this.readSubscriptionBilling(input);

    return source ?? this.wholeSubscriptionSource(input.period);
  }

  /**
   * Reads expected quantity, unit-price optionality, original-price applicability, pool expectation source,
   * and ceiling parts in one shared path for preview, submit, resubmission, signing, and discrepancy checks (SPEC M1).
   */
  async readSubscriptionBilling(input: {
    subscriptionId: string;
    period: SubscriptionPurchaseFacts;
    serviceMonth: BusinessDate;
    seatPurchaseId: string | null;
    subscriptionLineIds: readonly string[];
    tx?: DbTx;
  }): Promise<{ billing: PeriodBilling; source: PoolInvoiceExpectationSource | null; ceilingParts: CeilingPart[] }> {
    const { period, serviceMonth, seatPurchaseId, subscriptionLineIds, tx } = input;
    if (period.provisioningType !== 'K2') {
      return {
        billing: { expectedQuantity: period.purchasedQuantity, unitPriceOptional: false, comparesOriginalPrice: true },
        source: null,
        ceilingParts: [
          { quantity: period.purchasedQuantity, pricing: await this.seatPricingOf(period, period.planId, tx) },
        ],
      };
    }
    if (seatPurchaseId !== null) {
      const rawLive = (await this.seatLedger.linesOfSubscription(period.subscriptionId, tx)).filter(
        (l) => l.closedReason !== 'REMOVED',
      );
      return this.seatPurchaseBilling(seatPurchaseId, period, serviceMonth, rawLive, tx);
    }
    const { live, selected, repriced } = await this.seatsOfSelectedLines(period, serviceMonth, subscriptionLineIds, tx);

    return this.periodLinesBilling(input.subscriptionId, period, serviceMonth, live, selected, repriced, tx);
  }

  private async repriceLinesForMonth<T extends { id: string; monthlyUnitPriceMinor: bigint }>(
    rawLive: readonly T[],
    month: BusinessDate,
    tx?: DbTx,
  ): Promise<{ live: T[]; repriced: boolean }> {
    if (rawLive.length === 0) return { live: [], repriced: false };
    const monthPrices = await this.seatLedger.pricesOfMonth(
      rawLive.map((l) => l.id),
      month,
      tx,
    );
    let repriced = false;
    const live = rawLive.map((line) => {
      const price = monthPrices.get(line.id) ?? line.monthlyUnitPriceMinor;
      if (price !== line.monthlyUnitPriceMinor) repriced = true;
      return price === line.monthlyUnitPriceMinor ? line : { ...line, monthlyUnitPriceMinor: price };
    });

    return { live, repriced };
  }

  private async seatPurchaseBilling(
    seatPurchaseId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    rawLive: readonly { id: string; monthlyUnitPriceMinor: bigint }[],
    tx?: DbTx,
  ): Promise<{ billing: PeriodBilling; source: PoolInvoiceExpectationSource; ceilingParts: CeilingPart[] }> {
    const purchase = await this.seatLedger.findSeatPurchase(seatPurchaseId, tx);
    const { monthlyMinor, repriced: purchaseRepriced } = (purchase
      ? await this.purchaseMonthlyPriceOf(purchase, tx)
      : null) ?? { monthlyMinor: null, repriced: false };
    const expectedQuantity = purchase ? purchase.quantity : 0;
    const purchaseMonth = purchase ? purchase.purchasedOn : serviceMonth;
    const { live, repriced: liveRepriced } = await this.repriceLinesForMonth(rawLive, purchaseMonth, tx);
    const repriced = liveRepriced || purchaseRepriced;

    return {
      billing: {
        expectedQuantity,
        unitPriceOptional: false,
        comparesOriginalPrice: !repriced && new Set(live.map((l) => l.monthlyUnitPriceMinor)).size <= 1,
      },
      source: {
        kind: 'SEAT_PURCHASE',
        billingCycle: period.billingCycle,
        monthlyPriceMinor: monthlyMinor ?? period.monthlyPriceMinor,
        quantity: expectedQuantity,
        purchasedOn: purchaseMonth,
        renewalDate: period.renewalDate,
        endDate: period.endDate,
        startDate: period.startDate,
      },
      ceilingParts: [
        { quantity: expectedQuantity, pricing: pricingOf({ ...period, monthlyPriceMinor: monthlyMinor }) },
      ],
    };
  }

  private async periodLinesBilling(
    subscriptionId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    live: readonly { monthlyUnitPriceMinor: bigint }[],
    selected: Awaited<ReturnType<PurchaseInvoicePoolService['seatsOfSelectedLines']>>['selected'],
    repriced: boolean,
    tx?: DbTx,
  ): Promise<{ billing: PeriodBilling; source: PoolInvoiceExpectationSource; ceilingParts: CeilingPart[] }> {
    const billingLines = selected.map((e) => ({
      lineId: e.line.id,
      seats: e.seats,
      monthlyUnitPriceMinor: e.line.monthlyUnitPriceMinor,
      ledgerOpen: e.ledgerOpen,
    }));
    const rawBilling = periodBillingOf(billingLines, live, period.purchasedQuantity);
    const billing = repriced ? { ...rawBilling, comparesOriginalPrice: false } : rawBilling;
    const hasUnopened = selected.some((entry) => !entry.ledgerOpen);
    if (selected.length === 0 || (hasUnopened && live.length <= 1)) {
      return {
        billing,
        source: this.wholeSubscriptionSource(period),
        ceilingParts: [
          { quantity: billing.expectedQuantity, pricing: await this.seatPricingOf(period, period.planId, tx) },
        ],
      };
    }
    if (hasUnopened) {
      return {
        billing,
        source: {
          kind: 'SUBSCRIPTION',
          billingCycle: period.billingCycle,
          purchasedQuantity: null,
          monthlyPriceMinor: null,
        },
        ceilingParts: [],
      };
    }
    const foldedPurchases = await this.foldedMonthlyPurchases(
      subscriptionId,
      period,
      serviceMonth,
      new Set(selected.map((entry) => entry.line.id)),
      tx,
    );

    return {
      billing,
      source: {
        kind: 'SUBSCRIPTION_LINES',
        billingCycle: period.billingCycle,
        lines: selected.map((e) => ({ seats: e.seats, monthlyPriceMinor: e.line.monthlyUnitPriceMinor })),
        ...(foldedPurchases.length > 0 ? { foldedPurchases } : {}),
      },
      ceilingParts: selected.map((e) => ({
        quantity: e.seats,
        pricing: pricingOf({ ...period, monthlyPriceMinor: e.line.monthlyUnitPriceMinor }),
      })),
    };
  }

  async subscriptionPoolExpectation(
    subscriptionId: string,
    serviceMonth: BusinessDate,
    seatPurchaseId: string | null,
    subscriptionLineIds: readonly string[],
    tx?: DbTx,
  ): Promise<PoolExpectationFacts> {
    const [period] = await this.periods.getPurchaseFacts([subscriptionId], tx);
    if (!period || period.provisioningType !== 'K2') return { isK2: false };
    const timeZone = await this.timeZone(tx);

    return {
      isK2: true,
      poolSubscriptionId: subscriptionId,
      timeZone,
      source: await this.subscriptionSource({
        subscriptionId,
        period,
        serviceMonth,
        seatPurchaseId,
        subscriptionLineIds,
        tx,
      }),
    };
  }

  /**
   * What a request's top-up of seats is expected to cost, priced at the line of the period that serves the plan of the request: the price
   * columns of a period with lines are only a record, so they price the top-up only when the period has no line.
   */
  async topUpSource(
    period: SubscriptionPurchaseFacts | undefined,
    planId: string,
    purchaseDates: BusinessDate[] | null,
    tx?: DbTx,
  ): Promise<Extract<PoolExpectationFacts, { isK2: true }>['source']> {
    const lines = period
      ? ((await this.periods.linesOfSubscriptions([period.subscriptionId], tx)).get(period.subscriptionId) ?? [])
      : [];

    return {
      kind: 'REQUEST_TOP_UP',
      billingCycle: period?.billingCycle ?? null,
      monthlyPriceMinor: period ? servingMonthlyPriceMinor(lines, planId, period.monthlyPriceMinor) : null,
      renewalDate: period?.renewalDate ?? null,
      endDate: period?.endDate ?? null,
      purchaseDates,
    };
  }

  /**
   * The price a seat of `planId` of this period is judged by (the ceiling of an invoice of the pool): the line of the period that serves the
   * plan, the price columns of the period only when it has no line.
   */
  async seatPricingOf(period: SubscriptionPurchaseFacts, planId: string, tx?: DbTx): Promise<SeatPricing> {
    const lines =
      (await this.periods.linesOfSubscriptions([period.subscriptionId], tx)).get(period.subscriptionId) ?? [];

    return pricingOf({
      ...period,
      monthlyPriceMinor: servingMonthlyPriceMinor(lines, planId, period.monthlyPriceMinor),
    });
  }

  /** The lines a period invoice pays for (the chosen ones, all when none is chosen) with their seats on the day of billing. */
  private async seatsOfSelectedLines(
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    subscriptionLineIds: readonly string[],
    tx?: DbTx,
  ) {
    const rawLive = (await this.seatLedger.linesOfSubscription(period.subscriptionId, tx)).filter(
      (l) => l.closedReason !== 'REMOVED',
    );
    const { live, repriced } = await this.repriceLinesForMonth(rawLive, serviceMonth, tx);
    const selectedLines =
      subscriptionLineIds.length > 0 ? live.filter((l) => subscriptionLineIds.includes(l.id)) : live;
    const billingDay = billingDayOf({
      anchor: period.renewalDate ?? period.endDate ?? period.startDate,
      cycleMonths: period.cycleMonths,
      serviceMonth,
      startDate: period.startDate,
    });
    const selectedIds = selectedLines.map((l) => l.id);
    const seatsMap =
      selectedIds.length > 0
        ? await this.seatLedger.seatsOnDays(selectedIds, billingDay, billingDay, tx)
        : new Map<string, Map<BusinessDate, number>>();
    const replacedMap =
      selectedIds.length > 0
        ? await this.seatLedger.replacedNotYetReducedOn(selectedIds, billingDay, tx)
        : new Map<string, number>();

    return {
      billingDay,
      live,
      repriced,
      selected: selectedLines.map((line) => ({
        line,
        seats: Math.max(0, (seatsMap.get(line.id)?.get(billingDay) ?? 0) - (replacedMap.get(line.id) ?? 0)),
        ledgerOpen: line.ledgerOpenedOn !== null && line.ledgerOpenedOn <= billingDay,
      })),
    };
  }

  async isPoolExpectedMissing(
    poolSource: PoolInvoiceExpectationSource | null,
    requestId: string | null,
    tx?: DbTx,
  ): Promise<boolean> {
    if (poolSource === null) return false;
    if (poolSource.kind !== 'REQUEST_TOP_UP') return expectedPoolAmountOf(poolSource) === null;
    if (requestId === null) return true;
    const purchaseDates = await this.topUpPurchaseDatesOf(requestId, await this.timeZone(tx), tx);

    return expectedPoolAmountOf({ ...poolSource, purchaseDates }) === null;
  }

  private wholeSubscriptionSource(period: SubscriptionPurchaseFacts): PoolInvoiceExpectationSource {
    return {
      kind: 'SUBSCRIPTION',
      billingCycle: period.billingCycle,
      purchasedQuantity: period.purchasedQuantity,
      monthlyPriceMinor: period.monthlyPriceMinor,
    };
  }

  private async purchaseMonthlyPriceOf(
    purchase: SeatPurchaseRecord,
    tx?: DbTx,
  ): Promise<{ monthlyMinor: bigint; repriced: boolean } | null> {
    const ids = purchase.replacesLineId
      ? [purchase.subscriptionLineId, purchase.replacesLineId]
      : [purchase.subscriptionLineId];
    const lines = await this.seatLedger.linesOfIds(ids, tx);
    const newLine = lines.find((l) => l.id === purchase.subscriptionLineId);
    if (!newLine) return null;
    const oldLine = purchase.replacesLineId ? lines.find((l) => l.id === purchase.replacesLineId) : undefined;
    const prices = await this.seatLedger.pricesOfMonth(ids, purchase.purchasedOn, tx);
    const newPrice = prices.get(newLine.id) ?? newLine.monthlyUnitPriceMinor;
    const oldPrice = oldLine ? (prices.get(oldLine.id) ?? oldLine.monthlyUnitPriceMinor) : null;
    const repriced =
      newPrice !== newLine.monthlyUnitPriceMinor ||
      (oldLine !== undefined && oldPrice !== oldLine.monthlyUnitPriceMinor);

    return { monthlyMinor: purchasePriceMinor(newPrice, oldPrice), repriced };
  }

  private async seatPurchaseSource(
    seatPurchaseId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    tx?: DbTx,
  ): Promise<PoolInvoiceExpectationSource> {
    const purchase = await this.seatLedger.findSeatPurchase(seatPurchaseId, tx);
    const effectiveMonthly = purchase
      ? ((await this.purchaseMonthlyPriceOf(purchase, tx))?.monthlyMinor ?? null)
      : null;

    return {
      kind: 'SEAT_PURCHASE',
      billingCycle: period.billingCycle,
      monthlyPriceMinor: effectiveMonthly ?? period.monthlyPriceMinor,
      quantity: purchase?.quantity ?? 0,
      purchasedOn: purchase?.purchasedOn ?? serviceMonth,
      renewalDate: period.renewalDate,
      endDate: period.endDate,
      startDate: period.startDate,
    };
  }

  private async foldedMonthlyPurchases(
    subscriptionId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    selectedLineIds: ReadonlySet<string>,
    tx?: DbTx,
  ): Promise<FoldedMonthlyPurchaseEntry[]> {
    if (!period.invoicedLater || period.billingCycle !== 'MONTHLY') return [];
    const prevMonthStart = addMonths(serviceMonth, -1);
    const rows = await this.seatLedger.ofSubscriptionMonthNoInvoice(subscriptionId, prevMonthStart, serviceMonth, tx);
    const entries: FoldedMonthlyPurchaseEntry[] = [];
    for (const r of rows) {
      if (!selectedLineIds.has(r.purchase.subscriptionLineId)) continue;
      const monthlyPriceMinor =
        (await this.purchaseMonthlyPriceOf(r.purchase, tx))?.monthlyMinor ?? r.monthlyUnitPriceMinor;
      entries.push({
        quantity: r.purchase.quantity,
        monthlyPriceMinor,
        purchasedOn: r.purchase.purchasedOn,
        renewalDate: period.renewalDate,
        endDate: period.endDate,
        startDate: period.startDate,
      });
    }

    return entries;
  }

  async timeZone(tx?: DbTx): Promise<string> {
    return ((await this.organizationReads.getOrganization(tx)) as { timeZone: string }).timeZone;
  }

  /** Builds link facts for a `LICENSE_LOT` purchase invoice, checking acting scope and `F14a` double-invoicing. */
  async buildLicenseLotLinkFacts(deps: {
    licenseLotId: string;
    serviceMonth: BusinessDate;
    scope: readonly string[];
    actorEmployeeId: string;
    invoices: PurchaseInvoiceRepo;
    catalog: CatalogApi;
    tx?: DbTx;
  }): Promise<LinkFacts> {
    const lot = await this.findLot(deps.licenseLotId, deps.tx);
    if (!lot) throw new PurchaseInvoiceRefusedError('LINK_NOT_FOUND');

    const request =
      lot.purpose === 'REQUEST' && lot.requestId !== null
        ? await deps.invoices.requestFacts(lot.requestId, deps.tx)
        : null;
    refuseLotOfOthers(lot, request, deps);
    if (lot.invoiceActualMinor !== null) throw new PurchaseInvoiceRefusedError('LOT_ALREADY_INVOICED');

    const vendorId = await deps.catalog.getPlanVendorId(lot.planId, deps.tx);
    if (vendorId === null) throw new PurchaseInvoiceRefusedError('NO_VENDOR');

    const expectedUnitPrice = (await deps.catalog.getPlanOriginalPrice(lot.planId, deps.tx, deps.serviceMonth)) ?? {
      amountMinor: lot.unitPriceMinor,
      currency: 'VND',
    };

    return {
      organizationId: lot.organizationId,
      link: { kind: 'LICENSE_LOT', licenseLotId: deps.licenseLotId },
      vendorId,
      continuation: false,
      startMonth: null,
      termMonths: null,
      expectedQuantity: lot.licenseCount,
      expectedUnitPrice,
      requestCostCenterId: request?.costCenterId ?? null,
      requestId: lot.requestId,
      holderBound: false,
      failedGrantDepartmentId: null,
      poolSubscriptionId: null,
      ceilingParts: [],
      poolSource: null,
      renewedAssignmentId: null,
      licenseLotId: lot.id,
    };
  }
}
