import { collectorCutoff, COLLECTOR_RETENTION_MONTHS } from './collector-retention.policy';

describe('collector retention cutoff', () => {
  it.each([
    ['2026-08-31', '2026-02-28'],
    ['2024-08-31', '2024-02-29'],
    ['2026-12-04', '2026-06-04'],
    ['2026-01-01', '2025-07-01'],
  ])('keeps six calendar months before %s', (today, cutoff) => {
    expect(COLLECTOR_RETENTION_MONTHS).toBe(6);
    expect(collectorCutoff(today)).toBe(cutoff);
  });
});
