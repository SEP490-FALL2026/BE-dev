import { expectedPoolRatio, K1_REQUEST_GRANTS_EXCLUDED_SQL } from '../../../test/support/seed-year-start';

describe('seed-year-start (VD-7A8)', () => {
  it('VD-7A8: expects 0% shared pool usage in January before any month closes, and 85–95% from February onward', () => {
    expect(expectedPoolRatio('2027-01-02')).toEqual({ min: 0, max: 0 });
    expect(expectedPoolRatio('2027-01-31')).toEqual({ min: 0, max: 0 });
    expect(expectedPoolRatio('2027-02-01')).toEqual({ min: 0.85, max: 0.95 });
    expect(expectedPoolRatio('2026-12-26')).toEqual({ min: 0.85, max: 0.95 });
  });

  it('VD-7A8: excludes K1 assignments granted from a Request via provisioning_tasks and plans', () => {
    expect(K1_REQUEST_GRANTS_EXCLUDED_SQL).toContain('provisioning_tasks');
    expect(K1_REQUEST_GRANTS_EXCLUDED_SQL).toContain("provisioning_type = 'K1'");
    expect(K1_REQUEST_GRANTS_EXCLUDED_SQL).toContain('request_id IS NOT NULL');
  });
});
