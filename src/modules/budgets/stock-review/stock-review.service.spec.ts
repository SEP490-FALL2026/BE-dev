import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { LicenseLotStockApi } from '../../catalog/public/license-lot-stock.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { SeatMonthRepo } from '../seat-month/seat-month.repo';
import type { StockIdleTaskRepo } from '../stock-idle-task/stock-idle-task.repo';
import type { LicenseLotCostService } from '../shared-pool-line/license-lot-cost.service';
import type {
  SharedPoolReviewLine,
  SharedPoolLineFactsService,
} from '../shared-pool-line/shared-pool-line-facts.service';
import { StockReviewMonthNotEndedError } from './stock-review.errors';
import { StockReviewLotRowsService } from './stock-review-lot-rows.service';
import { StockReviewService } from './stock-review.service';

const line = (extra: Partial<SharedPoolReviewLine>): SharedPoolReviewLine =>
  ({
    subscriptionId: 'sub-claude',
    planId: 'plan-claude',
    responsibleItAdminEmployeeId: 'it-1',
    paidMinor: 6_000_000n,
    idleCostMinor: 1_500_000n,
    idleCostByLabel: { missedAdjustmentMinor: 0n, reducibleMinor: 1_500_000n, lockedUntil: {} },
    ratioPercent: '25.00',
    exceedsIdleRatioThreshold: true,
    vacantSeatsAtMonthEnd: 3,
    trailingVacantDays: 30,
    vendorMinimumSeats: 5,
    nextAdjustmentOn: '2026-05-10',
    endedSeats: [{ assignmentId: 'a-hung', endedOn: '2026-04-16' }],
    ...extra,
  }) as SharedPoolReviewLine;

const build = (lines: SharedPoolReviewLine[]) => {
  const facts = {
    today: jest.fn().mockResolvedValue('2026-05-04'),
    organizationId: jest.fn().mockResolvedValue('org-1'),
    reportingCurrency: jest.fn().mockResolvedValue('VND'),
    formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: String(minor), currency: 'VND' })),
    people: jest
      .fn()
      .mockResolvedValue(new Map([['it-1', { employeeId: 'it-1', employeeCode: 'E1', fullName: 'An' }]])),
  };
  const pool = { reviewLinesOfMonth: jest.fn().mockResolvedValue(lines) };
  const seatMonths = { lastDepartmentOfAssignments: jest.fn().mockResolvedValue(new Map([['a-hung', 'dep-eng']])) };
  const organization = { getDepartmentBriefs: jest.fn().mockResolvedValue([{ id: 'dep-eng', name: 'Kỹ thuật' }]) };
  const lotStock = { listAccountVacancies: jest.fn().mockResolvedValue([]) };
  const lots = { findLotsByIds: jest.fn().mockResolvedValue(new Map()) };
  const lotCosts = { idleRatiosForMonth: jest.fn().mockResolvedValue([]) };
  const catalog = {
    getPlanSummaries: jest
      .fn()
      .mockResolvedValue([{ planId: 'plan-claude', planName: 'Team', applicationName: 'Claude' }]),
  };
  const tasks = { currentOfSubjects: jest.fn().mockResolvedValue(new Map()) };
  const service = new StockReviewService(
    facts as unknown as BudgetFactsService,
    pool as unknown as SharedPoolLineFactsService,
    seatMonths as unknown as SeatMonthRepo,
    organization as unknown as OrganizationReadApi,
    new StockReviewLotRowsService(
      facts as unknown as BudgetFactsService,
      lotStock as unknown as LicenseLotStockApi,
      lots as unknown as LicenseLotApi,
      lotCosts as unknown as LicenseLotCostService,
    ),
    catalog as unknown as CatalogApi,
    tasks as unknown as StockIdleTaskRepo,
  );

  return { service, pool, lotStock, lots, lotCosts, seatMonths, tasks };
};

const april = { year: 2026, month: 4, page: 1, pageSize: 20 };

