import { parseDecimalAmount } from '../../../../core/money/money';
import { isOverApprovedInvoice } from '../../../../modules/requests/purchase-invoice/purchase-invoice-charge.policy';
import { matchPurchaseInvoice } from '../../../../modules/requests/purchase-invoice/purchase-invoice-match.policy';
import { emptyIds, type DemoRunContext } from '../../demo-run.types';
import { dayOffset } from '../../demo-dates';
import { invoiceBody } from '../../steps/demo-documents.steps';
import { SHARED_DEMO_V5 as fixture } from './index';

describe('one-touch invoices of shared demo v5', () => {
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
          unitPriceOriginal: {
            amountMinor: minor(body.unitPriceOriginal.amount, body.unitPriceOriginal.currency),
            currency: body.unitPriceOriginal.currency,
          },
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
      expect(invoice.reading?.quantity).toBe(String(purchased));
    },
  );
});
