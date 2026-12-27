import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import type { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { RenewalRequestRepo } from '../renewal-apply/renewal-request.repo';
import { RenewalBoundaryService } from './renewal-boundary.service';

const tx = {} as DbTx;
const seat = { assignmentId: 'seat', previousEnd: '2027-03-15', start: '2027-03-16', kind: 'K2' as const };
const previous = {
  id: 'previous',
  type: 'GRANT',
  budgetYear: 2027,
  termMonths: 3,
  amountMonths: 3,
  monthlyPriceMinor: 600_000n,
  nextYearAmountMinor: null,
  expectedEndDate: null,
};

function build() {
  const previousRenewalOf = jest.fn().mockResolvedValue(null);
  const previousRequestOf = jest.fn().mockResolvedValue(previous);
  const requestOfRecord = jest.fn().mockResolvedValue('previous');
  const pricedMonthsOf = jest.fn().mockResolvedValue(new Map());
  const boundaryMonthsOf = jest.fn().mockResolvedValue(null);
  const service = new RenewalBoundaryService(
    { previousRenewalOf, previousRequestOf } as unknown as RenewalRequestRepo,
    { requestOfRecord } as unknown as LicensingSeatMonthApi,
    { pricedMonthsOf } as unknown as BudgetsReadApi,
    {} as CatalogPricingApi,
    { boundaryMonthsOf } as never,
  );

  return { service, previousRenewalOf, previousRequestOf, requestOfRecord, pricedMonthsOf, boundaryMonthsOf };
}

describe('RenewalBoundaryService', () => {
  it('uses the months held for the person before falling back to group approval handling', async () => {
    const { service, previousRequestOf, boundaryMonthsOf, pricedMonthsOf } = build();
    previousRequestOf.mockResolvedValue({ ...previous, budgetYear: 2026, type: 'GROUP_GRANT' });
    boundaryMonthsOf.mockResolvedValue(3);

    await expect(service.chargedFromOf(tx, seat)).resolves.toBe('2027-04-01');
    expect(pricedMonthsOf).not.toHaveBeenCalled();
  });

  it.each([
    { lastPricedMonth: 3, previousEnd: '2027-03-15', start: '2027-03-16', chargedFrom: '2027-04-01' },
    { lastPricedMonth: 2, previousEnd: '2027-03-01', start: '2027-03-02', chargedFrom: '2027-03-02' },
  ])('respects the last priced month ($lastPricedMonth) when the right ends on $previousEnd', async (facts) => {
    const { service, pricedMonthsOf } = build();
    pricedMonthsOf.mockResolvedValue(new Map([['previous', facts.lastPricedMonth]]));

    await expect(service.chargedFromOf(tx, { ...seat, ...facts })).resolves.toBe(facts.chargedFrom);
  });

  it.each([
    { previousEnd: '2027-03-15', start: '2027-03-16', chargedFrom: '2027-04-01' },
    { previousEnd: '2027-04-01', start: '2027-04-02', chargedFrom: '2027-04-02' },
  ])('uses the baseline running cost when no request owns the seat ($previousEnd)', async (facts) => {
    const { service, requestOfRecord } = build();
    requestOfRecord.mockResolvedValue(null);

    await expect(service.chargedFromOf(tx, { ...seat, ...facts })).resolves.toBe(facts.chargedFrom);
  });

  it('prefers the applied renewal that created the current record', async () => {
    const { service, previousRenewalOf, requestOfRecord, pricedMonthsOf } = build();
    previousRenewalOf.mockResolvedValue({ ...previous, id: 'renewal', type: 'RENEWAL' });
    pricedMonthsOf.mockResolvedValue(new Map([['renewal', 6]]));

    await expect(service.chargedFromOf(tx, { ...seat, previousEnd: '2027-06-15', start: '2027-06-16' })).resolves.toBe(
      '2027-07-01',
    );
    expect(requestOfRecord).not.toHaveBeenCalled();
  });

  it.each([600_000n, null, 0n])(
    'uses the prior-year request data when its saved next-year price is %s',
    async (price) => {
      const { service, previousRequestOf } = build();
      previousRequestOf.mockResolvedValue({ ...previous, budgetYear: 2026, nextYearAmountMinor: price });

      await expect(
        service.chargedFromOf(tx, { ...seat, previousEnd: '2027-01-01', start: '2027-01-02' }),
      ).resolves.toBe('2027-02-01');
    },
  );

  it('preserves a preceding renewal that starts charging in February before January commitments exist', async () => {
    const { service, previousRenewalOf } = build();
    previousRenewalOf.mockResolvedValue({
      ...previous,
      type: 'RENEWAL',
      budgetYear: 2026,
      termMonths: 1,
      amountMonths: 0,
      nextYearAmountMinor: 600_000n,
      expectedEndDate: new Date('2027-02-15'),
    });

    await expect(service.chargedFromOf(tx, { ...seat, previousEnd: '2027-02-15', start: '2027-02-16' })).resolves.toBe(
      '2027-03-01',
    );
  });

  it('can recover the last priced month from a known end and a stored same-year duration', async () => {
    const { service, previousRequestOf } = build();
    previousRequestOf.mockResolvedValue({ ...previous, expectedEndDate: new Date('2027-03-15') });

    await expect(service.chargedFromOf(tx, seat)).resolves.toBe('2027-04-01');
  });

  it('does not use group slices to infer the price for one seat', async () => {
    const { service, previousRequestOf, pricedMonthsOf } = build();
    previousRequestOf.mockResolvedValue({ ...previous, type: 'GROUP_GRANT' });
    pricedMonthsOf.mockResolvedValue(new Map([['previous', 3]]));

    await expect(service.chargedFromOf(tx, seat)).resolves.toBe(seat.start);
  });

  it('uses the current-year slices even without a saved next-year price', async () => {
    const { service, previousRequestOf, pricedMonthsOf } = build();
    previousRequestOf.mockResolvedValue({ ...previous, budgetYear: 2026 });
    pricedMonthsOf.mockResolvedValue(new Map([['previous', 11]]));

    await expect(service.chargedFromOf(tx, { ...seat, previousEnd: '2026-12-20', start: '2026-12-21' })).resolves.toBe(
      '2026-12-21',
    );
  });

  it('charges the boundary month when it cannot determine that the old right priced it', async () => {
    const { service } = build();

    await expect(service.chargedFromOf(tx, seat)).resolves.toBe(seat.start);
  });

  it('does not read previous requests for K1', async () => {
    const { service, previousRenewalOf, requestOfRecord } = build();

    await expect(service.chargedFromOf(tx, { ...seat, kind: 'K1' })).resolves.toBe(seat.start);
    expect(previousRenewalOf).not.toHaveBeenCalled();
    expect(requestOfRecord).not.toHaveBeenCalled();
  });
});