describe('StockReviewService (budget-lite H4)', () => {
  it('writes the subscription line of an ended month with where the free seats came from (AC-13)', async () => {
    const { service, pool } = build([line({})]);

    const page = await service.list(april);

    expect(pool.reviewLinesOfMonth).toHaveBeenCalledWith('2026-04-01', undefined, 500);
    expect(page.items[0]).toEqual({
      subject: { kind: 'SUBSCRIPTION', id: 'sub-claude', applicationName: 'Claude', planName: 'Team' },
      responsibleItAdmin: { employeeId: 'it-1', employeeCode: 'E1', fullName: 'An' },
      vacantSeats: 3,
      vendorMinimumSeats: 5,
      vacantDays: 30,
      idleCost: { amount: '1500000', currency: 'VND' },
      paid: { amount: '6000000', currency: 'VND' },
      ratioPercent: '25.00',
      exceedsIdleRatio: true,
      labels: {
        missedAdjustment: { amount: '0', currency: 'VND' },
        reducible: { amount: '1500000', currency: 'VND' },
        lockedUntil: {},
      },
      nextAdjustmentOn: '2026-05-10',
      vacatedFrom: [
        { assignmentId: 'a-hung', departmentId: 'dep-eng', departmentName: 'Kỹ thuật', endedOn: '2026-04-16' },
      ],
      task: null,
    });
  });

  it('keeps the ends inside the vacant days, latest first, at most the vacant seats', async () => {
    const { service } = build([
      line({
        trailingVacantDays: 10,
        vacantSeatsAtMonthEnd: 2,
        endedSeats: [
          { assignmentId: 'old', endedOn: '2026-04-05' },
          { assignmentId: 'first', endedOn: '2026-04-22' },
          { assignmentId: 'latest', endedOn: '2026-04-28' },
          { assignmentId: 'second', endedOn: '2026-04-25' },
        ],
      }),
    ]);

    const page = await service.list(april);

    expect(page.items[0].vacatedFrom.map((v) => v.assignmentId)).toEqual(['latest', 'second']);
  });

  it('adds the account lots that still have a free key at month end, without those bought later', async () => {
    const { service, lotStock, lots, lotCosts } = build([line({ exceedsIdleRatioThreshold: false })]);
    lotStock.listAccountVacancies.mockResolvedValue([
      { lotId: 'lot-a', free: 2 },
      { lotId: 'lot-full', free: 0 },
      { lotId: 'lot-late', free: 1 },
    ]);
    const lot = (id: string, purchasedOn: string) => ({
      id,
      organizationId: 'org-1',
      purchasedOn,
      unitPriceMinor: 1_000_000n,
      responsibleItAdminEmployeeId: null,
      planName: 'Visio',
      applicationName: 'Microsoft 365',
    });
    lots.findLotsByIds.mockResolvedValue(
      new Map([
        ['lot-a', lot('lot-a', '2026-04-02')],
        ['lot-late', lot('lot-late', '2026-05-02')],
      ]),
    );
    lotCosts.idleRatiosForMonth.mockResolvedValue([{ lotId: 'lot-a', ratioPercent: '66.67', exceedsThreshold: true }]);

    const page = await service.list(april);

    expect(lotStock.listAccountVacancies).toHaveBeenCalledWith('2026-04-30');
    expect(page.items.map((item) => item.subject.id)).toEqual(['lot-a', 'sub-claude']);
    expect(page.items[0]).toMatchObject({
      subject: { kind: 'LICENSE_LOT', id: 'lot-a', applicationName: 'Microsoft 365', planName: 'Visio' },
      vacantSeats: 2,
      vendorMinimumSeats: null,
      vacantDays: null,
      idleCost: { amount: '2000000', currency: 'VND' },
      paid: null,
      ratioPercent: '66.67',
      exceedsIdleRatio: true,
      labels: null,
      nextAdjustmentOn: null,
      vacatedFrom: [],
    });
  });

  it('pages in memory after sorting by over the threshold, then idle cost', async () => {
    const { service } = build([
      line({ subscriptionId: 'under', exceedsIdleRatioThreshold: false, idleCostMinor: 9_000_000n }),
      line({ subscriptionId: 'small', idleCostMinor: 1n }),
      line({ subscriptionId: 'big', idleCostMinor: 2n }),
    ]);

    const page = await service.list({ ...april, pageSize: 2, page: 2 });

    expect(page.items.map((item) => item.subject.id)).toEqual(['under']);
    expect(page.pagination).toEqual({ page: 2, pageSize: 2, totalItems: 3, totalPages: 2 });
  });

  it('shows the stock task of a subject', async () => {
    const { service, tasks } = build([line({})]);
    tasks.currentOfSubjects.mockResolvedValue(
      new Map([['sub-claude', { id: 'task-1', state: 'OPEN', dueOn: '2026-05-11', assigneeEmployeeId: 'it-1' }]]),
    );

    const page = await service.list(april);

    expect(tasks.currentOfSubjects).toHaveBeenCalledWith(['sub-claude'], '2026-04-01');
    expect(page.items[0].task).toEqual({ id: 'task-1', state: 'OPEN', dueOn: '2026-05-11' });
  });

  it('refuses a month that has not ended', async () => {
    const { service, pool } = build([]);

    await expect(service.list({ ...april, month: 5 })).rejects.toBeInstanceOf(StockReviewMonthNotEndedError);
    expect(pool.reviewLinesOfMonth).not.toHaveBeenCalled();
  });
});
