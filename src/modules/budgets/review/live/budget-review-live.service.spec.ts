import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { BudgetFactsService } from '../../budget/budget-facts.service';
import type { BudgetReviewFiguresService } from '../budget-review-figures.service';
import { BudgetReviewLiveService } from './budget-review-live.service';
import type { BudgetReviewQueryService } from '../budget-review-query.service';
import type { NewReviewLine } from '../budget-review.repo';
import type { ReviewLight } from '../budget-review.types';

const NOW = new Date('2026-10-20T03:00:00Z');
const TODAY = '2026-10-20';
const actor = { employeeId: 'emp-1', roles: ['FINANCE'] } as unknown as AuthenticatedPrincipal;

const line = (costCenterId: string, light: ReviewLight, over: Partial<NewReviewLine> = {}): NewReviewLine => ({
  costCenterId,
  baseMinor: 300n,
  reserveMinor: 30n,
  spentMinor: 168n,
  spentAfterMonthMinor: 4n,
  committedMinor: 135n,
  pendingSpendMinor: 7n,
  remainingMinor: -14n,
  invoiceBasisMinor: 160n,
  invoiceActualMinor: 168n,
  variancePpm: 50_000n,
  priceIncreaseMinor: 0n,
  forecastMinor: 314n,
  paceBasisPoints: 11_205n,
  light,
  ...over,
});

describe('BudgetReviewLiveService.figures (budget-review-v2 ST-1, AC-6)', () => {
  const build = () => {
    const tx = {} as DbTx;
    const runner = { run: jest.fn((work: (given: DbTx) => Promise<unknown>) => work(tx)) };
    const facts = {
      today: jest.fn().mockResolvedValue(TODAY),
      reportingCurrency: jest.fn().mockResolvedValue('VND'),
      formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: String(minor), currency: 'VND' })),
      costCenters: jest.fn((ids: string[]) =>
        Promise.resolve(new Map(ids.map((id) => [id, { id, code: id.toUpperCase(), name: id }]))),
      ),
    };
    const figures = {
      linesOf: jest
        .fn()
        .mockResolvedValue([
          line('cc-a', 'GREEN', { paceBasisPoints: null }),
          line('cc-b', 'UNDER', { paceBasisPoints: 900n }),
          line('cc-c', 'RED'),
          line('cc-d', 'YELLOW'),
          line('cc-e', 'RED'),
        ]),
    };
    const query = { scopeOf: jest.fn().mockResolvedValue(null) };
    const service = new BudgetReviewLiveService(
      runner as unknown as TransactionRunner,
      facts as unknown as BudgetFactsService,
      figures as unknown as BudgetReviewFiguresService,
      query as unknown as BudgetReviewQueryService,
    );

    return { service, tx, facts, figures, query };
  };

  it('works the lines out at the call, as of the month that ended last, red first, then yellow, under and green', async () => {
    const { service, tx, figures, query } = build();

    const view = await service.figures(actor, { year: 2026, page: 1, pageSize: 50 }, NOW);

    expect(figures.linesOf).toHaveBeenCalledWith(tx, 2026, 9, 'VND', TODAY);
    expect(query.scopeOf).toHaveBeenCalledWith(actor, 2026);
    expect(view).toMatchObject({ year: 2026, asOfMonth: 9, asOf: TODAY, currency: 'VND' });
    expect(view.items.map((item) => item.costCenter?.id)).toEqual(['cc-c', 'cc-e', 'cc-d', 'cc-b', 'cc-a']);
    expect(view.pagination).toEqual({ page: 1, pageSize: 50, totalItems: 5, totalPages: 1 });
  });

  it('writes a line as money and the pace as a percentage with two decimals, null with no base', async () => {
    const { service } = build();

    const view = await service.figures(actor, { year: 2026, page: 1, pageSize: 50 }, NOW);

    expect(view.items[0]).toEqual({
      costCenter: { id: 'cc-c', code: 'CC-C', name: 'cc-c' },
      base: { amount: '300', currency: 'VND' },
      reserve: { amount: '30', currency: 'VND' },
      spent: { amount: '168', currency: 'VND' },
      committed: { amount: '135', currency: 'VND' },
      pendingSpend: { amount: '7', currency: 'VND' },
      remaining: { amount: '-14', currency: 'VND' },
      forecast: { amount: '314', currency: 'VND' },
      pacePercent: '112.05',
      light: 'RED',
    });
    expect(view.items.slice(3).map((item) => item.pacePercent)).toEqual(['9.00', null]);
  });

  it('gives a manager the Cost Centers of their scope only, counted and paged after the scope', async () => {
    const { service, query, facts } = build();
    query.scopeOf.mockResolvedValue(['cc-a', 'cc-d']);

    const view = await service.figures(actor, { year: 2026, page: 2, pageSize: 1 }, NOW);

    expect(view.items.map((item) => item.costCenter?.id)).toEqual(['cc-a']);
    expect(view.pagination).toEqual({ page: 2, pageSize: 1, totalItems: 2, totalPages: 2 });
    expect(facts.costCenters).toHaveBeenCalledWith(['cc-a']);
  });

  it('reads nothing for a manager who answers for no Cost Center', async () => {
    const { service, query, figures } = build();
    query.scopeOf.mockResolvedValue([]);

    const view = await service.figures(actor, { year: 2026, page: 1, pageSize: 50 }, NOW);

    expect(view.items).toEqual([]);
    expect(view.pagination.totalItems).toBe(0);
    expect(figures.linesOf).not.toHaveBeenCalled();
  });
});
