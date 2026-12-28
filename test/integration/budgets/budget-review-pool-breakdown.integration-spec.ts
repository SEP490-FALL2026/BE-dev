import request from 'supertest';
import type { ReviewPeriodWire } from '../../../src/modules/budgets/review/budget-review.dto';
import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

describe('the shared-pool breakdown on a review snapshot', () => {
  const detail = async (id: string) =>
    h.dataOf<{ period: ReviewPeriodWire }>(
      await request(h.server()).get(`/api/v1/budget-review-periods/${id}`).set(h.as(h.finance)).expect(200),
    ).period;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    const unit = await h.departmentWithHead('P-REVIEW-POOL');
    await h.budgetFor(unit, { total: 10_000_000, reserve: 1_000_000 });
    pretendBusinessToday(h.ctx.app, `${h.year}-10-09`);
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  it('VD-F8 saves all three YTD amounts and protects them before signature', async () => {
    const figures = h.ctx.app.get(SharedPoolLineFactsService, { strict: false });
    const ytd = jest.spyOn(figures, 'yearFigures').mockResolvedValueOnce({
      idleCostMinor: 0n,
      roleRightMinor: 500_000n,
      unplacedMinor: 100_000n,
      emergencySeatMinor: 200_000n,
      invoiceVarianceMinor: 0n,
      invoiceVarianceInReviewMinor: 0n,
      deviceLotPurchasesMinor: 0n,
      replacementKeysMinor: 0n,
      unallocatedMinor: 800_000n,
    });
    const closed = await request(h.server())
      .post('/api/v1/budget-review-periods')
      .set(h.as(h.finance))
      .send({ year: h.year, month: 9 })
      .expect(201);
    const { id } = h.dataOf<{ id: string }>(closed);
    expect(ytd).toHaveBeenCalledWith(h.year, 9);
    expect((await detail(id)).company?.sharedPoolLines).toMatchObject({
      roleRight: { amount: '500000' },
      unplaced: { amount: '100000' },
      emergencySeat: { amount: '200000' },
      total: { amount: '800000' },
    });
    for (const column of [
      'shared_pool_role_right_minor',
      'shared_pool_unplaced_minor',
      'shared_pool_emergency_minor',
    ]) {
      await expect(
        h.ctx.sql.query(`UPDATE budget_review_periods SET ${column} = 99 WHERE id = $1`, [id]),
      ).rejects.toMatchObject({
        code: '23001',
        message: 'the figures of a review period are a picture and never change (UPDATE rejected)',
      });
    }
  });

  it('VD-F8b keeps the original total and shows null for an earlier snapshot', async () => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO budget_review_periods (id, organization_id, year, month, kind, state, currency,
         snapshot_by_employee_id, snapshot_at, signed_by_employee_id, signed_at,
         company_spent_minor, shared_pool_unallocated_minor, shared_pool_idle_minor)
       VALUES (gen_random_uuid(), $1, $2, 6, 'QUARTER', 'SIGNED', $3, $4, now(), $4, now(), 0, 250000, 250000)
       RETURNING id`,
      [h.seed.organizationId, h.year, h.reporting, h.finance.employeeId],
    );
    expect((await detail(rows[0].id)).company?.sharedPoolLines).toMatchObject({
      roleRight: null,
      unplaced: null,
      emergencySeat: null,
      total: { amount: '250000' },
    });
  });
});
