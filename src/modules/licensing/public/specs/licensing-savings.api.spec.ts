import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SeatLedgerApi } from '../../../catalog/public/seat-ledger.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { RenewalPeriodFacts } from '../../../catalog/public/subscription-period.types';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { SavingsFactsRepo } from '../../savings-facts/savings-facts.repo';
import { LicensingSavingsApi } from '../licensing-savings.api';

const ORG = { id: 'org-1', reportingCurrency: 'VND', timeZone: 'Asia/Ho_Chi_Minh' };

const periodOf = (overrides: Partial<RenewalPeriodFacts> = {}): RenewalPeriodFacts =>
  ({
    subscriptionId: 'sub-1',
    planId: 'plan-1',
    commitmentTermMonths: 12,
    purchasedQuantity: 4,
    monthlyUnitPriceMinor: 100_000n,
    unitPrice: { amountMinor: 1_200_000n, currency: 'VND' },
    endDate: '2026-06-30',
    ...overrides,
  }) as unknown as RenewalPeriodFacts;

function buildApi(deps: {
  cancelledRenewals?: Array<{ subscriptionId: string }>;
  periods?: RenewalPeriodFacts[];
  linesBySub?: Map<
    string,
    Array<{
      id: string;
      planId: string;
      monthlyUnitPriceMinor: bigint;
      closedOn: string | null;
      closedReason: string | null;
    }>
  >;
  seatsOnDays?: Map<string, Map<string, number>>;
}) {
  const repo = {
    avoidedByPlan: jest.fn().mockResolvedValue([]),
    reducedBySubscription: jest.fn().mockResolvedValue([]),
    cancelledRenewals: jest.fn().mockResolvedValue(deps.cancelledRenewals ?? []),
    completedRevocationsByPlanAndSource: jest.fn().mockResolvedValue([]),
  } as unknown as SavingsFactsRepo;
  const orgReads = { getOrganization: jest.fn().mockResolvedValue(ORG) } as unknown as OrganizationReadApi;
  const catalog = { getPlanRevocationInfo: jest.fn().mockResolvedValue([]) } as unknown as CatalogApi;
  const periods = {
    getPeriods: jest.fn().mockResolvedValue(deps.periods ?? []),
    linesOfSubscriptions: jest.fn().mockResolvedValue(deps.linesBySub ?? new Map()),
  } as unknown as SubscriptionPeriodApi;
  const seatLedger = {
    seatsOnDays: jest.fn().mockResolvedValue(deps.seatsOnDays ?? new Map()),
  } as unknown as SeatLedgerApi;

  return new LicensingSavingsApi(repo, orgReads, catalog, periods, seatLedger);
}

describe('LicensingSavingsApi (SPEC R1, MUT-R1b)', () => {
  it('prices two ENDED lines across two plans on one cancelled subscription and ignores REMOVED lines', async () => {
    const api = buildApi({
      cancelledRenewals: [{ subscriptionId: 'sub-1' }],
      periods: [periodOf({ subscriptionId: 'sub-1', commitmentTermMonths: 12 })],
      linesBySub: new Map([
        [
          'sub-1',
          [
            {
              id: 'line-a',
              planId: 'plan-a',
              monthlyUnitPriceMinor: 50_000n,
              closedOn: '2026-06-30',
              closedReason: 'ENDED',
            },
            {
              id: 'line-b',
              planId: 'plan-b',
              monthlyUnitPriceMinor: 100_000n,
              closedOn: '2026-06-30',
              closedReason: 'ENDED',
            },
            {
              id: 'line-removed',
              planId: 'plan-c',
              monthlyUnitPriceMinor: 500_000n,
              closedOn: '2026-06-30',
              closedReason: 'REMOVED',
            },
          ],
        ],
      ]),
      seatsOnDays: new Map([
        ['line-a', new Map([['2026-06-30', 2]])],
        ['line-b', new Map([['2026-06-30', 3]])],
        ['line-removed', new Map([['2026-06-30', 5]])],
      ]),
    });

    const result = await api.yearFigures(2026, '2026-07-01');
    expect(result.cancelled).toEqual([
      { planId: 'plan-a', currency: 'VND', amountMinor: 1_200_000n, count: 1 },
      { planId: 'plan-b', currency: 'VND', amountMinor: 3_600_000n, count: 1 },
    ]);
    expect(result.unpriced.realised).toEqual([]);
  });

  it('routes ended lines missing commitmentTermMonths, price (<=0), or ledger seats to unpriced.realised', async () => {
    const api = buildApi({
      cancelledRenewals: [{ subscriptionId: 'sub-no-term' }, { subscriptionId: 'sub-zero-price' }],
      periods: [
        periodOf({ subscriptionId: 'sub-no-term', commitmentTermMonths: null }),
        periodOf({ subscriptionId: 'sub-zero-price', commitmentTermMonths: 12 }),
      ],
      linesBySub: new Map([
        [
          'sub-no-term',
          [
            {
              id: 'line-1',
              planId: 'plan-a',
              monthlyUnitPriceMinor: 100_000n,
              closedOn: '2026-06-30',
              closedReason: 'ENDED',
            },
          ],
        ],
        [
          'sub-zero-price',
          [
            {
              id: 'line-2',
              planId: 'plan-b',
              monthlyUnitPriceMinor: 0n,
              closedOn: '2026-06-30',
              closedReason: 'ENDED',
            },
            {
              id: 'line-3',
              planId: 'plan-c',
              monthlyUnitPriceMinor: 100_000n,
              closedOn: '2026-06-30',
              closedReason: 'ENDED',
            },
          ],
        ],
      ]),
      seatsOnDays: new Map([
        ['line-1', new Map([['2026-06-30', 4]])],
        ['line-2', new Map([['2026-06-30', 4]])],
      ]),
    });

    const result = await api.yearFigures(2026, '2026-07-01');
    expect(result.cancelled).toEqual([]);
    expect(result.unpriced.realised).toEqual([
      { planId: 'plan-a', count: 1 },
      { planId: 'plan-b', count: 1 },
      { planId: 'plan-c', count: 1 },
    ]);
  });

  it('handles legacy cancelled subscriptions without lines (priced, missing endDate skipped, missing term unpriced)', async () => {
    const api = buildApi({
      cancelledRenewals: [
        { subscriptionId: 'sub-ok' },
        { subscriptionId: 'sub-no-end' },
        { subscriptionId: 'sub-no-term' },
      ],
      periods: [
        periodOf({
          subscriptionId: 'sub-ok',
          planId: 'plan-ok',
          purchasedQuantity: 4,
          monthlyUnitPriceMinor: 100_000n,
          commitmentTermMonths: 1,
          endDate: '2026-06-30',
        }),
        periodOf({
          subscriptionId: 'sub-no-end',
          planId: 'plan-skip',
          endDate: null,
        }),
        periodOf({
          subscriptionId: 'sub-no-term',
          planId: 'plan-unpriced',
          commitmentTermMonths: null,
          endDate: '2026-06-30',
        }),
      ],
      linesBySub: new Map(),
    });

    const result = await api.yearFigures(2026, '2026-07-01');
    expect(result.cancelled).toEqual([{ planId: 'plan-ok', currency: 'VND', amountMinor: 400_000n, count: 1 }]);
    expect(result.unpriced.realised).toEqual([{ planId: 'plan-unpriced', count: 1 }]);
  });
});
