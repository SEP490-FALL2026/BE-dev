import { toSubscriptionPurchaseFacts } from './subscription-purchase-facts.mapper';
import type { SubscriptionRecord } from '../subscription.types';

const baseRecord = (over: Partial<SubscriptionRecord> = {}): SubscriptionRecord =>
  ({
    id: 'sub-1',
    planId: 'plan-1',
    responsibleItAdminEmployeeId: 'it-1',
    kind: 'TERM',
    status: 'ACTIVE',
    planProvisioningType: 'K2',
    commitmentTermMonths: 1,
    billingCycle: 'MONTHLY',
    purchasedQuantity: 10,
    unitPrice: null,
    monthlyUnitPriceMinor: 100_000n,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    renewalDate: null,
    noticeDeadline: null,
    noticePeriodDays: null,
    autoRenew: true,
    invoicedLater: false,
    seatCounting: 'FIXED',
    vendorMinimumSeats: null,
    ...over,
  }) as unknown as SubscriptionRecord;

describe('toSubscriptionPurchaseFacts', () => {
  it('sets hasSuccessor=false and keeps endExclusive=endDate+1 when no successor exists (P-14)', () => {
    const facts = toSubscriptionPurchaseFacts(baseRecord());

    expect(facts.hasSuccessor).toBe(false);
    expect(facts.endExclusive).toBe('2027-01-01');
  });

  it('sets hasSuccessor=true and uses successor startDate as endExclusive when successor exists (P-14)', () => {
    const facts = toSubscriptionPurchaseFacts(baseRecord(), { startDate: '2027-01-01', purchasedQuantity: 12 });

    expect(facts.hasSuccessor).toBe(true);
    expect(facts.endExclusive).toBe('2027-01-01');
    expect(facts.nextPeriodPurchasedQuantity).toBe(12);
  });
});
