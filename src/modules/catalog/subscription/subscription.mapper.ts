import { formatRate } from './price/subscription-price.policy';
import type { SubscriptionRecord, SubscriptionState } from './subscription.types';

/** What the audit trail keeps of a subscription: the business fields, the price and its frozen conversion as text. */
export const snapshotOf = (record: SubscriptionRecord) => ({
  quantity: record.purchasedQuantity,
  unitPrice: record.unitPrice
    ? `${record.unitPrice.amountMinor} ${record.unitPrice.currency} on ${record.unitPrice.recordedOn}`
    : null,
  monthlyUnitPriceMinor: record.monthlyUnitPriceMinor?.toString() ?? null,
  reporting: record.priceSnapshot
    ? `${record.priceSnapshot.reportingMinor} ${record.priceSnapshot.reportingCurrency} at ${formatRate(record.priceSnapshot.rate)} of ${record.priceSnapshot.rateDate}`
    : null,
  originalPrice: record.originalPrice ? `${record.originalPrice.amountMinor} ${record.originalPrice.currency}` : null,
  billingCycle: record.billingCycle,
  commitmentTermMonths: record.commitmentTermMonths,
  startDate: record.startDate,
  endDate: record.endDate,
  renewalDate: record.renewalDate,
  noticeDeadline: record.noticeDeadline,
  noticePeriodDays: record.noticePeriodDays,
  autoRenew: record.autoRenew,
  allowsMidTermReduction: record.allowsMidTermReduction,
  responsibleItAdminEmployeeId: record.responsibleItAdminEmployeeId,
  vendorMinimumSeats: record.vendorMinimumSeats,
  isPrimaryForPlan: record.isPrimaryForPlan,
  workspaceId: record.workspace?.id ?? null,
  seatCounting: record.seatCounting,
  minimumSeatsTotal: record.minimumSeatsTotal,
  invoicedLater: record.invoicedLater,
  status: record.status,
});

/** The whole mutable state of a stored subscription. */
export const stateOf = (record: SubscriptionRecord): SubscriptionState => ({
  status: record.status,
  purchasedQuantity: record.purchasedQuantity,
  unitPrice: record.unitPrice,
  monthlyUnitPriceMinor: record.monthlyUnitPriceMinor,
  priceSnapshot: record.priceSnapshot,
  originalPrice: record.originalPrice,
  billingCycle: record.billingCycle,
  commitmentTermMonths: record.commitmentTermMonths,
  startDate: record.startDate,
  endDate: record.endDate,
  renewalDate: record.renewalDate,
  noticeDeadline: record.noticeDeadline,
  noticePeriodDays: record.noticePeriodDays,
  autoRenew: record.autoRenew,
  allowsMidTermReduction: record.allowsMidTermReduction,
  responsibleItAdminEmployeeId: record.responsibleItAdminEmployeeId,
  vendorMinimumSeats: record.vendorMinimumSeats,
  isPrimaryForPlan: record.isPrimaryForPlan,
  workspaceId: record.workspace?.id ?? null,
  seatCounting: record.seatCounting,
  minimumSeatsTotal: record.minimumSeatsTotal,
  invoicedLater: record.invoicedLater,
});

/** The state in one fixed order of keys, with money as text, so that two equal states serialize equally. */
const canonical = (state: SubscriptionState): string =>
  JSON.stringify([
    state.status,
    state.purchasedQuantity,
    state.unitPrice && [state.unitPrice.amountMinor.toString(), state.unitPrice.currency, state.unitPrice.recordedOn],
    state.monthlyUnitPriceMinor?.toString() ?? null,
    state.priceSnapshot && [
      state.priceSnapshot.rate.toString(),
      state.priceSnapshot.rateDate,
      state.priceSnapshot.rateSource,
      state.priceSnapshot.reportingMinor.toString(),
      state.priceSnapshot.reportingCurrency,
      state.priceSnapshot.exchangeRateId,
    ],
    state.originalPrice && [state.originalPrice.amountMinor.toString(), state.originalPrice.currency],
    state.billingCycle,
    state.commitmentTermMonths,
    state.startDate,
    state.endDate,
    state.renewalDate,
    state.noticeDeadline,
    state.noticePeriodDays,
    state.autoRenew,
    state.allowsMidTermReduction,
    state.responsibleItAdminEmployeeId,
    state.vendorMinimumSeats,
    state.isPrimaryForPlan,
    state.workspaceId ?? null,
    state.seatCounting ?? 'FIXED',
    state.minimumSeatsTotal ?? null,
    state.invoicedLater ?? false,
  ]);

/** True when two states hold the same data. */
export const sameState = (a: SubscriptionState, b: SubscriptionState): boolean => canonical(a) === canonical(b);
