import request from 'supertest';
import { BudgetHarness } from '../../support/budget-harness';

const h = new BudgetHarness();
describe('reserve share over HTTP (budget-pool O-3)', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);
  afterAll(async () => {
    await h.stop();
  });
  it('VD-42, VD-43, VD-44: accepts up to 30 percent, warns strictly above 10 percent and caps strictly above 30 percent', async () => {
    for (const [offset, ceiling, amount, warning] of [
      [1, '2000000000', '200000000', false],
      [2, '1000000000', '150000000', true],
      [3, '1000000000', '300000000', true],
    ] as const) {
      const response = await request(h.server())
        .post('/api/v1/budget-cycles')
        .set(h.as(h.finance))
        .send({
          year: h.year + 10 + offset,
          submissionDeadline: h.today(),
          decisionDeadline: h.today(),
          annualCeiling: { amount: ceiling },
          sharedPoolReserve: { amount },
        })
        .expect(201);
      expect(h.dataOf<{ reserveShareWarning: boolean }>(response).reserveShareWarning).toBe(warning);
    }
    const response = await request(h.server())
      .post('/api/v1/budget-cycles')
      .set(h.as(h.finance))
      .send({
        year: h.year + 14,
        submissionDeadline: h.today(),
        decisionDeadline: h.today(),
        annualCeiling: { amount: '1000000000' },
        sharedPoolReserve: { amount: '300000001' },
      })
      .expect(422);
    expect(h.codeOf(response)).toBe('BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP');
    expect((response.body as { error: { details: object } }).error.details).toMatchObject({ capPercent: 30 });
  });
});
