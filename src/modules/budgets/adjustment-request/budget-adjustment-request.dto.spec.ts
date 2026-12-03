import { createAdjustmentRequestBodySchema } from './budget-adjustment-request.dto';

const MINE = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const base = { year: 2026, costCenterId: MINE, amount: { amount: '4000000' }, reason: 'Gia hạn giữa năm' };

const pathsOf = (body: object): string[] => {
  const parsed = createAdjustmentRequestBodySchema.safeParse(body);

  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.path.join('.'));
};

describe('the body of a request of a head, either direction (budget-review-v2 R2)', () => {
  it('GIVE names another Cost Center to give to; ASK names none', () => {
    expect(pathsOf({ ...base, direction: 'GIVE', counterpartCostCenterId: OTHER })).toEqual([]);
    expect(pathsOf({ ...base, direction: 'ASK' })).toEqual([]);
  });

  it('refuses a GIVE with no counterpart or its own Cost Center, and an ASK that names one: the path is counterpartCostCenterId', () => {
    for (const body of [
      { ...base, direction: 'GIVE' },
      { ...base, direction: 'GIVE', counterpartCostCenterId: MINE },
      { ...base, direction: 'ASK', counterpartCostCenterId: OTHER },
    ]) {
      expect(pathsOf(body)).toEqual(['counterpartCostCenterId']);
    }
  });

  it('knows no other direction', () => {
    expect(pathsOf({ ...base, direction: 'SUPPLEMENT' })).toContain('direction');
  });
});
