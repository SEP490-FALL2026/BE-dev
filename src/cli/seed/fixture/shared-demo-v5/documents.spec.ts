import { parseDecimalAmount } from '../../../../core/money/money';
import {
  isOverApprovedInvoice,
  matchPurchaseInvoice,
} from '../../../../../test/support/purchase-invoice-policy-harness';
import { emptyIds, type DemoRunContext } from '../../demo-run.types';
import { dayOffset } from '../../demo-dates';
import { invoiceBody } from '../../steps/demo-documents.steps';
import { SHARED_DEMO_V5 as fixture } from './index';

describe('one-touch invoices of shared demo v5', () => {
  it('confirms one deliberate quantity discrepancy on a subscription with no other invoice in the month', () => {
    const invoice = fixture.invoices.find((candidate) => candidate.number === 'W9-INV-13')!;
    expect(invoice).toMatchObject({ subscription: 'google-workspace', target: 'CONFIRMED' });
    const subscription = fixture.subscriptions.find((candidate) => candidate.key === invoice.subscription)!;
    const purchased =
      fixture.seats.filter((seat) => seat.subscription === subscription.key).length + subscription.freeAfterBaseline;
    const price = { amountMinor: BigInt(subscription.unitPrice!.amount), currency: 'VND' };
    expect(invoice.quantity).toBe(purchased + 1);
    expect(
      matchPurchaseInvoice({
        quantity: invoice.quantity,
        unitPriceOriginal: price,
        expectedQuantity: purchased,
        expectedUnitPrice: price,
      }),
    ).toEqual({ result: 'PRICE_QUANTITY_EXCEPTION', reasons: ['QUANTITY'] });
    expect(fixture.invoices.filter((candidate) => candidate.subscription === invoice.subscription)).toEqual([invoice]);
  });

  it.each(['W9-INV-11', 'W9-INV-12'])(
    '%s matches the purchased pool and stays within its approved ceiling',
    (number) => {
      const invoice = fixture.invoices.find((candidate) => candidate.number === number)!;
      const subscription = fixture.subscriptions.find((candidate) => candidate.key === invoice.subscription)!;
      const purchased =
        fixture.seats.filter((seat) => seat.subscription === subscription.key).length + subscription.freeAfterBaseline;
      const ids = emptyIds();
      ids.subscriptions.set(subscription.key, `subscription-${subscription.key}`);
      const today = '2026-12-01';
      const ctx = { fixture, ids, today } as unknown as DemoRunContext;
      const body = invoiceBody(ctx, invoice, 'document');
      const originalPrice = subscription.originalPrice ?? subscription.unitPrice!;
      const minor = (amount: string, currency: string) => parseDecimalAmount(amount, currency === 'VND' ? 0 : 2);

      expect(
        matchPurchaseInvoice({
          quantity: body.quantity,
          unitPriceOriginal: body.unitPriceOriginal
            ? {
                amountMinor: minor(body.unitPriceOriginal.amount, body.unitPriceOriginal.currency),
                currency: body.unitPriceOriginal.currency,
              }
            : null,
          expectedQuantity: purchased,
          expectedUnitPrice: {
            amountMinor: minor(originalPrice.amount, originalPrice.currency),
            currency: originalPrice.currency,
          },
        }).result,
      ).toBe('MATCHED');
      expect(
        isOverApprovedInvoice({
          netMinor: BigInt(body.netAmount.amount),
          commitmentRemainingMinor: null,
          ceilingParts: [
            {
              quantity: purchased,
              pricing: {
                monthlyMinor: BigInt(subscription.unitPrice!.amount),
                cycleMonths: subscription.termMonths,
                renewalDate: dayOffset(today, subscription.renewalInDays!),
              },
            },
          ],
          serviceMonth: '2026-12-01',
        }),
      ).toBe(false);
      expect(invoice.reading).toMatchObject({ outcome: 'OK', quantity: String(purchased) });
    },
  );
});
