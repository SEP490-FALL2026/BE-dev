import { exchangeRateListQuerySchema } from './exchange-rate.dto';

describe('exchangeRateListQuerySchema (M-12)', () => {
  it('accepts valid calendar dates and rejects invalid dates like 2026-13-45 or 2026-02-30', () => {
    expect(exchangeRateListQuerySchema.safeParse({ from: '2026-12-01', to: '2026-12-31' }).success).toBe(true);
    expect(exchangeRateListQuerySchema.safeParse({ from: '2026-13-45' }).success).toBe(false);
    expect(exchangeRateListQuerySchema.safeParse({ to: '2026-02-30' }).success).toBe(false);
  });
});
