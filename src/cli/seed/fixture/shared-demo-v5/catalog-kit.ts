import type { DemoApplication, DemoLot, DemoPlan, DemoSubscription } from '../demo-fixture.types';

export const k2 = (key: string, name: string, extra: Partial<DemoPlan> = {}): DemoPlan => ({
  key,
  name,
  provisioningType: 'K2',
  controlLevel: 'FULL',
  dataLossOnRemoval: false,
  sharingPolicy: 'NOT_ALLOWED',
  ...extra,
});

export const k4 = (key: string, name: string, extra: Partial<DemoPlan> = {}): DemoPlan => ({
  key,
  name,
  provisioningType: 'K4',
  controlLevel: 'FULL',
  dataLossOnRemoval: false,
  sharingPolicy: 'NOT_ALLOWED',
  ...extra,
});

export const monthly = (
  key: string,
  plan: string,
  amount: string,
  responsible: string,
  freeAfterBaseline: number,
): DemoSubscription => ({
  key,
  plan,
  kind: 'TERM',
  unitPrice: { amount, currency: 'VND' },
  billingCycle: 'MONTHLY',
  termMonths: 1,
  noticePeriodDays: 30,
  responsible,
  freeAfterBaseline,
});

/**
 * The reference price of every paid plan (`QĐ-113a`): the price of one seat for a month of the subscription of the plan, or the price of one license of
 * its first lot (K4). A plan the fixture gave a price by hand (K1) keeps it; K5 has none.
 */
export function withReferencePrices(
  applications: readonly DemoApplication[],
  subscriptions: readonly DemoSubscription[],
  lots: readonly DemoLot[],
): DemoApplication[] {
  const priced = (plan: DemoPlan): DemoPlan => {
    if (plan.provisioningType === 'K5' || plan.referencePrice !== undefined) return plan;
    if (plan.provisioningType === 'K4') {
      const first = lots.find((candidate) => candidate.plan === plan.key);

      return first ? { ...plan, referencePrice: first.unitPrice.amount } : plan;
    }
    for (const subscription of subscriptions) {
      const line = subscription.lines?.find((candidate) => candidate.plan === plan.key);
      if (line) return { ...plan, referencePrice: line.monthlyUnitPrice.amount };
    }
    const subscription = subscriptions.find((candidate) => candidate.plan === plan.key && candidate.unitPrice);
    if (!subscription?.unitPrice) return plan;
    const amount = BigInt(subscription.unitPrice.amount);

    return {
      ...plan,
      referencePrice: String(subscription.billingCycle === 'ANNUAL' ? (amount + 6n) / 12n : amount),
    };
  };

  return applications.map((application) => ({ ...application, plans: application.plans.map(priced) }));
}
