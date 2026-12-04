import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetReviewFiguresService } from '../../../src/modules/budgets/review/budget-review-figures.service';
import { InvoiceHarness } from '../../support/invoice-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;

interface FigureLine {
  costCenter: { id: string } | null;
  base: { amount: string };
  committed: { amount: string };
  forecast: { amount: string };
  pacePercent: string | null;
  light: string;
}
interface FiguresWire {
  year: number;
  asOfMonth: number;
  asOf: string;
  currency: string;
  items: FigureLine[];
  pagination: { totalItems: number };
}

/**
 * The figures and the lights of a year at any time (budget-review-v2 ST-1, AC-6): worked out when asked, as of the month that ended last, nothing written;
 * Finance and the spending approver read every Cost Center, a manager the one of their own department; in the running year the forecast is the one the floor
 * of a transfer is worked out from.
 */
describe('the figures and lights of a year are read at any time (integration; budget-review-v2 AC-6)', () => {
  let a: Unit;
  let b: Unit;
  const reading = (year: number, account: Parameters<typeof h.as>[0] = h.finance) =>
    request(h.server()).get('/api/v1/budget-review-figures').query({ year, pageSize: 100 }).set(h.as(account));
  const read = async (year: number, account?: Parameters<typeof h.as>[0]): Promise<FiguresWire> =>
    h.dataOf<FiguresWire>(await reading(year, account).expect(200));
  const lineOf = (view: FiguresWire, unit: Unit) =>
    view.items.find((line) => line.costCenter?.id === unit.department.unitId);

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    a = await h.departmentWithHead('P-RVL-A');
    b = await h.departmentWithHead('P-RVL-B');
    await h.budgetFor(a, { total: 300 * M, reserve: 30 * M, held: 135 * M, spent: 220 * M });
    await h.budgetFor(b, { total: 100 * M, held: 20 * M });
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('Finance reads every Cost Center with a budget of the year, with its light, the ones that need the eye first; nothing is written', async () => {
    const view = await read(h.year);
    const today = h.today();

    expect(view).toMatchObject({
      year: h.year,
      asOfMonth: Math.max(1, Number(today.slice(5, 7)) - 1),
      currency: h.reporting,
    });
    expect(lineOf(view, a)).toMatchObject({
      base: { amount: String(300 * M) },
      committed: { amount: String(135 * M) },
      forecast: { amount: String(355 * M) },
      light: 'RED',
    });
    expect(['GREEN', 'YELLOW', 'UNDER', 'RED']).toContain(lineOf(view, b)?.light);
    expect(view.items[0].costCenter?.id).toBe(a.department.unitId);
    const written = await h.ctx.sql.query(`SELECT id FROM budget_review_periods`);
    expect(written.rows).toEqual([]);
  });

  it('in the running year the forecast of each Cost Center is the one the floor of a transfer reads', async () => {
    const view = await read(h.year);
    const forecasts = await h.ctx.app
      .get(TransactionRunner, { strict: false })
      .run((tx) =>
        h.ctx.app
          .get(BudgetReviewFiguresService, { strict: false })
          .forecastsOf(tx, h.year, [a.department.unitId, b.department.unitId], h.today()),
      );

    for (const unit of [a, b]) {
      expect(lineOf(view, unit)?.forecast.amount).toBe(String(forecasts.get(unit.department.unitId)));
    }
  });

  it('a manager reads the Cost Center of their own department only, the spending approver every one, and an employee none', async () => {
    const mine = await read(h.year, b.head.account);
    const all = await read(h.year, h.deciderOf());

    expect(mine.items.map((line) => line.costCenter?.id)).toEqual([b.department.unitId]);
    expect(mine.pagination.totalItems).toBe(1);
    expect(all.items.length).toBeGreaterThanOrEqual(2);
    await reading(h.year, b.member.account).expect(403);
  });

  it('a year with no budget has no line, and a year to come is read as of January', async () => {
    expect(await read(2020)).toMatchObject({ asOfMonth: 12, items: [], pagination: { totalItems: 0 } });
    expect(await read(h.year + 3)).toMatchObject({ asOfMonth: 1, items: [] });
  });
});
