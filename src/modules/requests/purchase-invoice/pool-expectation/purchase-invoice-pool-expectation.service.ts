import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../../core/business-date';
import { addMonths } from '../../../../core/fiscal-year';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import { SeatLedgerApi } from '../../../catalog/public/seat-ledger.api';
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
    const { live, selected } = await this.seatsOfSelectedLines(period, serviceMonth, subscriptionLineIds, tx);
    if (seatPurchaseId !== null) {
      return this.seatPurchaseBilling(seatPurchaseId, period, serviceMonth, live, tx);
    }

    return this.periodLinesBilling(input.subscriptionId, period, serviceMonth, live, selected, tx);
  }

  private async seatPurchaseBilling(
    seatPurchaseId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    live: readonly { monthlyUnitPriceMinor: bigint }[],
    tx?: DbTx,
  ): Promise<{ billing: PeriodBilling; source: PoolInvoiceExpectationSource; ceilingParts: CeilingPart[] }> {
    const purchase = await this.seatLedger.findSeatPurchase(seatPurchaseId, tx);
    const [line] = purchase ? await this.seatLedger.linesOfIds([purchase.subscriptionLineId], tx) : [];
    const expectedQuantity = purchase?.quantity ?? 0;
    const pricing = pricingOf({ ...period, monthlyPriceMinor: line?.monthlyUnitPriceMinor ?? null });

    return {
      billing: {
        expectedQuantity,
        unitPriceOptional: false,
        comparesOriginalPrice: new Set(live.map((l) => l.monthlyUnitPriceMinor)).size <= 1,
      },
      source: await this.seatPurchaseSource(seatPurchaseId, period, serviceMonth, tx),
      ceilingParts: [{ quantity: expectedQuantity, pricing }],
    };
  }

  private async periodLinesBilling(
    subscriptionId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    live: readonly { monthlyUnitPriceMinor: bigint }[],
    selected: Awaited<ReturnType<PurchaseInvoicePoolService['seatsOfSelectedLines']>>['selected'],
    tx?: DbTx,
  ): Promise<{ billing: PeriodBilling; source: PoolInvoiceExpectationSource; ceilingParts: CeilingPart[] }> {
    const billingLines = selected.map((e) => ({
      lineId: e.line.id,
      seats: e.seats,
      monthlyUnitPriceMinor: e.line.monthlyUnitPriceMinor,
      ledgerOpen: e.ledgerOpen,
    }));
    const billing = periodBillingOf(billingLines, live, period.purchasedQuantity);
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

  /**
   * What an invoice of a period is judged by, one part for each line it pays for: a seat purchase is the seats bought at the price of its
   * line; otherwise the lines chosen (all of them when none is chosen) each with its seats on the day of billing at the price of that line.
   * A period with no line is one part at the columns of the period.
   */
  async ceilingPartsOf(input: {
    period: SubscriptionPurchaseFacts;
    serviceMonth: BusinessDate;
    seatPurchaseId: string | null;
    subscriptionLineIds: readonly string[];
    expectedQuantity: number | null;
    tx?: DbTx;
  }): Promise<CeilingPart[]> {
    const { period, serviceMonth, seatPurchaseId, tx } = input;
    const priced = (monthlyPriceMinor: bigint | null) => pricingOf({ ...period, monthlyPriceMinor });
    if (seatPurchaseId !== null) {
      const purchase = await this.seatLedger.findSeatPurchase(seatPurchaseId, tx);
      const [line] = purchase ? await this.seatLedger.linesOfIds([purchase.subscriptionLineId], tx) : [];

      return [{ quantity: input.expectedQuantity, pricing: priced(line?.monthlyUnitPriceMinor ?? null) }];
    }
    const { live, selected } = await this.seatsOfSelectedLines(period, serviceMonth, input.subscriptionLineIds, tx);
    if (selected.length === 0) {
      return [{ quantity: input.expectedQuantity, pricing: await this.seatPricingOf(period, period.planId, tx) }];
    }
    if (selected.some((entry) => !entry.ledgerOpen) && live.length > 1) return [];
    if (selected.some((entry) => !entry.ledgerOpen)) {
      return [{ quantity: input.expectedQuantity, pricing: await this.seatPricingOf(period, period.planId, tx) }];
    }

    return selected.map((entry) => ({ quantity: entry.seats, pricing: priced(entry.line.monthlyUnitPriceMinor) }));
  }

  /** The lines a period invoice pays for (the chosen ones, all when none is chosen) with their seats on the day of billing. */
  private async seatsOfSelectedLines(
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    subscriptionLineIds: readonly string[],
    tx?: DbTx,
  ) {
    const live = (await this.seatLedger.linesOfSubscription(period.subscriptionId, tx)).filter(
      (l) => l.closedReason !== 'REMOVED',
    );
    const selectedLines =
      subscriptionLineIds.length > 0 ? live.filter((l) => subscriptionLineIds.includes(l.id)) : live;
    const billingDay = billingDayOf({
      anchor: period.renewalDate ?? period.endDate ?? period.startDate,
      cycleMonths: period.cycleMonths,
      serviceMonth,
      startDate: period.startDate,
    });
    const seatsMap =
      selectedLines.length > 0
        ? await this.seatLedger.seatsOnDays(
            selectedLines.map((l) => l.id),
            billingDay,
            billingDay,
            tx,
          )
        : new Map<string, Map<BusinessDate, number>>();

    return {
      billingDay,
      live,
      selected: selectedLines.map((line) => ({
        line,
        seats: seatsMap.get(line.id)?.get(billingDay) ?? 0,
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

  private async seatPurchaseSource(
    seatPurchaseId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    tx?: DbTx,
  ): Promise<PoolInvoiceExpectationSource> {
    const purchase = await this.seatLedger.findSeatPurchase(seatPurchaseId, tx);
    const [line] = purchase ? await this.seatLedger.linesOfIds([purchase.subscriptionLineId], tx) : [];

    return {
      kind: 'SEAT_PURCHASE',
      billingCycle: period.billingCycle,
      monthlyPriceMinor: line?.monthlyUnitPriceMinor ?? period.monthlyPriceMinor,
      quantity: purchase?.quantity ?? 0,
      purchasedOn: purchase?.purchasedOn ?? serviceMonth,
      renewalDate: period.renewalDate,
      endDate: period.endDate,
    };
  }

  private async foldedMonthlyPurchases(
    subscriptionId: string,
    period: SubscriptionPurchaseFacts,
    serviceMonth: BusinessDate,
    selectedLineIds: ReadonlySet<string>,
    tx?: DbTx,
  ) {
    if (!period.invoicedLater || period.billingCycle !== 'MONTHLY') return [];
    const prevMonthStart = addMonths(serviceMonth, -1);
    const rows = await this.seatLedger.ofSubscriptionMonthNoInvoice(subscriptionId, prevMonthStart, serviceMonth, tx);

    return rows
      .filter((r) => selectedLineIds.has(r.purchase.subscriptionLineId))
      .map((r) => ({
        quantity: r.purchase.quantity,
        monthlyPriceMinor: r.monthlyUnitPriceMinor,
        purchasedOn: r.purchase.purchasedOn,
        renewalDate: period.renewalDate,
        endDate: period.endDate,
      }));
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
